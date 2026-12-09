import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  createHub,
  DETECTOR_TRIGGERED_TRIGGER,
  CONNECTION_CHANGED_TRIGGER,
} from '../src/devices/index.js';
import { normalizeConfig } from '../src/config.js';
import { createFakeBox, DEVICE_KEYS } from './helpers.js';

async function setup() {
  const gladys = createFakeGladys();
  const box = createFakeBox();
  const hub = createHub(gladys, { createClient: () => box.client() });
  hub.configure(normalizeConfig({ host: 'box.local', user: 'admin', password: 'secret' }));
  return { gladys, box, hub };
}

const executed = (box) =>
  box.calls.filter((c) => c.path.endsWith('ExecuteOneAction')).map((c) => c.body);

test('every discovered feature carries the mandatory fields', async () => {
  const { hub } = await setup();
  const devices = await hub.discover();
  assert.equal(devices.length, 5);
  for (const device of devices) {
    assert.ok(device.features.length > 0);
    for (const f of device.features) {
      for (const field of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
        assert.notEqual(f[field], undefined, `${device.name}/${f.name}: ${field}`);
      }
    }
  }
});

test('external ids are built from the Lifedomus device key', async () => {
  const { gladys, hub } = await setup();
  const ids = (await hub.discover()).map((d) => d.external_id);
  assert.ok(ids.includes(gladys.externalIds('light', DEVICE_KEYS.light).device));
  assert.ok(ids.includes(gladys.externalIds('shutter', DEVICE_KEYS.shutter).device));
});

test('a dimmer exposes a brightness feature, a plain light does not', async () => {
  const { hub } = await setup();
  const devices = await hub.discover();
  assert.equal(devices.find((d) => d.name === 'Lampe').features.length, 1);
  assert.equal(devices.find((d) => d.name === 'Variateur').features.length, 2);
});

test('refresh publishes the states, with the shutter position inverted', async () => {
  const { gladys, hub } = await setup();
  await hub.refresh({ force: true });
  const id = (type, key, feature) => gladys.externalIds(type, key).feature(feature);
  assert.equal(gladys.fake.lastState(id('light', DEVICE_KEYS.light, 'on-off')), 0);
  assert.equal(gladys.fake.lastState(id('light', DEVICE_KEYS.dimmer, 'brightness')), 40);
  // The box says 100 % closed: Gladys says 0 % open.
  assert.equal(gladys.fake.lastState(id('shutter', DEVICE_KEYS.shutter, 'position')), 0);
});

test('polls within the same minute share one read of the box', async () => {
  const { box, hub } = await setup();
  await hub.refresh();
  const reads = box.calls.length;
  await hub.refresh();
  assert.equal(box.calls.length, reads);
});

test('turning a light on sends the TOR switch action, a dimmer the dimmer one', async () => {
  const { gladys, box, hub } = await setup();
  const devices = await hub.discover();
  const lamp = devices.find((d) => d.name === 'Lampe');
  await hub.setValue(lamp, lamp.features[0], 1);
  const dimmer = devices.find((d) => d.name === 'Variateur');
  await hub.setValue(dimmer, dimmer.features[0], 0);
  await hub.setValue(dimmer, dimmer.features[1], 55);
  const bodies = executed(box);
  assert.match(bodies[0], /CLSID-DEVC-PROP-TOR-SW<[\s\S]*CLSID-ACTION-ON</);
  assert.match(bodies[1], /CLSID-DEVC-PROP-DIMMER-SW<[\s\S]*CLSID-ACTION-OFF</);
  assert.match(
    bodies[2],
    /CLSID-ACTION-VALUE<[\s\S]*&lt;name&gt;percentage&lt;\/name&gt;&lt;value&gt;55&lt;/,
  );
  assert.ok(gladys.fake.states.length > 0);
});

test('a shutter position is sent inverted, open/close/stop use their own props', async () => {
  const { box, hub } = await setup();
  const shutter = (await hub.discover()).find((d) => d.name === 'Volet');
  const [state, position] = shutter.features;
  await hub.setValue(shutter, position, 30);
  await hub.setValue(shutter, state, 1);
  await hub.setValue(shutter, state, -1);
  await hub.setValue(shutter, state, 0);
  const bodies = executed(box);
  assert.match(bodies[0], /&lt;name&gt;position&lt;\/name&gt;&lt;value&gt;70&lt;/);
  assert.match(bodies[1], /MOTOR-UD<[\s\S]*CLSID-ACTION-UP</);
  assert.match(bodies[2], /MOTOR-UD<[\s\S]*CLSID-ACTION-DOWN</);
  assert.match(bodies[3], /MOTOR-SW-STOP<[\s\S]*CLSID-ACTION-STOP</);
});

test('a command on an unknown device fails', async () => {
  const { hub } = await setup();
  await hub.discover();
  await assert.rejects(
    hub.setValue(
      { external_id: 'ext:x:light:nope' },
      { external_id: 'ext:x:light:nope:on-off' },
      1,
    ),
    /Unknown device/,
  );
});

test('a detector firing fires one event on the idle -> triggered edge only', async () => {
  const { gladys, box, hub } = await setup();
  await hub.refresh({ force: true });
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first read is no event');
  box.detector = 'true';
  await hub.refresh({ force: true });
  await hub.refresh({ force: true });
  const events = gladys.fake.sceneEvents.filter((e) => e.key === DETECTOR_TRIGGERED_TRIGGER);
  assert.equal(events.length, 1);
  assert.equal(events[0].data.device, gladys.externalIds('detector', DEVICE_KEYS.detector).device);
  assert.equal(events[0].data.device_name, 'Détecteur');
  box.detector = 'false';
  await hub.refresh({ force: true });
  assert.equal(gladys.fake.sceneEvents.length, 1, 'the clear is no event');
});

test('losing and recovering the box fires connection_changed', async () => {
  const { gladys, box, hub } = await setup();
  await hub.refresh({ force: true });
  box.down = true;
  await assert.rejects(hub.refresh({ force: true }));
  box.down = false;
  await hub.refresh({ force: true });
  const statuses = gladys.fake.sceneEvents
    .filter((e) => e.key === CONNECTION_CHANGED_TRIGGER)
    .map((e) => e.data.status);
  assert.deepEqual(statuses, ['offline', 'online']);
});

test('a hub without a host refuses to read', async () => {
  const hub = createHub(createFakeGladys());
  hub.configure(normalizeConfig());
  assert.equal(hub.configured, false);
  await assert.rejects(hub.refresh(), /not configured/);
});

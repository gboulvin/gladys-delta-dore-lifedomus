import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createHub } from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { ACTIONS } from '../src/actions.js';
import { normalizeConfig } from '../src/config.js';
import { createFakeBox, DEVICE_KEYS } from './helpers.js';

async function setup() {
  const gladys = createFakeGladys();
  const box = createFakeBox();
  const hub = createHub(gladys, { createClient: () => box.client() });
  hub.configure(normalizeConfig({ host: 'box.local', user: 'admin', password: 'secret' }));
  await hub.refresh({ force: true });
  return { gladys, box, hub };
}

const executed = (box) => box.calls.filter((c) => c.path.endsWith('ExecuteOneAction'));

test('push_button presses the button and reports it', async () => {
  const { gladys, box, hub } = await setup();
  const device = gladys.externalIds('button', DEVICE_KEYS.button).device;
  const out = await SCENE_ACTIONS.push_button(gladys, { hub, fields: { device } });
  assert.deepEqual(out, { pushed: true });
  assert.match(executed(box)[0].body, /CLSID-ACTION-PUSH/);
});

test('push_button refuses a device that is not a button', async () => {
  const { gladys, hub } = await setup();
  const device = gladys.externalIds('light', DEVICE_KEYS.light).device;
  await assert.rejects(
    SCENE_ACTIONS.push_button(gladys, { hub, fields: { device } }),
    /Unknown button/,
  );
});

test('move_shutter opens, closes and stops', async () => {
  const { gladys, box, hub } = await setup();
  const device = gladys.externalIds('shutter', DEVICE_KEYS.shutter).device;
  for (const command of ['open', 'close', 'stop']) {
    assert.deepEqual(
      await SCENE_ACTIONS.move_shutter(gladys, { hub, fields: { device, command } }),
      {
        sent: true,
      },
    );
  }
  const bodies = executed(box).map((c) => c.body);
  assert.match(bodies[0], /ACTION-UP/);
  assert.match(bodies[1], /ACTION-DOWN/);
  assert.match(bodies[2], /ACTION-STOP/);
  await assert.rejects(
    SCENE_ACTIONS.move_shutter(gladys, { hub, fields: { device, command: 'spin' } }),
    /Unknown command/,
  );
});

test('refresh_devices returns the number of devices', async () => {
  const { gladys, hub } = await setup();
  assert.deepEqual(await SCENE_ACTIONS.refresh_devices(gladys, { hub }), { devices: 5 });
});

test('test_connection reports the version in every language', async () => {
  const { gladys, hub } = await setup();
  const message = await ACTIONS.test_connection(gladys, { hub });
  for (const lang of ['en', 'fr', 'de', 'es']) assert.match(message[lang], /7\.4\.1/);
});

test('test_connection explains a failure instead of throwing', async () => {
  const { gladys, box, hub } = await setup();
  box.down = true;
  const message = await ACTIONS.test_connection(gladys, { hub });
  assert.match(message.en, /Connection failed/);
});

test('list_users names the users of the box', async () => {
  const { gladys, hub } = await setup();
  assert.match((await ACTIONS.list_users(gladys, { hub })).en, /Admin/);
});

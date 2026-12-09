// -----------------------------------------------------------------------------
// Device kinds of the Lifedomus box.
//
// The box lists its devices by category (CLSID). Each kind below knows how to
// parse a <device> node into a snapshot, how to describe it to Gladys, which
// states to publish and how to run a command. The external id of a device is
// built from its Lifedomus device key (DEVC_...), which never changes.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { buildActionDescriptor, child, children, descendants, text } from '../lifedomus.js';

// Lifedomus CLSIDs, as used by the Home Assistant integration.
const CLSID = {
  ACTION_ON: 'CLSID-ACTION-ON',
  ACTION_OFF: 'CLSID-ACTION-OFF',
  ACTION_VALUE: 'CLSID-ACTION-VALUE',
  ACTION_PUSH: 'CLSID-ACTION-PUSH',
  ACTION_UP: 'CLSID-ACTION-UP',
  ACTION_DOWN: 'CLSID-ACTION-DOWN',
  ACTION_STOP: 'CLSID-ACTION-STOP',
  PROP_TOR_SW: 'CLSID-DEVC-PROP-TOR-SW',
  PROP_DIMMER_SW: 'CLSID-DEVC-PROP-DIMMER-SW',
  PROP_DIMMER_VA_POS: 'CLSID-DEVC-PROP-DIMMER-VA-POS',
  PROP_LEDRGB_SW: 'CLSID-DEVC-PROP-LEDRGB-SW',
  PROP_MOTOR_UD: 'CLSID-DEVC-PROP-MOTOR-UD',
  PROP_MOTOR_SW_STOP: 'CLSID-DEVC-PROP-MOTOR-SW-STOP',
  PROP_MOTOR_VA_POS: 'CLSID-DEVC-PROP-MOTOR-VA-POS',
  STATE_POSITION: 'CLSID-STATE-POSITION-PERCENTAGE',
  STATE_TRIGGERED: 'CLSID-STATE-TRIGGERRED', // spelled so by the box
};
const ON_OFF_STATES = new Set(['CLSID-STATE-LIGHT', 'CLSID-STATE-SOCKET', 'CLSID-STATE-LED']);

// Shutter state values of Gladys: the user asks to open, close or stop.
export const SHUTTER_COMMAND = { CLOSE: -1, STOP: 0, OPEN: 1 };

export const CATEGORIES = {
  light: 'CLSID-DEVC-A-EC',
  shutter: 'CLSID-DEVC-A-MO',
  detector: 'CLSID-DEVC-S-DT',
  button: 'CLSID-DEVC-A-PC',
};

const parseBool = (value) =>
  ({ true: true, false: false })[(value ?? '').trim().toLowerCase()] ?? null;
const parseNumber = (value) => {
  const n = Number.parseFloat((value ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

// <states><state><state_clsid/><type/><values><value><value/></value></values>
function states(node) {
  return children(child(node, 'states'), 'state').map((st) => ({
    clsid: text(st, 'state_clsid'),
    type: text(st, 'type'),
    value: child(child(child(st, 'values'), 'value'), 'value')?.text.trim() ?? null,
  }));
}

const identity = (node) => {
  const key = text(node, 'device_key');
  return {
    key,
    clsid: text(node, 'device_clsid'),
    label: text(node, 'label') || key,
    room: text(node, 'room_label'),
  };
};

const baseDevice = (gladys, kind, snap, features) => {
  const ids = gladys.externalIds(kind, snap.key);
  return {
    name: snap.label,
    external_id: ids.device,
    // Gladys polls once a minute; the hub shares one read between all devices.
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: features(ids),
  };
};

const feature = (ids, key, fields) => ({
  external_id: ids.feature(key),
  has_feedback: true,
  keep_history: true,
  ...fields,
});

const light = {
  kind: 'light',
  category: CATEGORIES.light,
  parse(node) {
    const props = descendants(node, 'prop_clsid').map((n) => n.text.trim());
    const dimmer = props.includes(CLSID.PROP_DIMMER_VA_POS);
    const rgb = props.includes(CLSID.PROP_LEDRGB_SW);
    const all = states(node);
    const onOff = all.find((s) => ON_OFF_STATES.has(s.clsid) && parseBool(s.value) !== null);
    const pct = parseNumber(all.find((s) => s.clsid === CLSID.STATE_POSITION)?.value);
    const brightness = pct === null ? null : clamp(Math.round(pct), 0, 100);
    let on = onOff ? parseBool(onOff.value) : null;
    if (on === null && dimmer && brightness !== null) on = brightness > 0;
    return { ...identity(node), dimmer, rgb, on, brightness };
  },
  build(gladys, snap) {
    return baseDevice(gladys, 'light', snap, (ids) => [
      feature(ids, 'on-off', {
        name: 'On/Off',
        category: DEVICE_FEATURE_CATEGORIES.LIGHT,
        type: DEVICE_FEATURE_TYPES.LIGHT.BINARY,
        min: 0,
        max: 1,
        read_only: false,
      }),
      ...(snap.dimmer
        ? [
            feature(ids, 'brightness', {
              name: 'Brightness',
              category: DEVICE_FEATURE_CATEGORIES.LIGHT,
              type: DEVICE_FEATURE_TYPES.LIGHT.BRIGHTNESS,
              unit: DEVICE_FEATURE_UNITS.PERCENT,
              min: 0,
              max: 100,
              read_only: false,
            }),
          ]
        : []),
    ]);
  },
  states(gladys, snap) {
    const ids = gladys.externalIds('light', snap.key);
    const out = [];
    if (snap.on !== null) out.push({ id: ids.feature('on-off'), state: snap.on ? 1 : 0 });
    if (snap.dimmer && snap.brightness !== null) {
      out.push({ id: ids.feature('brightness'), state: snap.brightness });
    }
    return out;
  },
  async setValue(client, snap, featureKey, value) {
    const targetKey = snap.key;
    if (featureKey === 'brightness') {
      const percentage = clamp(Math.round(Number(value)), 0, 100);
      await client.executeAction({
        targetKey,
        propClsid: CLSID.PROP_DIMMER_VA_POS,
        actionClsid: CLSID.ACTION_VALUE,
        descriptor: buildActionDescriptor({ percentage }),
      });
      return;
    }
    const propClsid = snap.dimmer
      ? CLSID.PROP_DIMMER_SW
      : snap.rgb
        ? CLSID.PROP_LEDRGB_SW
        : CLSID.PROP_TOR_SW;
    await client.executeAction({
      targetKey,
      propClsid,
      actionClsid: Number(value) === 1 ? CLSID.ACTION_ON : CLSID.ACTION_OFF,
    });
  },
};

const shutter = {
  kind: 'shutter',
  category: CATEGORIES.shutter,
  parse(node) {
    const raw = parseNumber(states(node).find((s) => s.clsid === CLSID.STATE_POSITION)?.value);
    // The box counts 0 % = open, 100 % = closed; Gladys counts 100 % = open.
    const position = raw === null ? null : 100 - clamp(Math.round(raw), 0, 100);
    return { ...identity(node), position };
  },
  build(gladys, snap) {
    return baseDevice(gladys, 'shutter', snap, (ids) => [
      feature(ids, 'state', {
        name: 'State',
        category: DEVICE_FEATURE_CATEGORIES.SHUTTER,
        type: DEVICE_FEATURE_TYPES.SHUTTER.STATE,
        min: -1,
        max: 1,
        read_only: false,
        // A moving shutter has no state to report back.
        has_feedback: false,
        keep_history: false,
      }),
      feature(ids, 'position', {
        name: 'Position',
        category: DEVICE_FEATURE_CATEGORIES.SHUTTER,
        type: DEVICE_FEATURE_TYPES.SHUTTER.POSITION,
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        min: 0,
        max: 100,
        read_only: false,
      }),
    ]);
  },
  states(gladys, snap) {
    const ids = gladys.externalIds('shutter', snap.key);
    return snap.position === null ? [] : [{ id: ids.feature('position'), state: snap.position }];
  },
  async setValue(client, snap, featureKey, value) {
    const targetKey = snap.key;
    if (featureKey === 'position') {
      await client.executeAction({
        targetKey,
        propClsid: CLSID.PROP_MOTOR_VA_POS,
        actionClsid: CLSID.ACTION_VALUE,
        descriptor: buildActionDescriptor({
          position: 100 - clamp(Math.round(Number(value)), 0, 100),
        }),
      });
      return;
    }
    await moveShutter(client, snap, Number(value));
  },
};

/** Open, close or stop a shutter (SHUTTER_COMMAND value). */
export async function moveShutter(client, snap, command) {
  if (command === SHUTTER_COMMAND.STOP) {
    await client.executeAction({
      targetKey: snap.key,
      propClsid: CLSID.PROP_MOTOR_SW_STOP,
      actionClsid: CLSID.ACTION_STOP,
    });
    return;
  }
  if (command !== SHUTTER_COMMAND.OPEN && command !== SHUTTER_COMMAND.CLOSE) {
    throw new Error(`Unknown shutter command: ${command}`);
  }
  await client.executeAction({
    targetKey: snap.key,
    propClsid: CLSID.PROP_MOTOR_UD,
    actionClsid: command === SHUTTER_COMMAND.OPEN ? CLSID.ACTION_UP : CLSID.ACTION_DOWN,
  });
}

// Detector models (CLSID-DEVC-S-DT..) and the Gladys category that fits.
const DETECTOR_CATEGORY = {
  'CLSID-DEVC-S-DT05': DEVICE_FEATURE_CATEGORIES.LEAK_SENSOR,
  'CLSID-DEVC-S-DT08': DEVICE_FEATURE_CATEGORIES.SMOKE_SENSOR,
  'CLSID-DEVC-S-DT09': DEVICE_FEATURE_CATEGORIES.MOTION_SENSOR,
  'CLSID-DEVC-S-DT10': DEVICE_FEATURE_CATEGORIES.OPENING_SENSOR,
};

const detector = {
  kind: 'detector',
  category: CATEGORIES.detector,
  parse(node) {
    const all = states(node);
    // The "triggered" state wins; otherwise the first boolean state.
    const triggered = all.find((s) => s.clsid === CLSID.STATE_TRIGGERED);
    const source =
      triggered ??
      all.find((s) => s.type.toUpperCase() === 'BOOLEAN' && parseBool(s.value) !== null);
    return { ...identity(node), triggered: source ? parseBool(source.value) : null };
  },
  build(gladys, snap) {
    const category = DETECTOR_CATEGORY[snap.clsid];
    return baseDevice(gladys, 'detector', snap, (ids) => [
      feature(ids, 'triggered', {
        name: 'Detection',
        category: category ?? DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: category ? DEVICE_FEATURE_TYPES.SENSOR.BINARY : DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: true,
        has_feedback: false,
      }),
    ]);
  },
  states(gladys, snap) {
    const ids = gladys.externalIds('detector', snap.key);
    return snap.triggered === null
      ? []
      : [{ id: ids.feature('triggered'), state: snap.triggered ? 1 : 0 }];
  },
};

const button = {
  kind: 'button',
  category: CATEGORIES.button,
  parse(node) {
    // Only the actions of the device that are a push are of interest.
    const pushes = children(child(node, 'actions'), 'action').filter(
      (a) => text(a, 'action_clsid') === CLSID.ACTION_PUSH,
    );
    return {
      ...identity(node),
      // Property to push: the first push action of the device.
      pushProp: pushes[0] ? text(pushes[0], 'prop_clsid') : null,
    };
  },
  build(gladys, snap) {
    const device = baseDevice(gladys, 'button', snap, (ids) => [
      feature(ids, 'push', {
        name: 'Push',
        category: DEVICE_FEATURE_CATEGORIES.BUTTON,
        type: DEVICE_FEATURE_TYPES.BUTTON.CLICK,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: false,
        keep_history: false,
      }),
    ]);
    // A push button has no state to read.
    return { ...device, should_poll: false, poll_frequency: undefined };
  },
  states: () => [],
  async setValue(client, snap) {
    await pushButton(client, snap);
  },
};

export async function pushButton(client, snap) {
  if (!snap.pushProp) throw new Error(`${snap.label} has no push action`);
  await client.executeAction({
    targetKey: snap.key,
    propClsid: snap.pushProp,
    actionClsid: CLSID.ACTION_PUSH,
  });
}

export const KINDS = { light, shutter, detector, button };

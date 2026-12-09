// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the manifest key.
// index.js registers each one with `gladys.onSceneAction(key, ...)`.
//
// Scene TRIGGERS are the other direction: the hub fires them with
// publishSceneEvent (see src/devices/index.js). Never fire one as a
// consequence of an action received here, a scene bound to it would loop.
//
// Throwing fails THIS action only: the scene logs it and continues.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { SHUTTER_COMMAND, moveShutter, pushButton } from './devices/kinds.js';

const logger = createLogger({ name: 'scenes' });

const COMMANDS = {
  open: SHUTTER_COMMAND.OPEN,
  close: SHUTTER_COMMAND.CLOSE,
  stop: SHUTTER_COMMAND.STOP,
};

function target(hub, kind, externalId) {
  const snap = hub.find(externalId);
  if (!snap || snap.kind !== kind) {
    throw new Error(`Unknown ${kind}: ${externalId}`);
  }
  return snap;
}

export const SCENE_ACTIONS = {
  async push_button(_gladys, { hub, fields }) {
    logger.info(`Scene action push_button <- ${fields.device}`);
    const snap = target(hub, 'button', fields.device);
    await hub.command(snap, pushButton);
    return { pushed: true };
  },

  async move_shutter(_gladys, { hub, fields }) {
    logger.info(`Scene action move_shutter <- ${fields.device} ${fields.command}`);
    const command = COMMANDS[fields.command];
    if (command === undefined) throw new Error(`Unknown command: ${fields.command}`);
    const snap = target(hub, 'shutter', fields.device);
    await hub.command(snap, (client, s) => moveShutter(client, s, command));
    return { sent: true };
  },

  async refresh_devices(_gladys, { hub }) {
    logger.info('Scene action refresh_devices');
    await hub.refresh({ force: true });
    return { devices: hub.devices().length };
  },
};

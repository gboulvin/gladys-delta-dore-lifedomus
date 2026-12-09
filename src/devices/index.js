// -----------------------------------------------------------------------------
// Hub: the link between the Lifedomus box and Gladys.
//
// It owns the client, a snapshot of the devices of the box and the connection
// status. `refresh()` reads every category once (shared by all the polls of a
// minute), publishes the states that changed and fires the scene triggers:
//   - `detector_triggered`: a detector goes from idle to triggered;
//   - `connection_changed`: the box becomes reachable or unreachable.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { LifedomusClient } from '../lifedomus.js';
import { KINDS } from './kinds.js';

const logger = createLogger({ name: 'hub' });

export const DETECTOR_TRIGGERED_TRIGGER = 'detector_triggered';
export const CONNECTION_CHANGED_TRIGGER = 'connection_changed';
export const SCENE_TRIGGER_KEYS = [DETECTOR_TRIGGERED_TRIGGER, CONNECTION_CHANGED_TRIGGER];

// Polls of the same minute share one read of the box.
const MAX_AGE_MS = 20_000;

export function createHub(gladys, { createClient = (config) => new LifedomusClient(config) } = {}) {
  let client = null;
  let snapshots = new Map(); // device_key -> { kind, ...snapshot }
  let online = null; // null = unknown yet
  let lastError = null;
  let version = null;
  let lastRefresh = 0;
  let inflight = null;

  const byExternalId = () =>
    new Map(
      [...snapshots.values()].map((snap) => [gladys.externalIds(snap.kind, snap.key).device, snap]),
    );

  async function setOnline(value, error = null) {
    lastError = error;
    if (online === value) return;
    const previous = online;
    online = value;
    // No event for the very first status: nothing changed, it is just known.
    if (previous !== null) {
      await gladys
        .publishSceneEvent(CONNECTION_CHANGED_TRIGGER, { status: value ? 'online' : 'offline' })
        .catch((err) => logger.error('publishSceneEvent failed', err));
    }
  }

  async function readAll() {
    const next = new Map();
    for (const kind of Object.values(KINDS)) {
      for (const node of await client.listDevices(kind.category)) {
        const snap = { kind: kind.kind, ...kind.parse(node) };
        next.set(snap.key, snap);
      }
    }
    return next;
  }

  async function publishChanges(previous, next) {
    const states = [];
    for (const snap of next.values()) {
      states.push(
        ...KINDS[snap.kind]
          .states(gladys, snap)
          .map(({ id, state }) => ({ device_feature_external_id: id, state })),
      );
      const before = previous.get(snap.key);
      // Only a real idle -> triggered edge is an event, never the first read.
      if (snap.kind === 'detector' && before?.triggered === false && snap.triggered === true) {
        await gladys
          .publishSceneEvent(DETECTOR_TRIGGERED_TRIGGER, {
            device: gladys.externalIds('detector', snap.key).device,
            device_name: snap.label,
            room: snap.room,
          })
          .catch((err) => logger.error('publishSceneEvent failed', err));
      }
    }
    if (states.length > 0) await gladys.publishChangedStates(states, { heartbeat: 30 * 60 * 1000 });
  }

  async function doRefresh() {
    try {
      const next = await readAll();
      const previous = snapshots;
      snapshots = next;
      lastRefresh = Date.now();
      await setOnline(true);
      await publishChanges(previous, next);
    } catch (err) {
      logger.warn(`Refresh failed: ${err.message}`);
      await setOnline(false, err.message);
      throw err;
    }
  }

  const hub = {
    /** (Re)create the client from a normalized config. */
    configure(config) {
      client = config.host ? createClient(config) : null;
      snapshots = new Map();
      online = null;
      lastRefresh = 0;
      version = null;
    },

    get configured() {
      return client !== null;
    },

    /** Read the box, unless a recent read is available. */
    async refresh({ force = false } = {}) {
      if (!client) throw new Error('The box address is not configured');
      if (!force && Date.now() - lastRefresh < MAX_AGE_MS) return;
      inflight ??= doRefresh().finally(() => {
        inflight = null;
      });
      await inflight;
    },

    /** The discovery payload: every device of the box. */
    async discover() {
      await hub.refresh({ force: true });
      return [...snapshots.values()].map((snap) => KINDS[snap.kind].build(gladys, snap));
    },

    find(externalId) {
      return byExternalId().get(externalId);
    },

    devices(kind) {
      return [...snapshots.values()].filter((snap) => !kind || snap.kind === kind);
    },

    async command(snap, fn) {
      if (!client) throw new Error('The box address is not configured');
      await fn(client, snap);
    },

    async setValue(device, feature, value) {
      const snap = hub.find(device.external_id);
      if (!snap) throw new Error(`Unknown device ${device.external_id}`);
      const kind = KINDS[snap.kind];
      if (typeof kind.setValue !== 'function') throw new Error(`${snap.label} is read-only`);
      const prefix = `${device.external_id}:`;
      await hub.command(snap, (c, s) =>
        kind.setValue(c, s, feature.external_id.slice(prefix.length), value),
      );
      // Report the new state without waiting for the next poll.
      hub.refresh({ force: true }).catch(() => {});
    },

    /** Connect, log in and read the version: the "test connection" action. */
    async check() {
      if (!client) throw new Error('The box address is not configured');
      version = await client.getVersion();
      await client.login();
      return version;
    },

    async accounts() {
      if (!client) throw new Error('The box address is not configured');
      const sites = await client.listSites();
      const out = [];
      for (const site of sites) {
        out.push({ site, users: await client.listUsers(site.site_key) });
      }
      return out;
    },

    status() {
      return { online, error: lastError, version, counts: counts() };
    },
  };

  function counts() {
    const all = [...snapshots.values()];
    return {
      lights: all.filter((s) => s.kind === 'light').length,
      lightsOn: all.filter((s) => s.kind === 'light' && s.on === true).length,
      shutters: all.filter((s) => s.kind === 'shutter').length,
      shuttersOpen: all.filter((s) => s.kind === 'shutter' && s.position > 0).length,
      detectors: all.filter((s) => s.kind === 'detector').length,
      detectorsTriggered: all.filter((s) => s.kind === 'detector' && s.triggered === true).length,
    };
  }

  return hub;
}

// -----------------------------------------------------------------------------
// Entry point of the Delta Dore Lifedomus integration.
//
// SDK wiring only: the handlers are registered BEFORE connect(), the work lives
// in src/. The box is reached on the local network (HTTPS, port 8443).
//
// Environment variables provided by the Gladys supervisor (read by the SDK):
// GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN, GLADYS_INTEGRATION_SELECTOR.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { createHub } from './src/devices/index.js';
import { ACTIONS } from './src/actions.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const hub = createHub(gladys);

// Apply a configuration (hot-reloaded via onConfigUpdated): connect, publish
// the devices found on the box, report the application status.
async function applyConfig(raw) {
  hub.configure(normalizeConfig(raw));
  if (!hub.configured) {
    await gladys.setConnectionStatus(false, {
      en: 'Enter the address of the Lifedomus box.',
      fr: "Renseignez l'adresse de la box Lifedomus.",
      de: 'Geben Sie die Adresse der Lifedomus-Box ein.',
      es: 'Introduzca la dirección de la caja Lifedomus.',
    });
    return;
  }
  try {
    await gladys.publishDiscoveredDevices(await hub.discover());
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Cannot read the Lifedomus box', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'The Lifedomus box does not answer or refuses the login.',
        fr: 'La box Lifedomus ne répond pas ou refuse la connexion.',
        de: 'Die Lifedomus-Box antwortet nicht oder lehnt die Anmeldung ab.',
        es: 'La caja Lifedomus no responde o rechaza el inicio de sesión.',
      })
      .catch(() => {});
  }
  refreshWidgets(gladys);
}

// Discovery: Gladys asks for the list of devices.
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(await hub.discover());
});

// Command: the user acts on a controllable feature. Throwing acks a failure.
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await hub.setValue(device, feature, value);
});

// Polling: Gladys polls once a minute, the hub shares one read of the box.
gladys.onPoll(async () => {
  await hub.refresh();
});

for (const [key, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(key, () => handler(gladys, { hub }));
}

for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(key, (fields) => handler(gladys, { hub, fields }));
}

for (const [key, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(key, (request) => widget.get(gladys, { ...request, hub }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(key, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, hub }),
    );
  }
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  await applyConfig(newConfig);
});

// Gladys polls once a minute: a faster watch catches a detector that triggers
// between two polls (the box is on the local network, a read is cheap).
const WATCH_INTERVAL_MS = 15_000;
let watch = null;

function stopWatch() {
  clearInterval(watch);
  watch = null;
}

gladys.on('connected', async () => {
  try {
    await applyConfig(await gladys.getConfig());
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
  }
  stopWatch();
  watch = setInterval(() => {
    if (hub.configured) hub.refresh({ force: true }).catch(() => {});
  }, WATCH_INTERVAL_MS);
});

gladys.on('disconnected', stopWatch);

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  stopWatch();
});

logger.info('Starting the Delta Dore Lifedomus integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});

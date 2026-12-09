// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`). The content is declarative: the core
// renders it with its own theme and translations. Each entry exposes
// get(gladys, { hub, ... }) and, for its buttons, action(gladys, { hub, ... }).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'widgets' });

export const BOX_STATUS_WIDGET = 'box_status';
const ACTIONS = { REFRESH: 'refresh' };

const t = (en, fr, de, es) => ({ en, fr, de, es });

function connection(status) {
  if (status.online === true) {
    return {
      value: t('Connected', 'Connectée', 'Verbunden', 'Conectada'),
      color: WIDGET_COLORS.SUCCESS,
    };
  }
  if (status.online === false) {
    return {
      value: t('Unreachable', 'Injoignable', 'Nicht erreichbar', 'Inaccesible'),
      color: WIDGET_COLORS.DANGER,
    };
  }
  return {
    value: t('Unknown', 'Inconnue', 'Unbekannt', 'Desconocida'),
    color: WIDGET_COLORS.NEUTRAL,
  };
}

export const WIDGETS = {
  [BOX_STATUS_WIDGET]: {
    async get(_gladys, { hub }) {
      logger.debug(`onWidgetGet <- ${BOX_STATUS_WIDGET}`);
      // Best effort: a failure shows as "unreachable" below.
      if (hub.configured) await hub.refresh().catch(() => {});
      const status = hub.status();
      const { counts } = status;
      return {
        // The box is polled once a minute; a nudge refreshes it sooner.
        ttl_seconds: 60,
        components: [
          {
            type: 'status',
            items: [
              {
                label: t('Lifedomus box', 'Box Lifedomus', 'Lifedomus-Box', 'Caja Lifedomus'),
                icon: 'wifi',
                ...connection(status),
              },
              {
                label: t('Lights on', 'Lumières allumées', 'Lichter an', 'Luces encendidas'),
                icon: 'sun',
                value: `${counts.lightsOn} / ${counts.lights}`,
                color: counts.lightsOn > 0 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
              },
              {
                label: t(
                  'Shutters open',
                  'Volets ouverts',
                  'Rollläden offen',
                  'Persianas abiertas',
                ),
                icon: 'columns',
                value: `${counts.shuttersOpen} / ${counts.shutters}`,
                color: WIDGET_COLORS.NEUTRAL,
              },
              {
                label: t(
                  'Detectors triggered',
                  'Détecteurs déclenchés',
                  'Melder ausgelöst',
                  'Detectores activados',
                ),
                icon: 'shield',
                value: `${counts.detectorsTriggered} / ${counts.detectors}`,
                color: counts.detectorsTriggered > 0 ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
              },
            ],
          },
          // `params` are declared here and sent back as-is.
          {
            type: 'button',
            label: t('Refresh', 'Rafraîchir', 'Aktualisieren', 'Actualizar'),
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH },
          },
        ],
      };
    },

    async action(_gladys, { hub, actionKey }) {
      logger.info(`onWidgetAction <- ${BOX_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await hub.refresh({ force: true });
        return t('Updated.', 'Mis à jour.', 'Aktualisiert.', 'Actualizado.');
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}

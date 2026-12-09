// Fake Lifedomus box for the tests: a transport that answers like the box,
// from SOAP/XML bodies, without any network.

import { LifedomusClient } from '../src/lifedomus.js';

const soap = (inner) =>
  `<?xml version="1.0"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>${inner}</soap:Body></soap:Envelope>`;

export const DEVICE_KEYS = {
  light: 'DEVC_12345678901234567890123456789012345',
  dimmer: 'DEVC_22345678901234567890123456789012345',
  shutter: 'DEVC_32345678901234567890123456789012345',
  detector: 'DEVC_42345678901234567890123456789012345',
  button: 'DEVC_52345678901234567890123456789012345',
};

const device = (key, clsid, label, { states = '', actions = [] } = {}) =>
  `<device><device_key>${key}</device_key><device_clsid>${clsid}</device_clsid><label>${label}</label>` +
  '<room_label>Salon</room_label>' +
  `<actions>${actions.map((a) => `<action><prop_clsid>${a.prop}</prop_clsid><action_clsid>${a.action}</action_clsid></action>`).join('')}</actions>` +
  `<states>${states}</states></device>`;

const state = (clsid, type, value) =>
  `<state><state_clsid>${clsid}</state_clsid><type>${type}</type><values><value><value>${value}</value></value></values></state>`;

/** Mutable state of the fake box. */
export function createFakeBox() {
  const box = {
    password: 'secret',
    calls: [],
    down: false,
    light: 'false',
    dimmer: '40',
    shutter: '100',
    detector: 'false',
    sessions: new Set(),
    transport: async (method, path, body) => {
      box.calls.push({ method, path, body });
      if (box.down) throw new Error('ECONNREFUSED');
      const action = path.replace('/DomoBox/', '');
      const ok = (inner) => ({ status: 200, body: soap(inner) });
      if (action === 'CoreServices/GetVersion') return { status: 200, body: '7.4.1' };
      if (action === 'Site/GetNameList') {
        return ok(
          '<return><site_key>SITE_12345678901234567890123456789012345</site_key><label>Home</label><deft>true</deft></return>',
        );
      }
      if (action === 'User/GetNameList') {
        return ok(
          '<return><user_key>USER_12345678901234567890123456789012345</user_key><nickname>Admin</nickname></return>',
        );
      }
      if (action === 'User/Login') {
        if (!body.includes(`<password>${box.password}</password>`)) {
          return ok('<return></return>');
        }
        const key = 'a'.repeat(40);
        box.sessions.add(key);
        return ok(`<return>${key}</return>`);
      }
      const key = /<session_key>(\w+)<\/session_key>/.exec(body ?? '')?.[1];
      if (!box.sessions.has(key)) return { status: 403, body: '' };
      if (action === 'CoreServices/ExecuteOneAction') return ok('<return>true</return>');
      if (action === 'Mobile/GetDevicesFromCatg') {
        const category = /<category_clsid>([^<]+)</.exec(body)[1];
        const lists = {
          'CLSID-DEVC-A-EC': [
            device(DEVICE_KEYS.light, 'CLSID-DEVC-A-EC01', 'Lampe', {
              states: state('CLSID-STATE-LIGHT', 'BOOLEAN', box.light),
            }),
            device(DEVICE_KEYS.dimmer, 'CLSID-DEVC-A-EC02', 'Variateur', {
              actions: [{ prop: 'CLSID-DEVC-PROP-DIMMER-VA-POS', action: 'CLSID-ACTION-VALUE' }],
              states:
                state('CLSID-STATE-LIGHT', 'BOOLEAN', 'true') +
                state('CLSID-STATE-POSITION-PERCENTAGE', 'NUMERIC', box.dimmer),
            }),
          ],
          'CLSID-DEVC-A-MO': [
            device(DEVICE_KEYS.shutter, 'CLSID-DEVC-A-MO01', 'Volet', {
              states: state('CLSID-STATE-POSITION-PERCENTAGE', 'NUMERIC', box.shutter),
            }),
          ],
          'CLSID-DEVC-S-DT': [
            device(DEVICE_KEYS.detector, 'CLSID-DEVC-S-DT09', 'Détecteur', {
              states: state('CLSID-STATE-TRIGGERRED', 'BOOLEAN', box.detector),
            }),
          ],
          'CLSID-DEVC-A-PC': [
            device(DEVICE_KEYS.button, 'CLSID-DEVC-A-PC01', 'Bouton', {
              actions: [{ prop: 'CLSID-DEVC-PROP-PUSH', action: 'CLSID-ACTION-PUSH' }],
            }),
          ],
        };
        return ok(
          `<return>${(lists[category] ?? []).join('')}</return>`.replace('<return>', '<return>'),
        );
      }
      return { status: 404, body: '' };
    },
  };
  box.client = (config = {}) =>
    new LifedomusClient(
      { host: 'box.local', user: 'admin', password: 'secret', ...config },
      box.transport,
    );
  return box;
}

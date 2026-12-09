// -----------------------------------------------------------------------------
// Lifedomus box client (local network).
//
// The box answers on https://<host>:8443 with SOAP/XML (same protocol as the
// Home Assistant integration svalsemey/hassio-lifedomus). Its certificate is
// self-signed: it is pinned on first use (trust on first use) instead of being
// verified against an authority, and a later change is refused.
// -----------------------------------------------------------------------------

import https from 'node:https';

export const LD_PORT = 8443;
export const REQUEST_TIMEOUT_MS = 10_000;
const SOAP_NS = 'http://schemas.xmlsoap.org/soap/envelope/';
// Statuses the box answers when a session key is no longer accepted.
const SESSION_RETRY_STATUSES = new Set([401, 403, 500]);
const DEVICE_KEY = /^DEVC_[0-9]{35}$/;

export class LifedomusError extends Error {}
export class LifedomusAuthError extends LifedomusError {}

const ENTITIES = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&amp;': '&' };
const decode = (text) => text.replace(/&(lt|gt|quot|apos|amp);/g, (m) => ENTITIES[m]);
const ESCAPES = { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' };
const escapeXml = (text) => String(text).replace(/[<>&"']/g, (c) => ESCAPES[c]);

/**
 * Tiny XML parser: enough for the box's SOAP answers (no attributes needed,
 * namespace prefixes dropped). Returns { name, text, children }.
 */
export function parseXml(xml) {
  const root = { name: '#root', text: '', children: [] };
  const stack = [root];
  const token =
    /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([\w:.-]+)[^>]*?(\/?)>|([^<]+)/g;
  let match;
  while ((match = token.exec(xml)) !== null) {
    const [whole, cdata, closing, rawName, selfClosing, text] = match;
    const top = stack.at(-1);
    if (cdata !== undefined) {
      top.text += cdata;
    } else if (text !== undefined) {
      top.text += decode(text);
    } else if (rawName !== undefined) {
      const name = rawName.split(':').pop();
      if (closing) {
        if (stack.length > 1) stack.pop();
      } else {
        const node = { name, text: '', children: [] };
        top.children.push(node);
        if (!selfClosing) stack.push(node);
      }
    } else if (!whole.startsWith('<')) {
      top.text += whole;
    }
  }
  if (stack.length > 1) {
    throw new LifedomusError('Invalid XML: unclosed element');
  }
  return root;
}

export const child = (node, name) => node?.children.find((c) => c.name === name);
export const children = (node, name) => (node?.children ?? []).filter((c) => c.name === name);
export const text = (node, name) => child(node, name)?.text.trim() ?? '';
export function descendants(node, name, found = []) {
  for (const c of node?.children ?? []) {
    if (c.name === name) found.push(c);
    descendants(c, name, found);
  }
  return found;
}

/** `<args><arg><name>..</name><value>..</value></arg></args>` of an action. */
export function buildActionDescriptor(args) {
  const items = Object.entries(args).map(
    ([name, value]) =>
      `<arg><name>${escapeXml(name)}</name><value>${escapeXml(value)}</value></arg>`,
  );
  return `<args>${items.join('')}</args>`;
}

function buildPayload(namespace, action, params) {
  const domain =
    namespace === 'CoreServices' || namespace === 'State' ? 'domobox' : 'domoboxbusiness';
  const body = Object.entries(params)
    .map(([k, v]) => `<${k}>${escapeXml(v)}</${k}>`)
    .join('');
  return (
    `<soap:Envelope xmlns:soap="${SOAP_NS}"><soap:Body>` +
    `<ns2:${action} xmlns:ns2="http://${namespace}.ws.${domain}.com/">${body}</ns2:${action}>` +
    '</soap:Body></soap:Envelope>'
  );
}

/**
 * Default transport: HTTPS with certificate pinning on first use.
 * `pin` is { fingerprint } shared across requests, filled by the first one.
 */
export function createHttpTransport({ host, port = LD_PORT, timeoutMs = REQUEST_TIMEOUT_MS }) {
  const pin = { fingerprint: null };
  const agent = new https.Agent({
    rejectUnauthorized: false,
    keepAlive: true,
    checkServerIdentity: (_host, cert) => {
      if (pin.fingerprint === null) {
        pin.fingerprint = cert.fingerprint256;
      } else if (pin.fingerprint !== cert.fingerprint256) {
        return new LifedomusError(`The certificate of ${host} changed since the first connection`);
      }
      return undefined;
    },
  });
  return function request(method, path, body) {
    return new Promise((resolve, reject) => {
      const req = https.request(
        {
          host,
          port,
          path,
          method,
          agent,
          timeout: timeoutMs,
          headers: { Accept: '*/*', 'Content-Type': 'text/xml; charset=utf-8' },
        },
        (res) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () =>
            resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }),
          );
        },
      );
      req.on('timeout', () => req.destroy(new LifedomusError(`No answer from ${host}`)));
      req.on('error', (err) =>
        reject(err instanceof LifedomusError ? err : new LifedomusError(`${host}: ${err.message}`)),
      );
      if (body) req.write(body);
      req.end();
    });
  };
}

export class LifedomusClient {
  /**
   * @param {{host: string, user: string, password: string}} options
   * @param {Function} [transport] (method, path, body) => Promise<{status, body}>
   */
  constructor({ host, user, password }, transport) {
    this.host = host;
    this.user = user;
    this.password = password;
    this.transport = transport ?? createHttpTransport({ host });
    this.sessionKey = null;
    this.siteKey = null;
    this.userKey = null;
  }

  async #send(namespace, action, params = {}) {
    const get = namespace === 'CoreServices' && action === 'GetVersion';
    const payload = get ? undefined : buildPayload(namespace, action, params);
    const res = await this.transport(
      get ? 'GET' : 'POST',
      `/DomoBox/${namespace}/${action}`,
      payload,
    );
    return res;
  }

  async request(namespace, action, params = {}, { retry = true } = {}) {
    const needsSession = action !== 'Login' && action !== 'GetNameList';
    const full =
      needsSession && this.sessionKey ? { ...params, session_key: this.sessionKey } : params;
    const res = await this.#send(namespace, action, full);
    if (SESSION_RETRY_STATUSES.has(res.status) && needsSession && this.sessionKey && retry) {
      await this.login();
      return this.request(namespace, action, params, { retry: false });
    }
    if (res.status !== 200) {
      throw new LifedomusError(`HTTP ${res.status} from ${namespace}/${action}`);
    }
    if (namespace === 'CoreServices' && action === 'GetVersion') {
      return [{ name: 'return', text: res.body, children: [] }];
    }
    const body = descendants(parseXml(res.body), 'Body')[0];
    if (!body) throw new LifedomusError(`No SOAP body in ${namespace}/${action}`);
    return descendants(body, 'return');
  }

  async getVersion() {
    const [ret] = await this.request('CoreServices', 'GetVersion');
    return ret.text.replace(/<[^>]*>/g, '').trim();
  }

  async listSites() {
    const returns = await this.request('Site', 'GetNameList');
    return returns.map((r) => ({
      site_key: text(r, 'site_key'),
      label: text(r, 'label'),
      default: text(r, 'deft') === 'true',
    }));
  }

  async listUsers(siteKey) {
    const returns = await this.request('User', 'GetNameList', { site_key: siteKey });
    return returns
      .map((r) => ({ user_key: text(r, 'user_key'), nickname: text(r, 'nickname') }))
      .filter((u) => u.user_key && u.nickname);
  }

  /** Open a session: the default site, the user matched by nickname. */
  async login() {
    if (!this.user || !this.password) {
      throw new LifedomusAuthError('User and password are required');
    }
    if (!this.siteKey) {
      const sites = await this.listSites();
      const site = sites.find((s) => s.default) ?? sites[0];
      if (!site) throw new LifedomusError('The box reports no site');
      this.siteKey = site.site_key;
    }
    if (!this.userKey) {
      const wanted = this.user.trim().toLowerCase();
      const user = (await this.listUsers(this.siteKey)).find(
        (u) => u.nickname.toLowerCase() === wanted,
      );
      if (!user) throw new LifedomusAuthError(`Unknown user "${this.user}"`);
      this.userKey = user.user_key;
    }
    const [ret] = await this.request(
      'User',
      'Login',
      { site_key: this.siteKey, user_key: this.userKey, password: this.password },
      { retry: false },
    );
    const key = ret?.text.trim();
    // A refused login is an HTTP 200 with an empty answer.
    if (!key) throw new LifedomusAuthError('Login refused by the box');
    this.sessionKey = key;
  }

  async #ensureSession() {
    if (!this.sessionKey) await this.login();
  }

  /** Devices of a category, as raw <device> nodes. */
  async listDevices(categoryClsid) {
    await this.#ensureSession();
    const returns = await this.request('Mobile', 'GetDevicesFromCatg', {
      category_clsid: categoryClsid,
    });
    return returns.flatMap((r) => children(r, 'device')).filter((d) => text(d, 'device_key'));
  }

  async executeAction({ targetKey, propClsid, actionClsid, descriptor }) {
    if (!DEVICE_KEY.test(targetKey)) throw new LifedomusError('Invalid device key');
    await this.#ensureSession();
    await this.request('CoreServices', 'ExecuteOneAction', {
      site_key: this.siteKey,
      user_key: this.userKey,
      target_key: targetKey,
      prop_clsid: propClsid,
      prop_numr: 0,
      action_clsid: actionClsid,
      ...(descriptor ? { descriptor } : {}),
    });
  }
}

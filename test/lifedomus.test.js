import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LifedomusAuthError, buildActionDescriptor, parseXml, text } from '../src/lifedomus.js';
import { createFakeBox, DEVICE_KEYS } from './helpers.js';

test('parseXml reads nested elements, entities and drops namespace prefixes', () => {
  const root = parseXml('<a:r xmlns:a="x"><label>Tom &amp; Jerry</label><e/></a:r>');
  const r = root.children[0];
  assert.equal(r.name, 'r');
  assert.equal(text(r, 'label'), 'Tom & Jerry');
  assert.equal(r.children.length, 2);
});

test('parseXml rejects an unclosed element', () => {
  assert.throws(() => parseXml('<a><b></a'), /Invalid XML|unclosed/);
});

test('buildActionDescriptor escapes the values', () => {
  assert.equal(
    buildActionDescriptor({ position: 30, name: '<x>' }),
    '<args><arg><name>position</name><value>30</value></arg><arg><name>name</name><value>&lt;x&gt;</value></arg></args>',
  );
});

test('the client logs in with the default site and the user nickname', async () => {
  const box = createFakeBox();
  const client = box.client({ user: 'admin' });
  assert.equal(await client.getVersion(), '7.4.1');
  await client.login();
  assert.match(client.siteKey, /^SITE_/);
  assert.match(client.userKey, /^USER_/);
  assert.equal(client.sessionKey.length, 40);
});

test('a wrong password is an authentication error', async () => {
  const box = createFakeBox();
  await assert.rejects(box.client({ password: 'nope' }).login(), LifedomusAuthError);
});

test('an unknown user is an authentication error', async () => {
  const box = createFakeBox();
  await assert.rejects(box.client({ user: 'ghost' }).login(), /Unknown user/);
});

test('an expired session is renewed once, transparently', async () => {
  const box = createFakeBox();
  const client = box.client();
  assert.equal((await client.listDevices('CLSID-DEVC-A-MO')).length, 1);
  box.sessions.clear(); // the box forgot the session
  assert.equal((await client.listDevices('CLSID-DEVC-A-MO')).length, 1);
});

test('executeAction refuses a malformed device key', async () => {
  const box = createFakeBox();
  await assert.rejects(
    box.client().executeAction({ targetKey: 'nope', propClsid: 'x', actionClsid: 'y' }),
    /Invalid device key/,
  );
  assert.ok(DEVICE_KEYS.light);
});

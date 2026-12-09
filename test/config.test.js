import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig reduces the box address to a host name', () => {
  assert.equal(normalizeConfig({ host: ' https://192.168.1.50:8443/ ' }).host, '192.168.1.50');
  assert.equal(normalizeConfig({ host: 'lifedomus.local' }).host, 'lifedomus.local');
});

test('normalizeConfig keeps the password as typed', () => {
  assert.equal(normalizeConfig({ password: ' pa ss ' }).password, ' pa ss ');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  hasRemoteAccess,
  normalizeConfig,
  normalizeSystemName,
} from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig trims the texts and coerces the numbers of a form', () => {
  const config = normalizeConfig({ host: ' 192.168.1.50 ', port: '8080', refresh_interval: '120' });
  assert.equal(config.host, '192.168.1.50');
  assert.equal(config.port, 8080);
  assert.equal(config.refresh_interval, 120);
});

test('normalizeConfig keeps the refresh interval within its bounds', () => {
  assert.equal(normalizeConfig({ refresh_interval: 1 }).refresh_interval, 10);
  assert.equal(normalizeConfig({ refresh_interval: 99999 }).refresh_interval, 3600);
  assert.equal(normalizeConfig({ refresh_interval: 'abc' }).refresh_interval, 60);
});

test('the system name is put in the form the Pentair service expects', () => {
  assert.equal(normalizeSystemName('pentair:ab-cd-ef'), 'Pentair: AB-CD-EF');
  assert.equal(normalizeSystemName('  Pentair:  12-34-56 '), 'Pentair: 12-34-56');
  assert.equal(normalizeSystemName(''), '');
  assert.equal(normalizeSystemName(undefined), '');
});

test('remote access needs a valid system name and a password', () => {
  assert.equal(hasRemoteAccess(normalizeConfig({ system_name: 'Pentair: AB-CD-EF' })), false);
  assert.equal(hasRemoteAccess(normalizeConfig({ password: 'secret' })), false);
  assert.equal(
    hasRemoteAccess(normalizeConfig({ system_name: 'My pool', password: 'secret' })),
    false,
  );
  assert.equal(
    hasRemoteAccess(normalizeConfig({ system_name: 'Pentair: AB-CD-EF', password: 'secret' })),
    true,
  );
});

test('GLADYS_PREFER_LOCAL defaults to true and only an explicit false disables it', () => {
  assert.equal(normalizeConfig().GLADYS_PREFER_LOCAL, true);
  assert.equal(normalizeConfig({ GLADYS_PREFER_LOCAL: false }).GLADYS_PREFER_LOCAL, false);
});

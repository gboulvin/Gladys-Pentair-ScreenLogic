import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { ACTIONS } from '../src/actions.js';
import { normalizeConfig } from '../src/config.js';
import { PoolGateway } from '../src/gateway.js';
import { MESSAGES } from '../src/messages.js';
import { FakeSession, manualTimers } from './helpers/fakeSession.js';

const LANGUAGES = ['en', 'fr', 'de', 'es'];

function assertTranslated(message) {
  for (const lang of LANGUAGES) {
    assert.ok(typeof message[lang] === 'string' && message[lang].length > 0, `message.${lang}`);
  }
}

test('every user-facing message exists in the four languages', () => {
  for (const message of Object.values(MESSAGES)) {
    assertTranslated(message);
  }
});

test('test_connection connects and describes the system', async () => {
  const gladys = createFakeGladys();
  const gateway = new PoolGateway(gladys, {
    timers: manualTimers(),
    openSession: async () => new FakeSession(),
  });
  gateway.config = normalizeConfig({ host: '192.168.1.50' });
  const message = await ACTIONS.test_connection(gladys, { fields: {}, gateway });
  assertTranslated(message);
  assert.match(message.en, /Pentair: AB-CD-EF through the local network: 5 circuit\(s\)/);
  assert.match(message.fr, /piscine et spa/);
});

test('test_connection explains a failure', async () => {
  const gladys = createFakeGladys();
  const gateway = new PoolGateway(gladys, { timers: manualTimers() });
  gateway.config = normalizeConfig();
  gateway.discoverGateways = async () => [];
  const message = await ACTIONS.test_connection(gladys, { fields: {}, gateway });
  assert.deepEqual(message, MESSAGES.noGatewayFound);
});

test('discover_gateways lists the gateways that answered', async () => {
  const reply = Buffer.alloc(40);
  reply.writeInt32LE(2, 0);
  reply.writeUInt16LE(80, 8);
  reply.write('Pentair: AB-CD-EF', 12);
  const gladys = createFakeGladys({
    scanResults: {
      'udp-active-broadcast': [
        { source_ip: '192.168.1.50', source_port: 1444, payload_base64: reply.toString('base64') },
      ],
    },
  });
  const message = await ACTIONS.discover_gateways(gladys, { fields: {} });
  assertTranslated(message);
  assert.match(message.en, /Pentair: AB-CD-EF \(192\.168\.1\.50:80\)/);
});

test('discover_gateways says when nothing answered', async () => {
  const gladys = createFakeGladys();
  assert.deepEqual(
    await ACTIONS.discover_gateways(gladys, { fields: {} }),
    MESSAGES.noGatewayFound,
  );
});

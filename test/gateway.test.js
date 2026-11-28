import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_TRANSPORTS } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { normalizeConfig } from '../src/config.js';
import { PoolGateway, RECONNECT_DELAYS_S } from '../src/gateway.js';
import { MESSAGES } from '../src/messages.js';
import { FakeSession, flush, manualTimers } from './helpers/fakeSession.js';

const LOCAL = { host: '192.168.1.50' };
const REMOTE = { system_name: 'Pentair: AB-CD-EF', password: 'secret' };

// A PoolGateway on a fake Gladys and a fake gateway. `local` / `remote` say
// whether each channel answers; `discovered` is what the LAN scan finds.
function setup({ local = true, remote = true, discovered = [], session } = {}) {
  const gladys = createFakeGladys();
  const timers = manualTimers();
  const opened = [];
  const fakeSession = session ?? new FakeSession();
  const gateway = new PoolGateway(gladys, {
    timers,
    openSession: async (target) => {
      opened.push(target);
      const answers = target.host === 'remote.pentair.example' ? remote : local;
      if (answers === 'bad-password') {
        throw new Error('ScreenLogic: the gateway refused the password');
      }
      if (!answers) {
        throw new Error(`ScreenLogic: cannot reach ${target.host}:${target.port}`);
      }
      return fakeSession;
    },
    locateRemoteGateway: async () => ({ host: 'remote.pentair.example', port: 500 }),
    discoverGateways: async () => discovered,
  });
  return { gladys, timers, gateway, opened, session: fakeSession };
}

const sceneEvents = (gladys) => gladys.fake.sceneEvents.map(({ key, data }) => ({ key, data }));
const textState = (gladys, suffix) =>
  gladys.fake.states.filter((s) => s.device_feature_external_id.endsWith(suffix)).at(-1)?.text;

test('connects on the local network and publishes devices, states and transports', async () => {
  const { gladys, gateway, opened, timers } = setup();
  assert.equal(await gateway.start(normalizeConfig(LOCAL)), true);
  assert.deepEqual(opened, [{ host: '192.168.1.50', port: 80, password: '', systemName: '' }]);
  assert.equal(gateway.connected, true);
  assert.deepEqual(gateway.transport, { transport: DEVICE_TRANSPORTS.LOCAL });
  assert.equal(gladys.fake.discoveredDevices.length, 11);
  assert.ok(gladys.fake.states.length > 10);
  assert.ok(gladys.fake.transports.every((entry) => entry.transport === 'local'));
  assert.equal(gladys.fake.transports.length, 11);
  assert.equal(gladys.fake.connectionStatuses.at(-1).connected, true);
  assert.deepEqual(sceneEvents(gladys), [], 'a first read fires no event');
  assert.deepEqual(timers.delays(), [60_000], 'the next read is scheduled');
});

test('without an address, the gateway is looked for on the local network', async () => {
  const { gateway, opened } = setup({
    discovered: [
      { host: '192.168.1.60', port: 80, name: 'Pentair: 11-22-33' },
      { host: '192.168.1.61', port: 80, name: 'Pentair: AB-CD-EF' },
    ],
  });
  await gateway.start(normalizeConfig({ system_name: 'Pentair: AB-CD-EF' }));
  assert.equal(opened[0].host, '192.168.1.61', 'the system name picks the gateway');
});

test('local preferred but down: the remote service is used, flagged degraded', async () => {
  const { gladys, gateway } = setup({ local: false });
  await gateway.start(normalizeConfig({ ...LOCAL, ...REMOTE }));
  assert.equal(gateway.transport.transport, DEVICE_TRANSPORTS.CLOUD);
  assert.equal(gateway.transport.degraded, true);
  assert.deepEqual(gateway.transport.message, MESSAGES.localFallback);
  assert.ok(gladys.fake.transports.every((entry) => entry.degraded === true));
});

test('cloud preferred: the remote service is tried first', async () => {
  const { gateway, opened } = setup();
  await gateway.start(normalizeConfig({ ...LOCAL, ...REMOTE, GLADYS_PREFER_LOCAL: false }));
  assert.equal(opened[0].host, 'remote.pentair.example');
  assert.equal(opened[0].password, 'secret');
  assert.deepEqual(gateway.transport, { transport: DEVICE_TRANSPORTS.CLOUD });
});

test('cloud preferred but not configured: local is nominal, not degraded', async () => {
  const { gateway } = setup();
  await gateway.start(normalizeConfig({ ...LOCAL, GLADYS_PREFER_LOCAL: false }));
  assert.deepEqual(gateway.transport, { transport: DEVICE_TRANSPORTS.LOCAL });
});

test('nothing reachable: unreachable status, then a retry with a growing delay', async () => {
  const { gladys, gateway, timers } = setup({ local: false, remote: false });
  assert.equal(await gateway.start(normalizeConfig({ ...LOCAL, ...REMOTE })), false);
  assert.equal(gladys.fake.connectionStatuses.at(-1).connected, false);
  assert.deepEqual(gladys.fake.connectionStatuses.at(-1).message, MESSAGES.unreachable);
  assert.deepEqual(timers.delays(), [RECONNECT_DELAYS_S[0] * 1000]);
  await timers.fire(RECONNECT_DELAYS_S[0] * 1000);
  await flush();
  assert.deepEqual(timers.delays(), [RECONNECT_DELAYS_S[1] * 1000]);
});

test('a refused password says so', async () => {
  const { gladys, gateway } = setup({ local: false, remote: 'bad-password' });
  await gateway.start(normalizeConfig({ ...LOCAL, ...REMOTE }));
  assert.deepEqual(gladys.fake.connectionStatuses.at(-1).message, MESSAGES.badPassword);
});

test('no gateway found and no remote access: asks for the configuration', async () => {
  const { gladys, gateway, timers } = setup();
  await gateway.start(normalizeConfig());
  assert.deepEqual(gladys.fake.connectionStatuses.at(-1).message, MESSAGES.noGatewayFound);
  assert.equal(timers.delays().length, 1, 'retried: the gateway may be powered off');
});

test('a circuit command reaches the gateway, publishes the state and fires the trigger', async () => {
  const { gladys, gateway, session, timers } = setup();
  await gateway.start(normalizeConfig(LOCAL));
  const feature = gladys.externalIds('circuit', 'ab-cd-ef-2').feature('power');
  await gateway.setValue(feature, 1);
  assert.deepEqual(session.calls.at(-1), ['setCircuitState', 2, true]);
  assert.equal(gladys.fake.lastState(feature), 1);
  assert.deepEqual(sceneEvents(gladys), [
    {
      key: 'circuit_changed',
      data: {
        device: gladys.externalIds('circuit', 'ab-cd-ef-2').device,
        state: 'on',
        circuit_name: 'Cleaner',
      },
    },
  ]);
  // The read that confirms the command changes nothing: no second event.
  await timers.fire(2_000);
  assert.equal(gladys.fake.sceneEvents.length, 1);
});

test('the setpoint is rounded and kept within the controller limits', async () => {
  const { gladys, gateway, session } = setup();
  await gateway.start(normalizeConfig(LOCAL));
  const feature = gladys.externalIds('body', 'ab-cd-ef-spa').feature('target-temperature');
  await gateway.setValue(feature, 55.4);
  assert.deepEqual(session.calls.at(-1), ['setSetPoint', 1, 40]);
  assert.equal(gladys.fake.lastState(feature), 40);
  assert.equal(await gateway.setSetPoint('pool', 26.6), 27);
});

test('the heat mode select sends the protocol value', async () => {
  const { gladys, gateway, session } = setup();
  await gateway.start(normalizeConfig(LOCAL));
  const feature = gladys.externalIds('body', 'ab-cd-ef-pool').feature('heat-mode');
  await gateway.setValue(feature, 'solar_preferred');
  assert.deepEqual(session.calls.at(-1), ['setHeatMode', 0, 2]);
  assert.equal(textState(gladys, 'body:ab-cd-ef-pool:heat-mode'), 'solar_preferred');
  await assert.rejects(gateway.setValue(feature, 'turbo'), /Unknown heat mode/);
});

test('a light show is sent to every color light and shown on the controller', async () => {
  const { gladys, gateway, session } = setup();
  await gateway.start(normalizeConfig(LOCAL));
  const feature = gladys.externalIds('controller', 'ab-cd-ef').feature('light-show');
  await gateway.setValue(feature, 'caribbean');
  assert.deepEqual(session.calls.at(-1), ['sendLightCommand', 7]);
  assert.equal(textState(gladys, 'controller:ab-cd-ef:light-show'), 'caribbean');
  await assert.rejects(gateway.setLightShow('disco'), /Unknown light show/);
});

test('the chlorinator keeps the output of the body not changed', async () => {
  const { gladys, gateway, session } = setup();
  await gateway.start(normalizeConfig(LOCAL));
  const feature = gladys.externalIds('chlorinator', 'ab-cd-ef').feature('pool-output');
  await gateway.setValue(feature, 65);
  assert.deepEqual(session.calls.at(-1), ['setChlorinatorOutput', 65, 20]);
  assert.deepEqual(await gateway.setChlorinatorOutput({ spa: 140 }), { pool: 65, spa: 100 });
});

test('a change pushed by the gateway is published and fires the triggers', async () => {
  const { gladys, gateway, session } = setup();
  await gateway.start(normalizeConfig(LOCAL));
  const bodies = structuredClone(session.equipmentState.bodies);
  bodies[0].heatStatus = 2;
  session.push({ freezeMode: 1, airTemp: 1, bodies });
  await flush();
  assert.deepEqual(sceneEvents(gladys), [
    { key: 'heater_changed', data: { body: 'pool', heating: 'on', water_temperature: 27 } },
    { key: 'freeze_protection_changed', data: { state: 'on', air_temperature: 1 } },
  ]);
  const heating = gladys.externalIds('body', 'ab-cd-ef-pool').feature('heating');
  assert.equal(gladys.fake.lastState(heating), 1);
});

test('commands are refused while disconnected', async () => {
  const { gateway } = setup({ local: false, remote: false });
  await gateway.start(normalizeConfig(LOCAL));
  await assert.rejects(gateway.setLightShow('on'), new RegExp(MESSAGES.notConnected.en));
});

test('a failed periodic read drops the connection and retries', async () => {
  const { gladys, gateway, session, timers } = setup();
  await gateway.start(normalizeConfig(LOCAL));
  session.failReads = true;
  await timers.fire(60_000);
  assert.equal(gateway.connected, false);
  assert.equal(session.closed, true);
  assert.equal(gladys.fake.transports.at(-1).transport, DEVICE_TRANSPORTS.UNREACHABLE);
  assert.deepEqual(timers.delays(), [RECONNECT_DELAYS_S[0] * 1000]);
});

test('a lost connection is reported and retried', async () => {
  const { gladys, gateway, session, timers } = setup();
  await gateway.start(normalizeConfig(LOCAL));
  session.lose();
  await flush();
  assert.equal(gateway.connected, false);
  assert.equal(gladys.fake.connectionStatuses.at(-1).connected, false);
  assert.deepEqual(timers.delays(), [RECONNECT_DELAYS_S[0] * 1000]);
  session.closed = false;
  await timers.fire(RECONNECT_DELAYS_S[0] * 1000);
  await flush();
  assert.equal(gateway.connected, true, 'reconnected');
});

test('stop closes the session and cancels every timer', async () => {
  const { gateway, session, timers } = setup();
  await gateway.start(normalizeConfig(LOCAL));
  await gateway.stop();
  assert.equal(session.closed, true);
  assert.deepEqual(timers.delays(), []);
});

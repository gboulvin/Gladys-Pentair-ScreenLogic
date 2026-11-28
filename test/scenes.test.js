import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { normalizeConfig } from '../src/config.js';
import { PoolGateway } from '../src/gateway.js';
import { buildModel } from '../src/model.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { computeSceneEvents } from '../src/triggers.js';
import { FakeSession, manualTimers } from './helpers/fakeSession.js';
import * as fixtures from './helpers/fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

async function connectedGateway() {
  const gladys = createFakeGladys();
  const session = new FakeSession();
  const gateway = new PoolGateway(gladys, {
    timers: manualTimers(),
    openSession: async () => session,
  });
  await gateway.start(normalizeConfig({ host: '192.168.1.50' }));
  return { gladys, gateway, session };
}

function assertDeclaredOutputs(key, outputs) {
  const declared = declarationOf('scene_actions', key).outputs ?? [];
  for (const [name, value] of Object.entries(outputs ?? {})) {
    const output = declared.find((candidate) => candidate.key === name);
    assert.ok(output, `${key}: output "${name}" is not declared, the core would drop it`);
    assert.equal(typeof value, output.type, `${key}: output "${name}" is a ${output.type}`);
  }
}

test('every scene action resolves its declared outputs', async () => {
  const { gateway, session } = await connectedGateway();
  const cases = {
    set_light_show: { show: 'party' },
    set_water_setpoint: { body: 'pool', temperature: 29 },
    set_heat_mode: { body: 'spa', mode: 'heater' },
    set_chlorinator_output: { pool_output: 40 },
    read_pool_status: {},
  };
  assert.deepEqual(Object.keys(cases).sort(), Object.keys(SCENE_ACTIONS).sort());
  for (const [key, fields] of Object.entries(cases)) {
    const outputs = await SCENE_ACTIONS[key](gateway, { fields });
    assertDeclaredOutputs(key, outputs);
  }
  assert.deepEqual(
    session.calls.filter(([name]) => name !== 'subscribe'),
    [
      ['sendLightCommand', 5],
      ['setSetPoint', 0, 29],
      ['setHeatMode', 1, 3],
      ['setChlorinatorOutput', 40, 20],
    ],
  );
});

test('read_pool_status returns the fresh values', async () => {
  const { gateway } = await connectedGateway();
  assert.deepEqual(await SCENE_ACTIONS.read_pool_status(gateway, { fields: {} }), {
    pool_temperature: 27,
    spa_temperature: 30,
    air_temperature: 24,
    ph: 7.42,
    orp: 710,
    salt_ppm: 3250,
    heating: false,
    freeze_protection: false,
  });
});

test('a scene action fails while the gateway is unreachable', async () => {
  const gateway = new PoolGateway(createFakeGladys(), { timers: manualTimers() });
  await assert.rejects(SCENE_ACTIONS.read_pool_status(gateway, { fields: {} }), /Not connected/);
});

test('trigger data only carries keys the trigger declares, filter values among the options', () => {
  const gladys = createFakeGladys();
  const before = buildModel(fixtures.rawAnswers());
  const raw = fixtures.rawAnswers();
  raw.equipmentState.circuitArray[1].state = 1;
  raw.equipmentState.bodies[1].heatStatus = 2;
  raw.equipmentState.freezeMode = 1;
  const events = computeSceneEvents(gladys, before, buildModel(raw));
  assert.deepEqual(
    events.map((event) => event.key),
    ['circuit_changed', 'heater_changed', 'freeze_protection_changed'],
  );
  for (const { key, data } of events) {
    const trigger = declarationOf('scene_triggers', key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `${key}: data.${name} is not declared`);
      assert.ok(value === null || typeof value !== 'object', `${key}: data.${name} is flat`);
      const filter = trigger.fields.find((field) => field.key === name);
      if (filter?.options) {
        assert.ok(
          filter.options.some((option) => option.value === value),
          `${key}: data.${name} "${value}" must be one of the filter options`,
        );
      }
    }
  }
});

test('no trigger without a previous model, nor when nothing changed', () => {
  const gladys = createFakeGladys();
  const model = buildModel(fixtures.rawAnswers());
  assert.deepEqual(computeSceneEvents(gladys, null, model), []);
  assert.deepEqual(computeSceneEvents(gladys, model, buildModel(fixtures.rawAnswers())), []);
});

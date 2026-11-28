import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_UNITS } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildCatalog, COMMANDS, FEATURES } from '../src/devices.js';
import { buildModel } from '../src/model.js';
import * as fixtures from './helpers/fixtures.js';

const gladys = createFakeGladys();
const model = buildModel(fixtures.rawAnswers());

test('Gladys accepts the discovery payload', async () => {
  const fresh = createFakeGladys();
  const { devices } = buildCatalog(fresh, model);
  await fresh.publishDiscoveredDevices(devices);
  assert.equal(fresh.fake.discoveredDevices.length, devices.length);
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of buildCatalog(gladys, model).devices) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('the devices mirror the equipment of the controller', () => {
  const names = buildCatalog(gladys, model).devices.map((device) => device.name);
  assert.deepEqual(names, [
    'ScreenLogic AB-CD-EF',
    'Pool',
    'Spa',
    'Spa',
    'Cleaner',
    'Pool Light',
    'Pool',
    'Waterfall',
    'Water chemistry',
    'Salt chlorinator',
    'Pump 1',
  ]);
});

test('a circuit hidden in the ScreenLogic app is not published', () => {
  const ids = buildCatalog(gladys, model).devices.map((device) => device.external_id);
  assert.ok(!ids.some((id) => id.endsWith(`circuit:${fixtures.GATEWAY_ID}-8`)));
});

test('external ids derive from the gateway id and the controller numbers only', () => {
  const { devices } = buildCatalog(gladys, model);
  const ids = devices.map((device) => device.external_id);
  assert.equal(new Set(ids).size, ids.length, 'no two devices share an external_id');
  // Renaming a circuit in the ScreenLogic app must not create a new device.
  const renamed = fixtures.rawAnswers();
  renamed.controllerConfig.circuitArray[1].name = 'Polaris';
  const renamedIds = buildCatalog(gladys, buildModel(renamed)).devices.map((d) => d.external_id);
  assert.deepEqual(renamedIds, ids);
  assert.ok(ids.includes(gladys.externalIds('circuit', 'ab-cd-ef-6').device));
  assert.ok(ids.includes(gladys.externalIds('body', 'ab-cd-ef-pool').device));
});

test('a light circuit is a light, the others are switches', () => {
  const { devices } = buildCatalog(gladys, model);
  const light = devices.find((device) => device.name === 'Pool Light');
  const cleaner = devices.find((device) => device.name === 'Cleaner');
  assert.equal(light.features[0].category, DEVICE_FEATURE_CATEGORIES.LIGHT);
  assert.equal(cleaner.features[0].category, DEVICE_FEATURE_CATEGORIES.SWITCH);
});

test('temperatures follow the unit of the controller', () => {
  const fahrenheit = fixtures.rawAnswers();
  fahrenheit.controllerConfig.degC = false;
  fahrenheit.controllerConfig.minSetPoint = [40, 40];
  fahrenheit.controllerConfig.maxSetPoint = [104, 104];
  const { devices } = buildCatalog(gladys, buildModel(fahrenheit));
  const pool = devices.find((device) => device.external_id.endsWith('body:ab-cd-ef-pool'));
  for (const feature of pool.features.filter((f) => f.unit)) {
    assert.equal(feature.unit, DEVICE_FEATURE_UNITS.FAHRENHEIT);
  }
  const setpoint = pool.features.find((f) => f.external_id.endsWith(FEATURES.TARGET_TEMPERATURE));
  assert.deepEqual([setpoint.min, setpoint.max], [40, 104]);
});

test('every controllable feature maps to a command, and only them', () => {
  const { devices, commands } = buildCatalog(gladys, model);
  const controllable = devices
    .flatMap((device) => device.features)
    .filter((feature) => !feature.read_only)
    .map((feature) => feature.external_id);
  assert.deepEqual([...commands.keys()].sort(), controllable.sort());
  const types = new Set([...commands.values()].map((command) => command.type));
  assert.deepEqual([...types].sort(), Object.values(COMMANDS).sort());
});

test('the states carry the values the gateway reported', () => {
  const { states } = buildCatalog(gladys, model);
  const value = (suffix) =>
    states.find((state) => state.device_feature_external_id.endsWith(suffix));
  assert.equal(value('body:ab-cd-ef-pool:water-temperature').state, 27);
  assert.equal(value('body:ab-cd-ef-pool:heat-mode').text, 'heater');
  assert.equal(value('circuit:ab-cd-ef-6:power').state, 1);
  assert.equal(value('chemistry:ab-cd-ef:ph').state, 7.42);
  assert.equal(value('chlorinator:ab-cd-ef:salt').state, 3250);
  assert.equal(value('pump:ab-cd-ef-1:power').state, 850);
});

test('a value the gateway did not report is not published', async () => {
  const raw = fixtures.rawAnswers();
  raw.pumpStatuses = {};
  const fresh = createFakeGladys();
  const { states } = buildCatalog(fresh, buildModel(raw));
  assert.ok(!states.some((state) => state.device_feature_external_id.includes(':pump:')));
  await fresh.publishStates(states);
});

test('a single-body system without options publishes a lean catalog', () => {
  const raw = fixtures.rawAnswers();
  raw.controllerConfig.equipment = {};
  raw.equipmentState.bodiesCount = 1;
  raw.controllerConfig.circuitArray = [{ circuitId: 6, name: 'Pool', function: 2, interface: 0 }];
  const { devices } = buildCatalog(gladys, buildModel(raw));
  assert.deepEqual(
    devices.map((device) => device.name),
    ['ScreenLogic AB-CD-EF', 'Pool', 'Pool'],
  );
  const controller = devices[0];
  assert.ok(!controller.features.some((f) => f.external_id.endsWith(FEATURES.LIGHT_SHOW)));
});

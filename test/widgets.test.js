import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { normalizeConfig } from '../src/config.js';
import { buildCatalog } from '../src/devices.js';
import { PoolGateway } from '../src/gateway.js';
import {
  POOL_CHEMISTRY_WIDGET,
  POOL_OVERVIEW_WIDGET,
  WIDGETS,
  createWidgetRefresher,
} from '../src/widgets.js';
import { FakeSession, manualTimers } from './helpers/fakeSession.js';
import * as fixtures from './helpers/fixtures.js';

async function connectedGateway(session = new FakeSession()) {
  const gladys = createFakeGladys();
  const gateway = new PoolGateway(gladys, {
    timers: manualTimers(),
    openSession: async () => session,
  });
  await gateway.start(normalizeConfig({ host: '192.168.1.50' }));
  return { gladys, gateway, session };
}

const request = { settings: {}, language: 'en', units: 'metric' };
const get = (gladys, gateway, key) => WIDGETS[key].get(gladys, { ...request, gateway });

test('the widget contents are rendered exactly as sent', async () => {
  const { gladys, gateway } = await connectedGateway();
  for (const key of Object.keys(WIDGETS)) {
    assert.deepEqual(validateWidgetContent(await get(gladys, gateway, key)), [], key);
  }
});

test('the disconnected contents are valid too', async () => {
  const gladys = createFakeGladys();
  const gateway = new PoolGateway(gladys, { timers: manualTimers() });
  for (const key of Object.keys(WIDGETS)) {
    const content = await get(gladys, gateway, key);
    assert.deepEqual(validateWidgetContent(content), [], key);
    assert.ok(content.components.some((component) => component.type === 'text'));
  }
});

test('a system without chemistry equipment says so', async () => {
  const session = new FakeSession({
    controllerConfig: fixtures.controllerConfig({ equipment: {} }),
  });
  const { gladys, gateway } = await connectedGateway(session);
  const content = await get(gladys, gateway, POOL_CHEMISTRY_WIDGET);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('warnings show in the chemistry widget', async () => {
  const session = new FakeSession();
  session.chemData = fixtures.chemData({ pH: 8.1, corrosive: true, pHTankLevel: 1 });
  const { gladys, gateway } = await connectedGateway(session);
  const content = await get(gladys, gateway, POOL_CHEMISTRY_WIDGET);
  assert.deepEqual(validateWidgetContent(content), []);
  const ph = content.components.find((component) => component.label === 'pH');
  assert.equal(ph.color, 'warning');
  const status = content.components.find((component) => component.type === 'status');
  assert.ok(
    status.items.some((item) => item.color === 'danger'),
    'the low tank shows',
  );
});

test('the live tiles reference features the integration publishes', async () => {
  const { gladys, gateway } = await connectedGateway();
  const featureIds = new Set(
    buildCatalog(gladys, gateway.model).devices.flatMap((device) =>
      device.features.map((feature) => feature.external_id),
    ),
  );
  for (const key of Object.keys(WIDGETS)) {
    const tiles = (await get(gladys, gateway, key)).components.filter((c) => c.device_feature);
    assert.ok(tiles.length > 0, `${key} has live tiles`);
    for (const tile of tiles) {
      assert.ok(featureIds.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
    }
  }
});

test('every button action is handled and answers a short multi-language toast', async () => {
  const { gladys, gateway, session } = await connectedGateway();
  const content = await get(gladys, gateway, POOL_OVERVIEW_WIDGET);
  const buttons = content.components.filter((c) => c.type === 'button' && c.action);
  assert.equal(buttons.length, 3);
  for (const { action } of buttons) {
    const toast = await WIDGETS[POOL_OVERVIEW_WIDGET].action(gladys, {
      actionKey: action.key,
      params: action.params ?? {},
      settings: {},
      gateway,
    });
    for (const lang of ['en', 'fr', 'de', 'es']) {
      assert.ok(toast[lang] && toast[lang].length <= 200, `toast.${lang}`);
    }
  }
  assert.deepEqual(
    session.calls.filter(([name]) => name === 'sendLightCommand'),
    [
      ['sendLightCommand', 1],
      ['sendLightCommand', 0],
    ],
  );
});

test('an unknown widget action fails, so the user sees the error', async () => {
  const { gladys, gateway } = await connectedGateway();
  await assert.rejects(
    WIDGETS[POOL_OVERVIEW_WIDGET].action(gladys, {
      actionKey: 'unknown',
      params: {},
      settings: {},
      gateway,
    }),
    /Unknown widget action/,
  );
});

test('the widgets are nudged only when what they compute changes', async () => {
  const { gladys, gateway, session } = await connectedGateway();
  const refresh = createWidgetRefresher(gladys);
  refresh(gateway);
  refresh(gateway);
  assert.equal(gladys.fake.widgetRefreshes.length, 2, 'one nudge per widget');
  session.push({ airTemp: 25 });
  await new Promise((resolve) => setImmediate(resolve));
  refresh(gateway);
  assert.equal(gladys.fake.widgetRefreshes.length, 2, 'a live value needs no nudge');
  session.push({ freezeMode: 1 });
  await new Promise((resolve) => setImmediate(resolve));
  refresh(gateway);
  assert.equal(gladys.fake.widgetRefreshes.length, 4);
});

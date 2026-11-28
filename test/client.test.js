import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { ScreenLogicSession, gatewayIdFrom } from '../src/screenlogic/client.js';

test('the gateway id is the end of its MAC or of its system name', () => {
  assert.equal(gatewayIdFrom('00-C0-33-AB-CD-EF'), 'ab-cd-ef');
  assert.equal(gatewayIdFrom('Pentair: AB-CD-EF'), 'ab-cd-ef');
  assert.equal(gatewayIdFrom(''), '');
  assert.equal(gatewayIdFrom(undefined), '');
});

// The part of node-screenlogic's UnitConnection the session uses.
function fakeUnit() {
  const unit = new EventEmitter();
  unit._hasAddedClient = false;
  unit.closeCalls = 0;
  unit.inFlight = 0;
  unit.maxInFlight = 0;
  unit.equipment = {
    getEquipmentStateAsync: async () => {
      unit.inFlight += 1;
      unit.maxInFlight = Math.max(unit.maxInFlight, unit.inFlight);
      await new Promise((resolve) => setImmediate(resolve));
      unit.inFlight -= 1;
      return { airTemp: 20 };
    },
  };
  unit.addClientAsync = async () => {
    unit._hasAddedClient = true;
  };
  unit.removeClientAsync = async () => {
    unit._hasAddedClient = false;
  };
  unit.closeAsync = async () => {
    // The library fires an unawaited "remove client" when this is still true.
    assert.equal(unit._hasAddedClient, false, 'closeAsync must not unsubscribe by itself');
    unit.closeCalls += 1;
  };
  return unit;
}

test('requests run one at a time', async () => {
  const unit = fakeUnit();
  const session = new ScreenLogicSession(unit, 'ab-cd-ef');
  await Promise.all([
    session.getEquipmentState(),
    session.getEquipmentState(),
    session.getEquipmentState(),
  ]);
  assert.equal(unit.maxInFlight, 1);
});

test('a failed request does not block the next ones', async () => {
  const unit = fakeUnit();
  const session = new ScreenLogicSession(unit, 'ab-cd-ef');
  const failing = session.request('boom', async () => {
    throw new Error('boom');
  });
  await assert.rejects(failing, /boom/);
  assert.deepEqual(await session.getEquipmentState(), { airTemp: 20 });
});

test('pushes reach the subscriber, and closing unsubscribes first', async () => {
  const unit = fakeUnit();
  const session = new ScreenLogicSession(unit, 'ab-cd-ef');
  const received = [];
  await session.subscribe({ onEquipmentState: (state) => received.push(state) });
  unit.emit('equipmentState', { airTemp: 21 });
  assert.deepEqual(received, [{ airTemp: 21 }]);
  await session.close();
  await session.close();
  assert.equal(unit.closeCalls, 1, 'closed once');
  await assert.rejects(session.getEquipmentState(), /session closed/);
});

test('a lost connection closes the session and tells its owner once', async () => {
  const unit = fakeUnit();
  const session = new ScreenLogicSession(unit, 'ab-cd-ef');
  let lost = 0;
  session.onLost(() => {
    lost += 1;
  });
  session.markLost('test');
  session.markLost('test again');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(lost, 1);
  assert.equal(session.closed, true);
});

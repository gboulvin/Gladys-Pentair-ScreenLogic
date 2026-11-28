// -----------------------------------------------------------------------------
// A fake ScreenLogic gateway with the API of ScreenLogicSession
// (src/screenlogic/client.js), recording the commands it receives, plus
// manual timers: the tests drive PoolGateway without any network nor delay.
// -----------------------------------------------------------------------------

import * as fixtures from './fixtures.js';

export class FakeSession {
  constructor({ gatewayId = fixtures.GATEWAY_ID, controllerConfig, equipmentState } = {}) {
    this.gatewayId = gatewayId;
    this.closed = false;
    this.calls = [];
    this.lostHandlers = [];
    this.handlers = {};
    this.controllerConfig = controllerConfig ?? fixtures.controllerConfig();
    this.equipmentState = equipmentState ?? fixtures.equipmentState();
    this.chemData = fixtures.chemData();
    this.chlorData = fixtures.chlorData();
    this.failReads = false;
  }

  record(name, ...args) {
    this.calls.push([name, ...args]);
  }

  read(value) {
    if (this.failReads) {
      return Promise.reject(new Error('ScreenLogic: pool status timed out'));
    }
    return Promise.resolve(structuredClone(value));
  }

  getVersion() {
    return Promise.resolve('POOL: 5.2 Build 738.0 Rel');
  }
  getControllerConfig() {
    return this.read(this.controllerConfig);
  }
  getEquipmentState() {
    return this.read(this.equipmentState);
  }
  getChemicalData() {
    return this.read(this.chemData);
  }
  getIntellichlorConfig() {
    return this.read(this.chlorData);
  }
  getPumpStatus(id) {
    return this.read(fixtures.pumpStatus({ pumpId: id }));
  }

  async setCircuitState(circuitId, on) {
    this.record('setCircuitState', circuitId, on);
    const circuit = this.equipmentState.circuitArray.find((c) => c.id === circuitId);
    circuit.state = on ? 1 : 0;
  }
  async setSetPoint(bodyIndex, temperature) {
    this.record('setSetPoint', bodyIndex, temperature);
    this.equipmentState.bodies[bodyIndex].setPoint = temperature;
  }
  async setHeatMode(bodyIndex, heatMode) {
    this.record('setHeatMode', bodyIndex, heatMode);
    this.equipmentState.bodies[bodyIndex].heatMode = heatMode;
  }
  async sendLightCommand(command) {
    this.record('sendLightCommand', command);
  }
  async setChlorinatorOutput(pool, spa) {
    this.record('setChlorinatorOutput', pool, spa);
    this.chlorData.poolSetPoint = pool;
    this.chlorData.spaSetPoint = spa;
  }

  async subscribe(handlers) {
    this.record('subscribe');
    this.handlers = handlers;
  }

  /** The gateway pushes a status change (keypad, app, schedule). */
  push(patch) {
    this.equipmentState = { ...this.equipmentState, ...patch };
    this.handlers.onEquipmentState?.(structuredClone(this.equipmentState));
  }

  onLost(handler) {
    this.lostHandlers.push(handler);
  }
  /** The connection drops. */
  lose() {
    this.closed = true;
    for (const handler of this.lostHandlers.splice(0)) {
      handler('test');
    }
  }

  async close() {
    this.closed = true;
  }
}

/** setTimeout / clearTimeout the test fires by hand. */
export function manualTimers() {
  let nextId = 1;
  const pending = new Map();
  return {
    setTimeout(fn, ms) {
      const id = nextId;
      nextId += 1;
      pending.set(id, { fn, ms });
      return id;
    },
    clearTimeout(id) {
      pending.delete(id);
    },
    /** Delays of the pending timers, in milliseconds. */
    delays() {
      return [...pending.values()].map((timer) => timer.ms);
    },
    /** Run (and remove) every pending timer of this delay. */
    async fire(ms) {
      const due = [...pending.entries()].filter(([, timer]) => timer.ms === ms);
      for (const [id, timer] of due) {
        pending.delete(id);
        await timer.fn();
      }
      return due.length;
    },
  };
}

// Let the promise callbacks of a push run.
export const flush = () => new Promise((resolve) => setImmediate(resolve));

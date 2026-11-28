// -----------------------------------------------------------------------------
// One session with a ScreenLogic gateway, on top of `node-screenlogic`.
//
// The library speaks the protocol (framing, login, the remote-access password
// encryption, the Pentair dispatcher). This wrapper adds what an always-on
// integration needs on top of it:
//   - requests run one at a time: the library matches a response to its
//     request by message type only, two concurrent requests of the same type
//     would swap their answers;
//   - every request has a deadline, so a silent gateway fails the call
//     instead of hanging it;
//   - the gateway identity (its MAC, sent as the login challenge) is captured:
//     it is the same through the LAN and through the remote service, which
//     keeps the device external ids stable whatever the transport;
//   - a lost connection ends the session instead of entering the library's
//     own reconnection, which retries without any delay against a gateway
//     that is down: the gateway manager (src/gateway.js) reconnects with a
//     backoff;
//   - closing never leaves the library's "remove client" request pending: it
//     rejects after its timeout with nobody listening, an unhandled rejection
//     that would stop the process.
//
// Everything the rest of the code needs goes through `openSession`, the one
// function the tests replace (see test/helpers/fakeSession.js).
// -----------------------------------------------------------------------------

import screenlogic from 'node-screenlogic';
import { createLogger } from '@gladysassistant/integration-sdk';
import { MESSAGES, UserError } from '../messages.js';

const { UnitConnection, RemoteLogin } = screenlogic;

const logger = createLogger({ name: 'screenlogic' });

const REQUEST_TIMEOUT_MS = 10_000;
const CONNECT_TIMEOUT_MS = 15_000;

function withTimeout(promise, ms, what) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`ScreenLogic: ${what} timed out`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * "00-C0-33-AB-CD-EF" (challenge) or "Pentair: AB-CD-EF" (system name) →
 * "ab-cd-ef": the three bytes the gateway prints in its own name.
 */
export function gatewayIdFrom(text) {
  const groups = String(text ?? '').match(/[0-9a-f]{2}/gi) ?? [];
  if (groups.length < 3) {
    return '';
  }
  return groups.slice(-3).join('-').toLowerCase();
}

/**
 * Ask the Pentair dispatcher where the gateway of `systemName` can be
 * reached. Resolves `{ host, port }`.
 */
export async function locateRemoteGateway(systemName) {
  const login = new RemoteLogin(systemName);
  const gateway = await withTimeout(login.connectAsync(), CONNECT_TIMEOUT_MS, 'remote lookup');
  if (!gateway?.gatewayFound || !gateway.ipAddr) {
    throw new UserError(MESSAGES.unknownSystem);
  }
  return { host: gateway.ipAddr, port: gateway.port };
}

/**
 * Open a logged-in session.
 * @param {{ host: string, port: number, password?: string, systemName?: string }} target
 * @returns {Promise<ScreenLogicSession>}
 */
export async function openSession({ host, port, password = '', systemName = '' }) {
  const unit = new UnitConnection();
  unit.init(systemName, host, port, password);
  unit.netTimeout = REQUEST_TIMEOUT_MS;
  let challenge = '';
  unit.on('challengeString', (value) => {
    challenge = value;
  });
  // Replace the library's reconnection: before the session exists a socket
  // error fails the connection at once (refused, unreachable), after it the
  // session is over.
  let session;
  let failConnection;
  const socketFailure = new Promise((_, reject) => {
    failConnection = reject;
  });
  socketFailure.catch(() => {});
  unit.reconnectAsync = async () => {
    if (session) {
      session.markLost('socket error');
    } else {
      failConnection(new Error(`ScreenLogic: cannot reach ${host}:${port}`));
    }
  };
  try {
    await withTimeout(
      Promise.race([unit.connectAsync(), socketFailure]),
      CONNECT_TIMEOUT_MS,
      'connection',
    );
  } catch (err) {
    await unit.closeAsync().catch(() => {});
    if (/login failed/i.test(err.message)) {
      throw new Error('ScreenLogic: the gateway refused the password', { cause: err });
    }
    throw err;
  }
  session = new ScreenLogicSession(unit, gatewayIdFrom(challenge) || gatewayIdFrom(systemName));
  unit.on('close', () => session.markLost('connection closed'));
  unit.on('end', () => session.markLost('connection ended'));
  logger.info(`Connected to the ScreenLogic gateway ${session.gatewayId || host}`);
  return session;
}

export class ScreenLogicSession {
  constructor(unit, gatewayId) {
    this.unit = unit;
    this.gatewayId = gatewayId;
    this.closed = false;
    this.queue = Promise.resolve();
    this.lostHandlers = [];
  }

  /** Register a callback run once when the connection is lost. */
  onLost(handler) {
    this.lostHandlers.push(handler);
  }

  markLost(reason) {
    if (this.closed) {
      return;
    }
    logger.warn(`Connection to the gateway lost (${reason})`);
    this.close().finally(() => {
      for (const handler of this.lostHandlers.splice(0)) {
        handler(reason);
      }
    });
  }

  // Run one request after the previous one settled, under a deadline.
  request(what, call) {
    const run = () => {
      if (this.closed) {
        return Promise.reject(new Error('ScreenLogic: session closed'));
      }
      return withTimeout(call(), REQUEST_TIMEOUT_MS, what);
    };
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => {});
    return result;
  }

  async getVersion() {
    const { version } = await this.request('version', () => this.unit.getVersionAsync());
    return version;
  }

  getControllerConfig() {
    return this.request('controller config', () => this.unit.equipment.getControllerConfigAsync());
  }

  getEquipmentState() {
    return this.request('pool status', () => this.unit.equipment.getEquipmentStateAsync());
  }

  getChemicalData() {
    return this.request('chemistry', () => this.unit.chem.getChemicalDataAsync());
  }

  getIntellichlorConfig() {
    return this.request('chlorinator', () => this.unit.chlor.getIntellichlorConfigAsync());
  }

  getPumpStatus(pumpId) {
    return this.request(`pump ${pumpId}`, () => this.unit.pump.getPumpStatusAsync(pumpId));
  }

  setCircuitState(circuitId, on) {
    return this.request(`circuit ${circuitId}`, () =>
      this.unit.circuits.setCircuitStateAsync(circuitId, on),
    );
  }

  setSetPoint(bodyIndex, temperature) {
    return this.request('setpoint', () =>
      this.unit.bodies.setSetPointAsync(bodyIndex, temperature),
    );
  }

  setHeatMode(bodyIndex, heatMode) {
    return this.request('heat mode', () => this.unit.bodies.setHeatModeAsync(bodyIndex, heatMode));
  }

  sendLightCommand(command) {
    return this.request('light command', () => this.unit.circuits.sendLightCommandAsync(command));
  }

  setChlorinatorOutput(poolOutput, spaOutput) {
    return this.request('chlorinator output', () =>
      this.unit.chlor.setIntellichlorOutputAsync(poolOutput, spaOutput),
    );
  }

  /**
   * Subscribe to the updates the gateway pushes when something changes
   * (a keypad, the Pentair app, a schedule): status and chemistry.
   */
  async subscribe({ onEquipmentState, onChemicalData }) {
    this.unit.on('equipmentState', (state) => onEquipmentState?.(state));
    this.unit.on('chemicalData', (data) => onChemicalData?.(data));
    await this.request('push subscription', () => this.unit.addClientAsync());
  }

  async close() {
    if (this.closed) {
      return;
    }
    this.closed = true;
    // Unsubscribe ourselves (bounded wait), then tell the library there is
    // nothing left to unsubscribe: its closeAsync would otherwise fire a
    // "remove client" request it never awaits (see the header).
    if (this.unit._hasAddedClient) {
      await withTimeout(this.unit.removeClientAsync(), 2_000, 'unsubscribe').catch(() => {});
      this.unit._hasAddedClient = false;
    }
    await this.unit.closeAsync().catch((err) => logger.debug(`close: ${err.message}`));
  }
}

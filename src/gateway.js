// -----------------------------------------------------------------------------
// The ScreenLogic gateway, as the integration sees it: one connection, kept
// open, and the pool model it feeds.
//
//   - connect: through the LAN or through the Pentair remote service, in the
//     order of the "Prefer the local connection" toggle, falling back to the
//     other one (reported as a degraded transport);
//   - read: the controller configuration once per connection (it lists the
//     circuits, so it drives the devices), then the status every
//     `refresh_interval` seconds, plus what the gateway pushes in between;
//   - publish: the changed states, the scene events, the transport badge;
//   - command: circuits, setpoints, heat modes, light shows, chlorinator;
//   - recover: a lost connection is retried with a growing delay.
//
// The network goes through injectable functions (`openSession`,
// `locateRemoteGateway`, `discoverGateways`) and timers, so the tests drive
// the whole lifecycle with a fake gateway.
// -----------------------------------------------------------------------------

import { createLogger, DEVICE_TRANSPORTS } from '@gladysassistant/integration-sdk';
import { hasRemoteAccess } from './config.js';
import { buildCatalog, COMMANDS, deviceIds, FEATURES } from './devices.js';
import { MESSAGES, UserError } from './messages.js';
import { buildModel, hasChlorinator, hasIntelliChem, presentPumpIds } from './model.js';
import * as client from './screenlogic/client.js';
import { bodyByKey, heatModeByKey, lightShowByKey } from './screenlogic/constants.js';
import { discoverGateways } from './screenlogic/discovery.js';
import { computeSceneEvents } from './triggers.js';

const logger = createLogger({ name: 'gateway' });

// Seconds before each reconnection attempt, the last one repeating.
export const RECONNECT_DELAYS_S = [15, 30, 60, 120, 300];
// A command is confirmed by a fresh read shortly after (and by the push).
const COMMAND_SETTLE_MS = 2_000;
// An unchanged value is re-sent every 30 minutes, so it stays recently dated.
const STATE_HEARTBEAT_MS = 30 * 60 * 1000;

const isPasswordError = (err) => /password/i.test(err?.message ?? '');

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export class PoolGateway {
  constructor(gladys, deps = {}) {
    this.gladys = gladys;
    this.openSession = deps.openSession ?? client.openSession;
    this.locateRemoteGateway = deps.locateRemoteGateway ?? client.locateRemoteGateway;
    this.discoverGateways = deps.discoverGateways ?? discoverGateways;
    this.timers = deps.timers ?? { setTimeout, clearTimeout };
    // Called whenever the model or the connection changes (widget nudges).
    this.onChange = deps.onChange ?? (() => {});

    this.config = null;
    this.session = null;
    this.raw = null;
    this.model = null;
    this.transport = { transport: DEVICE_TRANSPORTS.UNREACHABLE };
    this.lastError = null;
    this.attempt = 0;
    // Bumped by every start/stop: a connection attempt or a timer of an older
    // generation sees it and gives up instead of acting on a stale config.
    this.generation = 0;
    this.discovered = null;
    this.publishedDeviceIds = [];
    this.refreshTimer = null;
    this.reconnectTimer = null;
    this.settleTimer = null;
  }

  get connected() {
    return Boolean(this.session && !this.session.closed && this.model);
  }

  /** (Re)start with a configuration: drops the current connection first. */
  async start(config) {
    await this.stop();
    this.config = config;
    this.attempt = 0;
    return this.connect(this.generation);
  }

  async stop() {
    this.generation += 1;
    this.clearTimers();
    await this.dropSession();
  }

  clearTimers() {
    for (const name of ['refreshTimer', 'reconnectTimer', 'settleTimer']) {
      if (this[name]) {
        this.timers.clearTimeout(this[name]);
        this[name] = null;
      }
    }
  }

  async dropSession() {
    const session = this.session;
    this.session = null;
    if (session) {
      await session.close();
    }
  }

  // --- Connection ------------------------------------------------------------

  async localTarget() {
    if (this.config.host) {
      return { host: this.config.host, port: this.config.port };
    }
    if (!this.discovered) {
      const gateways = await this.discoverGateways(this.gladys);
      // Several gateways on the LAN: the system name, when given, says which.
      const wanted = this.config.system_name.toLowerCase();
      const gateway =
        gateways.find((candidate) => candidate.name.toLowerCase() === wanted) ?? gateways[0];
      if (!gateway) {
        throw new UserError(MESSAGES.noGatewayFound);
      }
      this.discovered = { host: gateway.host, port: gateway.port };
    }
    return this.discovered;
  }

  async establish() {
    const { config } = this;
    const order = config.GLADYS_PREFER_LOCAL ? ['local', 'cloud'] : ['cloud', 'local'];
    const errors = [];
    for (const kind of order) {
      if (kind === 'cloud' && !hasRemoteAccess(config)) {
        continue;
      }
      try {
        const target =
          kind === 'local'
            ? await this.localTarget()
            : await this.locateRemoteGateway(config.system_name);
        const session = await this.openSession({
          ...target,
          password: config.password,
          systemName: config.system_name,
        });
        // The preferred channel was tried and failed: it works, not as wished.
        const transport =
          errors.length > 0
            ? {
                transport: kind,
                degraded: true,
                message: kind === 'cloud' ? MESSAGES.localFallback : MESSAGES.remoteFallback,
              }
            : { transport: kind };
        return { session, transport };
      } catch (err) {
        logger.warn(`${kind} connection failed: ${err.message}`);
        if (kind === 'local') {
          // The gateway may have moved: look for it again next time.
          this.discovered = null;
        }
        errors.push(err);
      }
    }
    if (errors.length === 0) {
      throw new UserError(MESSAGES.notConfigured);
    }
    throw errors.find(isPasswordError) ?? errors.at(-1);
  }

  async connect(generation) {
    let established;
    try {
      established = await this.establish();
    } catch (err) {
      if (generation === this.generation) {
        await this.fail(err, generation);
      }
      return false;
    }
    if (generation !== this.generation) {
      await established.session.close();
      return false;
    }
    this.session = established.session;
    this.transport = established.transport;
    this.session.onLost(() => this.handleLost(generation));
    try {
      await this.load();
      await this.session.subscribe({
        onEquipmentState: (equipmentState) => this.onPush({ equipmentState }),
        onChemicalData: (chemData) => this.onPush({ chemData }),
      });
      await this.publishDevices();
      await this.publishTransports();
      await this.gladys.setConnectionStatus(true);
    } catch (err) {
      if (generation !== this.generation) {
        return false;
      }
      await this.dropSession();
      await this.fail(err, generation);
      return false;
    }
    this.attempt = 0;
    this.lastError = null;
    this.scheduleRefresh(generation);
    this.onChange();
    return true;
  }

  async fail(err, generation) {
    this.lastError = err;
    this.transport = { transport: DEVICE_TRANSPORTS.UNREACHABLE };
    logger.warn(`ScreenLogic unavailable: ${err.message}`);
    let message = MESSAGES.unreachable;
    if (err.localized) {
      message = err.localized;
    } else if (isPasswordError(err)) {
      message = MESSAGES.badPassword;
    }
    await this.publishTransports().catch((e) => logger.debug(`transports: ${e.message}`));
    await this.gladys.setConnectionStatus(false, message).catch(() => {});
    this.onChange();
    // Nothing to retry until the user fills the configuration in.
    if (message !== MESSAGES.notConfigured) {
      this.scheduleReconnect(generation);
    }
  }

  handleLost(generation) {
    if (generation !== this.generation) {
      return;
    }
    this.session = null;
    this.clearTimers();
    this.fail(new Error('connection lost'), generation).catch(() => {});
  }

  scheduleReconnect(generation) {
    const delay = RECONNECT_DELAYS_S[Math.min(this.attempt, RECONNECT_DELAYS_S.length - 1)];
    this.attempt += 1;
    this.timers.clearTimeout(this.reconnectTimer);
    this.reconnectTimer = this.timers.setTimeout(() => {
      this.reconnectTimer = null;
      if (generation === this.generation) {
        this.connect(generation).catch((err) => logger.error('Reconnection failed', err));
      }
    }, delay * 1000);
  }

  // --- Reading ----------------------------------------------------------------

  async load() {
    const { session } = this;
    const version = await session.getVersion().catch(() => '');
    const controllerConfig = await session.getControllerConfig();
    this.raw = {
      gatewayId: session.gatewayId || client.gatewayIdFrom(this.config.system_name),
      version,
      controllerConfig,
      pumpStatuses: {},
    };
    if (!this.raw.gatewayId) {
      throw new Error('the gateway did not tell its identity');
    }
    // A new connection is a snapshot, not a change: no scene event for it.
    this.model = null;
    await this.readStatus();
  }

  async readStatus() {
    const { session } = this;
    if (!session || !this.raw) {
      return;
    }
    const { controllerConfig } = this.raw;
    const next = { equipmentState: await session.getEquipmentState() };
    // Optional equipment: a failed read keeps the previous values.
    if (hasIntelliChem(controllerConfig)) {
      next.chemData = await session.getChemicalData().catch((err) => {
        logger.warn(`Chemistry read failed: ${err.message}`);
        return this.raw.chemData;
      });
    }
    if (hasChlorinator(controllerConfig)) {
      next.chlorData = await session.getIntellichlorConfig().catch((err) => {
        logger.warn(`Chlorinator read failed: ${err.message}`);
        return this.raw.chlorData;
      });
    }
    const pumpStatuses = {};
    for (const id of presentPumpIds(controllerConfig)) {
      pumpStatuses[id] = await session.getPumpStatus(id).catch(() => this.raw.pumpStatuses[id]);
    }
    next.pumpStatuses = pumpStatuses;
    await this.update(next);
  }

  /** Fold new raw data into the model, then publish what changed. */
  async update(partial) {
    if (!this.raw) {
      return;
    }
    this.raw = { ...this.raw, ...partial };
    const previous = this.model;
    const model = buildModel(this.raw);
    this.model = model;
    const events = computeSceneEvents(this.gladys, previous, model);
    const { states } = buildCatalog(this.gladys, model);
    // A refused publication (rate limit, Gladys restarting) is no reason to
    // drop the gateway: the SDK re-sends the values it could not deliver
    // with the next call.
    await this.gladys
      .publishChangedStates(states, { heartbeat: STATE_HEARTBEAT_MS })
      .catch((err) => logger.warn(`States not published: ${err.message}`));
    for (const { key, data } of events) {
      await this.gladys
        .publishSceneEvent(key, data)
        .catch((err) => logger.warn(`Scene event ${key} refused: ${err.message}`));
    }
    this.onChange();
  }

  onPush(partial) {
    this.update(partial).catch((err) => logger.warn(`Push update failed: ${err.message}`));
  }

  scheduleRefresh(generation) {
    this.timers.clearTimeout(this.refreshTimer);
    this.refreshTimer = this.timers.setTimeout(async () => {
      this.refreshTimer = null;
      if (generation !== this.generation || !this.session) {
        return;
      }
      try {
        await this.readStatus();
        this.scheduleRefresh(generation);
      } catch (err) {
        if (generation !== this.generation) {
          return;
        }
        logger.warn(`Status read failed: ${err.message}`);
        await this.dropSession();
        await this.fail(err, generation);
      }
    }, this.config.refresh_interval * 1000);
  }

  // Read again shortly after a command, to publish the confirmed state.
  settleSoon() {
    this.timers.clearTimeout(this.settleTimer);
    this.settleTimer = this.timers.setTimeout(() => {
      this.settleTimer = null;
      this.readStatus().catch((err) => logger.warn(`Read after command failed: ${err.message}`));
    }, COMMAND_SETTLE_MS);
  }

  // --- Publishing ---------------------------------------------------------------

  async publishDevices() {
    const { devices } = buildCatalog(this.gladys, this.model);
    await this.gladys.publishDiscoveredDevices(devices);
    this.publishedDeviceIds = devices.map((device) => device.external_id);
  }

  async publishTransports() {
    if (this.publishedDeviceIds.length === 0) {
      return;
    }
    await this.gladys.publishTransports(
      this.publishedDeviceIds.map((externalId) => ({ external_id: externalId, ...this.transport })),
    );
  }

  // --- Commands -------------------------------------------------------------------

  requireSession() {
    if (!this.connected) {
      throw new UserError(MESSAGES.notConnected);
    }
    return this.session;
  }

  requireBody(bodyKey) {
    this.requireSession();
    const body = this.model.bodies.find((candidate) => candidate.key === bodyKey);
    if (!body || !bodyByKey(bodyKey)) {
      throw new UserError(MESSAGES.unknownBody);
    }
    return body;
  }

  /** Route a Gladys device command (onSetValue) to the gateway. */
  async setValue(featureExternalId, value) {
    this.requireSession();
    const command = buildCatalog(this.gladys, this.model).commands.get(featureExternalId);
    if (!command) {
      throw new Error(`No command for ${featureExternalId}`);
    }
    switch (command.type) {
      case COMMANDS.CIRCUIT:
        return this.setCircuit(command.circuitId, Number(value) === 1);
      case COMMANDS.SETPOINT:
        return this.setSetPoint(command.body, Number(value));
      case COMMANDS.HEAT_MODE:
        return this.setHeatMode(command.body, String(value));
      case COMMANDS.LIGHT_SHOW:
        return this.setLightShow(String(value));
      case COMMANDS.CHLORINATOR_OUTPUT:
        return this.setChlorinatorOutput({ [command.body]: Number(value) });
      default:
        throw new Error(`Unknown command ${command.type}`);
    }
  }

  patchEquipmentState(patch) {
    return this.update({ equipmentState: { ...this.raw.equipmentState, ...patch } });
  }

  async setCircuit(circuitId, on) {
    const session = this.requireSession();
    await session.setCircuitState(circuitId, on);
    const circuitArray = (this.raw.equipmentState.circuitArray ?? []).map((circuit) =>
      circuit.id === circuitId ? { ...circuit, state: on ? 1 : 0 } : circuit,
    );
    await this.patchEquipmentState({ circuitArray });
    this.settleSoon();
  }

  patchBody(bodyIndex, patch) {
    const bodies = (this.raw.equipmentState.bodies ?? []).map((body, index) =>
      index === bodyIndex ? { ...body, ...patch } : body,
    );
    return this.patchEquipmentState({ bodies });
  }

  /** Resolves the setpoint actually sent (rounded, within the controller limits). */
  async setSetPoint(bodyKey, temperature) {
    const body = this.requireBody(bodyKey);
    if (!Number.isFinite(temperature)) {
      throw new Error(`Invalid temperature: ${temperature}`);
    }
    const setPoint = clamp(Math.round(temperature), body.minSetPoint, body.maxSetPoint);
    await this.session.setSetPoint(body.index, setPoint);
    await this.patchBody(body.index, { setPoint });
    this.settleSoon();
    return setPoint;
  }

  async setHeatMode(bodyKey, modeKey) {
    const body = this.requireBody(bodyKey);
    const mode = heatModeByKey(modeKey);
    if (!mode) {
      throw new Error(`Unknown heat mode: ${modeKey}`);
    }
    await this.session.setHeatMode(body.index, mode.value);
    await this.patchBody(body.index, { heatMode: mode.value });
    this.settleSoon();
  }

  async setLightShow(showKey) {
    const session = this.requireSession();
    const show = lightShowByKey(showKey);
    if (!show) {
      throw new UserError(MESSAGES.unknownLightShow);
    }
    await session.sendLightCommand(show.command);
    if (this.model.hasColorLights) {
      const ids = deviceIds.controller(this.gladys, this.model);
      await this.gladys.publishState(ids.feature(FEATURES.LIGHT_SHOW), { text: show.key });
    }
    // "All on" / "All off" switch the light circuits: read them back.
    this.settleSoon();
  }

  /** Resolves the outputs actually sent, in percent. */
  async setChlorinatorOutput({ pool, spa }) {
    const session = this.requireSession();
    const { chlorinator } = this.model;
    if (!chlorinator) {
      throw new UserError(MESSAGES.noChlorinator);
    }
    const percent = (value, current) =>
      Number.isFinite(value) ? clamp(Math.round(value), 0, 100) : current;
    const outputs = {
      pool: percent(pool, chlorinator.poolOutput),
      spa: percent(spa, chlorinator.spaOutput),
    };
    await session.setChlorinatorOutput(outputs.pool, outputs.spa);
    await this.update({
      chlorData: { ...this.raw.chlorData, poolSetPoint: outputs.pool, spaSetPoint: outputs.spa },
    });
    this.settleSoon();
    return outputs;
  }

  /** Connect now if needed (Configuration screen test), resolves `connected`. */
  async ensureConnected() {
    if (this.connected) {
      return true;
    }
    this.timers.clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.attempt = 0;
    return this.connect(this.generation);
  }
}

// -----------------------------------------------------------------------------
// Gateway answers as node-screenlogic decodes them, for an IntelliTouch with a
// pool and a spa, an IntelliBrite light, an IntelliChem, an IntelliChlor and
// one IntelliFlo pump. Every test gets fresh copies (the gateway patches them).
// -----------------------------------------------------------------------------

export const GATEWAY_ID = 'ab-cd-ef';

export function controllerConfig(overrides = {}) {
  return {
    controllerId: 0,
    minSetPoint: [10, 10],
    maxSetPoint: [40, 40],
    degC: true,
    controllerType: 1,
    hwType: 0,
    equipment: {
      POOL_SOLARPRESENT: false,
      POOL_CHLORPRESENT: true,
      POOL_IBRITEPRESENT: true,
      POOL_IFLOWPRESENT0: true,
      POOL_ICHEMPRESENT: true,
    },
    circuitArray: [
      { circuitId: 1, name: 'Spa', function: 1, interface: 1 },
      { circuitId: 2, name: 'Cleaner', function: 5, interface: 2 },
      { circuitId: 3, name: 'Pool Light', function: 16, interface: 4 },
      { circuitId: 6, name: 'Pool', function: 2, interface: 0 },
      { circuitId: 7, name: 'Waterfall', function: 0, interface: 2 },
      { circuitId: 8, name: 'Aux Extra', function: 0, interface: 5 },
    ],
    ...overrides,
  };
}

export function equipmentState(overrides = {}) {
  return {
    panelMode: 0,
    freezeMode: 0,
    airTemp: 24,
    bodiesCount: 2,
    bodies: [
      { id: 1, currentTemp: 27, heatStatus: 0, setPoint: 28, coolSetPoint: 0, heatMode: 3 },
      { id: 2, currentTemp: 30, heatStatus: 0, setPoint: 36, coolSetPoint: 0, heatMode: 0 },
    ],
    circuitArray: [
      { id: 1, state: 0 },
      { id: 2, state: 0 },
      { id: 3, state: 1 },
      { id: 6, state: 1 },
      { id: 7, state: 0 },
      { id: 8, state: 0 },
    ],
    pH: 7.4,
    orp: 700,
    saturation: 0.1,
    saltPPM: 3200,
    pHTank: 4,
    orpTank: 5,
    alarms: 0,
    ...overrides,
  };
}

export function chemData(overrides = {}) {
  return {
    isValid: true,
    pH: 7.42,
    orp: 710,
    pHSetPoint: 7.5,
    orpSetPoint: 700,
    pHTankLevel: 4,
    orpTankLevel: 5,
    saturation: 0.12,
    corrosive: false,
    scaling: false,
    ...overrides,
  };
}

export function chlorData(overrides = {}) {
  return {
    installed: true,
    status: 1,
    poolSetPoint: 50,
    spaSetPoint: 20,
    salt: 3250,
    flags: 0,
    superChlorTimer: 0,
    ...overrides,
  };
}

export function pumpStatus(overrides = {}) {
  return { isRunning: true, pumpWatts: 850, pumpRPMs: 2500, pumpGPMs: 0, ...overrides };
}

/** The raw answers of a full read, as PoolGateway keeps them. */
export function rawAnswers() {
  return {
    gatewayId: GATEWAY_ID,
    version: 'POOL: 5.2 Build 738.0 Rel',
    controllerConfig: controllerConfig(),
    equipmentState: equipmentState(),
    chemData: chemData(),
    chlorData: chlorData(),
    pumpStatuses: { 1: pumpStatus() },
  };
}

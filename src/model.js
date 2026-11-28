// -----------------------------------------------------------------------------
// Pool model: the raw ScreenLogic answers (controller configuration,
// equipment state, chemistry, chlorinator, pumps) folded into one plain
// object the devices, scenes and widgets read. Pure functions, no I/O: the
// tests build models from recorded gateway answers.
// -----------------------------------------------------------------------------

import {
  BODIES,
  HIDDEN_CIRCUIT_INTERFACES,
  isColorLightFunction,
  isLightFunction,
} from './screenlogic/constants.js';

const PUMP_SLOTS = 8;

/** Pump ids (1-8) the controller declares, from its equipment flags. */
export function presentPumpIds(controllerConfig) {
  const equipment = controllerConfig?.equipment ?? {};
  const ids = [];
  for (let slot = 0; slot < PUMP_SLOTS; slot += 1) {
    if (equipment[`POOL_IFLOWPRESENT${slot}`]) {
      ids.push(slot + 1);
    }
  }
  return ids;
}

export function hasIntelliChem(controllerConfig) {
  return Boolean(controllerConfig?.equipment?.POOL_ICHEMPRESENT);
}

export function hasChlorinator(controllerConfig) {
  return Boolean(controllerConfig?.equipment?.POOL_CHLORPRESENT);
}

function finiteOr(value, fallback = null) {
  return Number.isFinite(value) ? value : fallback;
}

function buildBodies(controllerConfig, equipmentState) {
  const count = Math.max(1, Math.min(2, equipmentState?.bodiesCount ?? 1));
  return BODIES.slice(0, count).map((body) => {
    const state = equipmentState?.bodies?.[body.index] ?? {};
    const heatStatus = finiteOr(state.heatStatus, 0);
    return {
      ...body,
      currentTemp: finiteOr(state.currentTemp),
      setPoint: finiteOr(state.setPoint),
      minSetPoint: finiteOr(controllerConfig?.minSetPoint?.[body.index], 0),
      maxSetPoint: finiteOr(controllerConfig?.maxSetPoint?.[body.index], 104),
      heatMode: finiteOr(state.heatMode, 0),
      heatStatus,
      heating: heatStatus > 0,
    };
  });
}

function buildCircuits(controllerConfig, equipmentState) {
  const states = new Map((equipmentState?.circuitArray ?? []).map((c) => [c.id, c]));
  return (controllerConfig?.circuitArray ?? [])
    .filter((circuit) => !HIDDEN_CIRCUIT_INTERFACES.has(circuit.interface))
    .map((circuit) => ({
      id: circuit.circuitId,
      name: (circuit.name || `Circuit ${circuit.circuitId}`).trim(),
      function: circuit.function,
      interface: circuit.interface,
      isLight: isLightFunction(circuit.function),
      isColorLight: isColorLightFunction(circuit.function),
      on: (states.get(circuit.circuitId)?.state ?? 0) !== 0,
    }));
}

function buildChemistry(controllerConfig, equipmentState, chemData) {
  if (!hasIntelliChem(controllerConfig)) {
    return null;
  }
  const valid = chemData?.isValid === true;
  return {
    ph: finiteOr(valid ? chemData.pH : equipmentState?.pH),
    orp: finiteOr(valid ? chemData.orp : equipmentState?.orp),
    saturation: finiteOr(valid ? chemData.saturation : equipmentState?.saturation),
    phSetPoint: valid ? finiteOr(chemData.pHSetPoint) : null,
    orpSetPoint: valid ? finiteOr(chemData.orpSetPoint) : null,
    phTankLevel: finiteOr(valid ? chemData.pHTankLevel : equipmentState?.pHTank),
    orpTankLevel: finiteOr(valid ? chemData.orpTankLevel : equipmentState?.orpTank),
    corrosive: valid ? Boolean(chemData.corrosive) : false,
    scaling: valid ? Boolean(chemData.scaling) : false,
  };
}

function buildChlorinator(controllerConfig, equipmentState, chlorData) {
  if (!hasChlorinator(controllerConfig) || chlorData?.installed === false) {
    return null;
  }
  return {
    poolOutput: finiteOr(chlorData?.poolSetPoint, 0),
    spaOutput: finiteOr(chlorData?.spaSetPoint, 0),
    saltPPM: finiteOr(chlorData?.salt ?? equipmentState?.saltPPM),
    superChlorinating: (chlorData?.superChlorTimer ?? 0) > 0,
  };
}

function buildPumps(controllerConfig, pumpStatuses) {
  return presentPumpIds(controllerConfig).map((id) => {
    const status = pumpStatuses?.[id];
    return {
      id,
      running: Boolean(status?.isRunning),
      watts: finiteOr(status?.pumpWatts),
      rpm: finiteOr(status?.pumpRPMs),
      gpm: finiteOr(status?.pumpGPMs),
    };
  });
}

/**
 * @param {object} raw
 * @param {string} raw.gatewayId       "ab-cd-ef", stable across transports
 * @param {string} [raw.version]        gateway firmware version
 * @param {object} raw.controllerConfig getControllerConfigAsync()
 * @param {object} raw.equipmentState   getEquipmentStateAsync() or a push
 * @param {object} [raw.chemData]       getChemicalDataAsync()
 * @param {object} [raw.chlorData]      getIntellichlorConfigAsync()
 * @param {Record<number, object>} [raw.pumpStatuses] getPumpStatusAsync() by pump id
 */
export function buildModel({
  gatewayId,
  version = '',
  controllerConfig,
  equipmentState,
  chemData,
  chlorData,
  pumpStatuses,
}) {
  const circuits = buildCircuits(controllerConfig, equipmentState);
  return {
    gatewayId,
    version,
    temperatureUnit: controllerConfig?.degC ? 'celsius' : 'fahrenheit',
    airTemp: finiteOr(equipmentState?.airTemp),
    freezeMode: (equipmentState?.freezeMode ?? 0) !== 0,
    bodies: buildBodies(controllerConfig, equipmentState),
    circuits,
    hasColorLights:
      Boolean(controllerConfig?.equipment?.POOL_IBRITEPRESENT) ||
      circuits.some((circuit) => circuit.isColorLight),
    chemistry: buildChemistry(controllerConfig, equipmentState, chemData),
    chlorinator: buildChlorinator(controllerConfig, equipmentState, chlorData),
    pumps: buildPumps(controllerConfig, pumpStatuses),
  };
}

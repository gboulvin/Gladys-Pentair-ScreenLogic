// -----------------------------------------------------------------------------
// Gladys devices of a ScreenLogic system, built from the pool model.
//
//   - controller   air temperature, color light shows (when color lights exist)
//   - body         pool / spa: water temperature, heat setpoint, heat mode,
//                  heating in progress
//   - circuit      one per circuit shown in the ScreenLogic app: pump, cleaner,
//                  lights, waterfall, jets... (light or switch)
//   - chemistry    IntelliChem: pH, ORP, saturation index
//   - chlorinator  IntelliChlor: output per body, salt level
//   - pump         IntelliFlo: power, speed
//
// External ids are forever (see CLAUDE.md): they are built from the gateway
// id (the end of its MAC, the same through the LAN and the remote service)
// and from the circuit / body / pump numbers the controller gives, never
// from a name the user can change.
//
// `buildCatalog` returns the discovery payload, the current states and the
// command each controllable feature maps to, so the three never disagree.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
  DEVICE_FEATURE_UNITS as UNITS,
} from '@gladysassistant/integration-sdk';
import { HEAT_MODES, LIGHT_SHOWS, heatModeByValue } from './screenlogic/constants.js';

export const FEATURES = {
  AIR_TEMPERATURE: 'air-temperature',
  LIGHT_SHOW: 'light-show',
  WATER_TEMPERATURE: 'water-temperature',
  TARGET_TEMPERATURE: 'target-temperature',
  HEAT_MODE: 'heat-mode',
  HEATING: 'heating',
  POWER: 'power',
  PH: 'ph',
  ORP: 'orp',
  SATURATION: 'saturation',
  POOL_OUTPUT: 'pool-output',
  SPA_OUTPUT: 'spa-output',
  SALT: 'salt',
  SPEED: 'speed',
};

export const COMMANDS = {
  CIRCUIT: 'circuit',
  SETPOINT: 'setpoint',
  HEAT_MODE: 'heat-mode',
  LIGHT_SHOW: 'light-show',
  CHLORINATOR_OUTPUT: 'chlorinator-output',
};

// Device id helpers, also used by the scenes and the widgets.
export const deviceIds = {
  controller: (gladys, model) => gladys.externalIds('controller', model.gatewayId),
  body: (gladys, model, body) => gladys.externalIds('body', `${model.gatewayId}-${body.key}`),
  circuit: (gladys, model, circuit) =>
    gladys.externalIds('circuit', `${model.gatewayId}-${circuit.id}`),
  chemistry: (gladys, model) => gladys.externalIds('chemistry', model.gatewayId),
  chlorinator: (gladys, model) => gladys.externalIds('chlorinator', model.gatewayId),
  pump: (gladys, model, pump) => gladys.externalIds('pump', `${model.gatewayId}-${pump.id}`),
};

function temperatureRange(model, { celsius, fahrenheit }) {
  return model.temperatureUnit === 'celsius' ? celsius : fahrenheit;
}

function sensor(name, externalId, category, type, { unit, min, max }) {
  return {
    name,
    external_id: externalId,
    category,
    type,
    ...(unit ? { unit } : {}),
    min,
    max,
    read_only: true,
    has_feedback: false,
    keep_history: true,
  };
}

function controllerDevice(gladys, model, catalog) {
  const ids = deviceIds.controller(gladys, model);
  const unit = model.temperatureUnit === 'celsius' ? UNITS.CELSIUS : UNITS.FAHRENHEIT;
  const features = [
    sensor(
      'Air temperature',
      ids.feature(FEATURES.AIR_TEMPERATURE),
      CATEGORIES.TEMPERATURE_SENSOR,
      TYPES.SENSOR.DECIMAL,
      {
        unit,
        ...temperatureRange(model, {
          celsius: { min: -40, max: 60 },
          fahrenheit: { min: -40, max: 140 },
        }),
      },
    ),
  ];
  catalog.state(ids.feature(FEATURES.AIR_TEMPERATURE), model.airTemp);
  if (model.hasColorLights) {
    // The protocol drives every color light at once: one select on the
    // controller, not one per light. Commands only, the gateway never
    // reports the running show.
    features.push({
      name: 'Light show',
      external_id: ids.feature(FEATURES.LIGHT_SHOW),
      category: CATEGORIES.TEXT,
      type: TYPES.TEXT.SELECT,
      min: 0,
      max: 0,
      read_only: false,
      has_feedback: false,
      keep_history: false,
      supported_options: LIGHT_SHOWS.map((show, index) => ({
        value: show.key,
        label: show.label.en,
        sort_order: index,
      })),
    });
    catalog.command(ids.feature(FEATURES.LIGHT_SHOW), { type: COMMANDS.LIGHT_SHOW });
  }
  return {
    name: `ScreenLogic ${model.gatewayId.toUpperCase()}`,
    external_id: ids.device,
    features,
  };
}

function bodyDevice(gladys, model, body, catalog) {
  const ids = deviceIds.body(gladys, model, body);
  const unit = model.temperatureUnit === 'celsius' ? UNITS.CELSIUS : UNITS.FAHRENHEIT;
  const mode = heatModeByValue(body.heatMode);
  catalog.state(ids.feature(FEATURES.WATER_TEMPERATURE), body.currentTemp);
  catalog.state(ids.feature(FEATURES.TARGET_TEMPERATURE), body.setPoint);
  catalog.text(ids.feature(FEATURES.HEAT_MODE), mode?.key);
  catalog.state(ids.feature(FEATURES.HEATING), body.heating ? 1 : 0);
  catalog.command(ids.feature(FEATURES.TARGET_TEMPERATURE), {
    type: COMMANDS.SETPOINT,
    body: body.key,
  });
  catalog.command(ids.feature(FEATURES.HEAT_MODE), { type: COMMANDS.HEAT_MODE, body: body.key });
  return {
    name: body.name,
    external_id: ids.device,
    features: [
      sensor(
        'Water temperature',
        ids.feature(FEATURES.WATER_TEMPERATURE),
        CATEGORIES.TEMPERATURE_SENSOR,
        TYPES.SENSOR.DECIMAL,
        {
          unit,
          ...temperatureRange(model, {
            celsius: { min: 0, max: 50 },
            fahrenheit: { min: 32, max: 122 },
          }),
        },
      ),
      {
        name: 'Heat setpoint',
        external_id: ids.feature(FEATURES.TARGET_TEMPERATURE),
        category: CATEGORIES.THERMOSTAT,
        type: TYPES.THERMOSTAT.TARGET_TEMPERATURE,
        unit,
        min: body.minSetPoint,
        max: Math.max(body.minSetPoint, body.maxSetPoint),
        step: 1,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Heat mode',
        external_id: ids.feature(FEATURES.HEAT_MODE),
        category: CATEGORIES.TEXT,
        type: TYPES.TEXT.SELECT,
        min: 0,
        max: 0,
        read_only: false,
        has_feedback: true,
        keep_history: false,
        supported_options: HEAT_MODES.map((heatMode, index) => ({
          value: heatMode.key,
          label: heatMode.label.en,
          sort_order: index,
        })),
      },
      {
        name: 'Heating',
        external_id: ids.feature(FEATURES.HEATING),
        category: CATEGORIES.WATER_HEATER,
        type: TYPES.WATER_HEATER.HEATING,
        min: 0,
        max: 1,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ],
  };
}

function circuitDevice(gladys, model, circuit, catalog) {
  const ids = deviceIds.circuit(gladys, model, circuit);
  catalog.state(ids.feature(FEATURES.POWER), circuit.on ? 1 : 0);
  catalog.command(ids.feature(FEATURES.POWER), { type: COMMANDS.CIRCUIT, circuitId: circuit.id });
  return {
    name: circuit.name,
    external_id: ids.device,
    features: [
      {
        name: 'On/Off',
        external_id: ids.feature(FEATURES.POWER),
        category: circuit.isLight ? CATEGORIES.LIGHT : CATEGORIES.SWITCH,
        type: circuit.isLight ? TYPES.LIGHT.BINARY : TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
    ],
  };
}

function chemistryDevice(gladys, model, catalog) {
  const ids = deviceIds.chemistry(gladys, model);
  const { chemistry } = model;
  catalog.state(ids.feature(FEATURES.PH), chemistry.ph);
  catalog.state(ids.feature(FEATURES.ORP), chemistry.orp);
  catalog.state(ids.feature(FEATURES.SATURATION), chemistry.saturation);
  return {
    name: 'Water chemistry',
    external_id: ids.device,
    features: [
      sensor('pH', ids.feature(FEATURES.PH), CATEGORIES.PH_SENSOR, TYPES.PH_SENSOR.DECIMAL, {
        unit: UNITS.PH,
        min: 0,
        max: 14,
      }),
      sensor('ORP', ids.feature(FEATURES.ORP), CATEGORIES.ORP_SENSOR, TYPES.ORP_SENSOR.DECIMAL, {
        unit: UNITS.MILLI_VOLT,
        min: 0,
        max: 1000,
      }),
      sensor(
        'Saturation index',
        ids.feature(FEATURES.SATURATION),
        CATEGORIES.UNKNOWN,
        TYPES.UNKNOWN.UNKNOWN,
        { min: -5, max: 5 },
      ),
    ],
  };
}

function chlorinatorDevice(gladys, model, catalog) {
  const ids = deviceIds.chlorinator(gladys, model);
  const { chlorinator } = model;
  const hasSpa = model.bodies.some((body) => body.key === 'spa');
  const output = (name, key, body, value) => {
    catalog.state(ids.feature(key), value);
    catalog.command(ids.feature(key), { type: COMMANDS.CHLORINATOR_OUTPUT, body });
    return {
      name,
      external_id: ids.feature(key),
      category: CATEGORIES.SWITCH,
      type: TYPES.SWITCH.DIMMER,
      unit: UNITS.PERCENT,
      min: 0,
      max: 100,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    };
  };
  const features = [output('Pool output', FEATURES.POOL_OUTPUT, 'pool', chlorinator.poolOutput)];
  if (hasSpa) {
    features.push(output('Spa output', FEATURES.SPA_OUTPUT, 'spa', chlorinator.spaOutput));
  }
  // No Gladys category measures salinity: a generic sensor in ppm.
  features.push(
    sensor('Salt level', ids.feature(FEATURES.SALT), CATEGORIES.UNKNOWN, TYPES.UNKNOWN.UNKNOWN, {
      unit: UNITS.PPM,
      min: 0,
      max: 10000,
    }),
  );
  catalog.state(ids.feature(FEATURES.SALT), chlorinator.saltPPM);
  return { name: 'Salt chlorinator', external_id: ids.device, features };
}

function pumpDevice(gladys, model, pump, catalog) {
  const ids = deviceIds.pump(gladys, model, pump);
  catalog.state(ids.feature(FEATURES.POWER), pump.watts);
  catalog.state(ids.feature(FEATURES.SPEED), pump.rpm);
  return {
    name: `Pump ${pump.id}`,
    external_id: ids.device,
    features: [
      sensor(
        'Power',
        ids.feature(FEATURES.POWER),
        CATEGORIES.ENERGY_SENSOR,
        TYPES.ENERGY_SENSOR.POWER,
        {
          unit: UNITS.WATT,
          min: 0,
          max: 5000,
        },
      ),
      // Revolutions per minute: no Gladys unit for it, the name says it.
      sensor(
        'Speed (RPM)',
        ids.feature(FEATURES.SPEED),
        CATEGORIES.SPEED_SENSOR,
        TYPES.SPEED_SENSOR.INTEGER,
        {
          min: 0,
          max: 3450,
        },
      ),
    ],
  };
}

/**
 * @returns {{ devices: object[], states: object[], commands: Map<string, object> }}
 *   `states` in the publishStates format, values the gateway did not report
 *   left out; `commands` maps a controllable feature external_id to the
 *   command descriptor src/gateway.js executes.
 */
export function buildCatalog(gladys, model) {
  const states = [];
  const commands = new Map();
  const catalog = {
    state(id, value) {
      if (Number.isFinite(value)) {
        states.push({ device_feature_external_id: id, state: value });
      }
    },
    text(id, value) {
      if (typeof value === 'string' && value.length > 0) {
        states.push({ device_feature_external_id: id, text: value });
      }
    },
    command(id, descriptor) {
      commands.set(id, descriptor);
    },
  };
  const devices = [
    controllerDevice(gladys, model, catalog),
    ...model.bodies.map((body) => bodyDevice(gladys, model, body, catalog)),
    ...model.circuits.map((circuit) => circuitDevice(gladys, model, circuit, catalog)),
  ];
  if (model.chemistry) {
    devices.push(chemistryDevice(gladys, model, catalog));
  }
  if (model.chlorinator) {
    devices.push(chlorinatorDevice(gladys, model, catalog));
  }
  devices.push(...model.pumps.map((pump) => pumpDevice(gladys, model, pump, catalog)));
  return { devices, states, commands };
}

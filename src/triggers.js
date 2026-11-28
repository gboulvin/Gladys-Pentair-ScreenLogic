// -----------------------------------------------------------------------------
// Scene triggers (manifest `scene_triggers`, Gladys 5.1+).
//
// A trigger says "this happened": it is computed by comparing two successive
// pool models, so it fires once per transition, whether the change came from
// Gladys, the Pentair app, a keypad or a controller schedule. The values
// themselves stay device features (published states): Gladys can already
// compare a temperature with a threshold, these events cover what a state
// alone does not say well.
//
// `data` is flat and only carries the keys the manifest declares in `fields`
// (filters) and `variables` (exposed to the scene): test/scenes.test.js checks
// it against the manifest.
// -----------------------------------------------------------------------------

import { deviceIds } from './devices.js';

export const TRIGGERS = {
  CIRCUIT_CHANGED: 'circuit_changed',
  HEATER_CHANGED: 'heater_changed',
  FREEZE_PROTECTION_CHANGED: 'freeze_protection_changed',
};

export const SCENE_TRIGGER_KEYS = Object.values(TRIGGERS);

const onOff = (value) => (value ? 'on' : 'off');

/**
 * Events between two models of the same gateway. No event without a previous
 * model: the first read after a (re)connection is a snapshot, not a change.
 * @returns {Array<{ key: string, data: object }>}
 */
export function computeSceneEvents(gladys, previous, current) {
  if (!previous || !current || previous.gatewayId !== current.gatewayId) {
    return [];
  }
  const events = [];

  const before = new Map(previous.circuits.map((circuit) => [circuit.id, circuit]));
  for (const circuit of current.circuits) {
    const old = before.get(circuit.id);
    if (old && old.on !== circuit.on) {
      events.push({
        key: TRIGGERS.CIRCUIT_CHANGED,
        data: {
          device: deviceIds.circuit(gladys, current, circuit).device,
          state: onOff(circuit.on),
          circuit_name: circuit.name,
        },
      });
    }
  }

  for (const body of current.bodies) {
    const old = previous.bodies.find((candidate) => candidate.key === body.key);
    if (old && old.heating !== body.heating) {
      events.push({
        key: TRIGGERS.HEATER_CHANGED,
        data: {
          body: body.key,
          heating: onOff(body.heating),
          water_temperature: body.currentTemp,
        },
      });
    }
  }

  if (previous.freezeMode !== current.freezeMode) {
    events.push({
      key: TRIGGERS.FREEZE_PROTECTION_CHANGED,
      data: { state: onOff(current.freezeMode), air_temperature: current.airTemp },
    });
  }

  return events;
}

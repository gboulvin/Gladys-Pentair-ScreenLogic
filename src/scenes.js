// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`, Gladys 5.1+).
//
// Operations a scene author places in a scene, with parameters and a result.
// Each handler is keyed by the manifest `key`; index.js registers it with
// `gladys.onSceneAction(key, ...)`.
//
//   - fields arrive RESOLVED (variables substituted, defaults applied);
//   - the handler resolves the declared `outputs` (scalars), readable by the
//     following actions as variables;
//   - throwing fails this action only: the scene logs it and goes on.
//
// Turning a circuit on or off needs no scene action: every circuit is a
// Gladys device, which the core's own "control a device" action drives.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

function bodyTemperature(model, key) {
  return model.bodies.find((body) => body.key === key)?.currentTemp;
}

// Outputs are scalars: a value the gateway did not report is left out (the
// variable reads empty) rather than sent as 0.
function definedOnly(outputs) {
  return Object.fromEntries(
    Object.entries(outputs).filter(([, value]) => value !== null && value !== undefined),
  );
}

export const SCENE_ACTIONS = {
  async set_light_show(gateway, { fields }) {
    logger.info(`Scene action set_light_show <- ${fields.show}`);
    await gateway.setLightShow(fields.show);
    return { show: fields.show };
  },

  async set_water_setpoint(gateway, { fields }) {
    logger.info(`Scene action set_water_setpoint <- ${fields.body} ${fields.temperature}`);
    const setpoint = await gateway.setSetPoint(fields.body ?? 'pool', Number(fields.temperature));
    return { setpoint };
  },

  async set_heat_mode(gateway, { fields }) {
    logger.info(`Scene action set_heat_mode <- ${fields.body} ${fields.mode}`);
    await gateway.setHeatMode(fields.body ?? 'pool', fields.mode);
    return { mode: fields.mode };
  },

  async set_chlorinator_output(gateway, { fields }) {
    logger.info('Scene action set_chlorinator_output');
    const outputs = await gateway.setChlorinatorOutput({
      pool: fields.pool_output === undefined ? undefined : Number(fields.pool_output),
      spa: fields.spa_output === undefined ? undefined : Number(fields.spa_output),
    });
    return { pool_output: outputs.pool, spa_output: outputs.spa };
  },

  // A fresh read, so a notification can quote the current values:
  // "Pool at {{...pool_temperature}}°, pH {{...ph}}".
  async read_pool_status(gateway) {
    logger.info('Scene action read_pool_status');
    gateway.requireSession();
    await gateway.readStatus();
    const { model } = gateway;
    return definedOnly({
      pool_temperature: bodyTemperature(model, 'pool'),
      spa_temperature: bodyTemperature(model, 'spa'),
      air_temperature: model.airTemp,
      ph: model.chemistry?.ph,
      orp: model.chemistry?.orp,
      salt_ppm: model.chlorinator?.saltPPM,
      heating: model.bodies.some((body) => body.heating),
      freeze_protection: model.freezeMode,
    });
  },
};

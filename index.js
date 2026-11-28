// -----------------------------------------------------------------------------
// Entry point of the Pentair ScreenLogic integration for Gladys Assistant.
//
// This file only wires the SDK to the integration modules:
//   1. instantiate the SDK (connection to Gladys, auth, reconnection);
//   2. register every handler BEFORE connect();
//   3. connect, then (re)start the ScreenLogic gateway with the user config.
//
// The Gladys supervisor injects GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN
// and GLADYS_INTEGRATION_SELECTOR: `new GladysIntegration()` reads them.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { ACTIONS } from './src/actions.js';
import { normalizeConfig } from './src/config.js';
import { PoolGateway } from './src/gateway.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, createWidgetRefresher } from './src/widgets.js';

const gladys = new GladysIntegration();
const refreshWidgetsIfChanged = createWidgetRefresher(gladys);
const gateway = new PoolGateway(gladys, {
  onChange: () => refreshWidgetsIfChanged(gateway),
});

// node-screenlogic rejects some internal requests after their timeout with
// nobody listening (src/screenlogic/client.js avoids the known ones). Log
// such a stray rejection instead of letting Node stop the integration.
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled rejection', reason);
});

// --- Discovery: the user opens the Discovery tab -----------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing the ScreenLogic devices');
  if (!(await gateway.ensureConnected())) {
    throw new Error(gateway.lastError?.message ?? 'ScreenLogic gateway unreachable');
  }
  await gateway.publishDevices();
  await gateway.publishTransports();
});

// --- Commands: the user acts on a feature (circuit, setpoint, heat mode...) --
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await gateway.setValue(feature.external_id, value);
});

// --- Configuration screen buttons (manifest `actions`) -----------------------
for (const [key, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(key, (fields) => handler(gladys, { fields, gateway }));
}

// --- Scene actions (manifest `scene_actions`) --------------------------------
// Scene TRIGGERS need no handler: the gateway fires them with
// publishSceneEvent when it sees a transition (src/triggers.js).
for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(key, (fields) => handler(gateway, { fields }));
}

// --- Dashboard widgets (manifest `widgets`) ----------------------------------
for (const [key, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(key, (request) => widget.get(gladys, { ...request, gateway }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(key, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, gateway }),
    );
  }
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> reconnecting with the new configuration');
  await gateway.start(normalizeConfig(newConfig));
});

// --- Connection lifecycle with Gladys -----------------------------------------
gladys.on('connected', async () => {
  try {
    await gateway.start(normalizeConfig(await gladys.getConfig()));
    // The nudges sent while the socket to Gladys was down were dropped.
    refreshWidgetsIfChanged(gateway, { force: true });
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Die Initialisierung ist fehlgeschlagen, prüfen Sie die Protokolle der Integration.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

// --- Graceful shutdown ---------------------------------------------------------
gladys.handleShutdown(async (signal) => {
  logger.info(`Received ${signal} -> closing the ScreenLogic connection`);
  await gateway.stop();
});

// --- Startup -------------------------------------------------------------------
logger.info('Starting the Pentair ScreenLogic integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});

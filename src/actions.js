// -----------------------------------------------------------------------------
// Manifest `actions`: the buttons of the Configuration screen. Each handler
// resolves the multi-language message shown under its button.
// -----------------------------------------------------------------------------

import { createLogger, DEVICE_TRANSPORTS } from '@gladysassistant/integration-sdk';
import { MESSAGES, localized } from './messages.js';
import { discoverGateways } from './screenlogic/discovery.js';

const logger = createLogger({ name: 'actions' });

const TRANSPORT_NAMES = {
  [DEVICE_TRANSPORTS.LOCAL]: {
    en: 'local network',
    fr: 'réseau local',
    de: 'lokales Netzwerk',
    es: 'red local',
  },
  [DEVICE_TRANSPORTS.CLOUD]: {
    en: 'Pentair remote service',
    fr: 'service distant Pentair',
    de: 'Pentair-Ferndienst',
    es: 'servicio remoto de Pentair',
  },
};

const TEMPLATES = {
  connected: {
    en: (v) =>
      `Connected to ${v.name} through the ${v.transport}: ${v.circuits} circuit(s), ${v.bodies}.${v.version}`,
    fr: (v) =>
      `Connecté à ${v.name} via le ${v.transport} : ${v.circuits} circuit(s), ${v.bodies}.${v.version}`,
    de: (v) =>
      `Verbunden mit ${v.name} über ${v.transport}: ${v.circuits} Kreis(e), ${v.bodies}.${v.version}`,
    es: (v) =>
      `Conectado a ${v.name} a través de ${v.transport}: ${v.circuits} circuito(s), ${v.bodies}.${v.version}`,
  },
  bodies: {
    en: (spa) => (spa ? 'pool and spa' : 'pool'),
    fr: (spa) => (spa ? 'piscine et spa' : 'piscine'),
    de: (spa) => (spa ? 'Pool und Whirlpool' : 'Pool'),
    es: (spa) => (spa ? 'piscina y spa' : 'piscina'),
  },
  firmware: {
    en: (v) => ` Firmware: ${v}.`,
    fr: (v) => ` Micrologiciel : ${v}.`,
    de: (v) => ` Firmware: ${v}.`,
    es: (v) => ` Firmware: ${v}.`,
  },
  found: {
    en: (list) => `Gateway(s) found: ${list}. Enter the address in "Gateway address" to pin it.`,
    fr: (list) =>
      `Passerelle(s) trouvée(s) : ${list}. Saisissez l'adresse dans « Adresse de la passerelle » pour la fixer.`,
    de: (list) =>
      `Gefundene(s) Gateway(s): ${list}. Tragen Sie die Adresse unter „Gateway-Adresse“ ein, um sie festzulegen.`,
    es: (list) =>
      `Pasarela(s) encontrada(s): ${list}. Introduzca la dirección en «Dirección de la pasarela» para fijarla.`,
  },
  scanFailed: {
    en: 'The local network scan is not available on this Gladys: enter the gateway address.',
    fr: "La recherche sur le réseau local n'est pas disponible sur ce Gladys : saisissez l'adresse de la passerelle.",
    de: 'Die Suche im lokalen Netzwerk ist auf diesem Gladys nicht verfügbar: Geben Sie die Gateway-Adresse ein.',
    es: 'La búsqueda en la red local no está disponible en este Gladys: introduzca la dirección de la pasarela.',
  },
};

export const ACTIONS = {
  async test_connection(gladys, { gateway }) {
    logger.info('Action test_connection');
    if (!(await gateway.ensureConnected())) {
      return gateway.lastError?.localized ?? MESSAGES.unreachable;
    }
    const { model, transport } = gateway;
    const spa = model.bodies.some((body) => body.key === 'spa');
    return localized((lang) =>
      TEMPLATES.connected[lang]({
        name: `Pentair: ${model.gatewayId.toUpperCase()}`,
        transport: TRANSPORT_NAMES[transport.transport][lang],
        circuits: model.circuits.length,
        bodies: TEMPLATES.bodies[lang](spa),
        version: model.version ? TEMPLATES.firmware[lang](model.version) : '',
      }),
    );
  },

  async discover_gateways(gladys) {
    logger.info('Action discover_gateways');
    let gateways;
    try {
      gateways = await discoverGateways(gladys, { timeoutSeconds: 5 });
    } catch (err) {
      logger.warn(`Discovery failed: ${err.message}`);
      return localized((lang) => TEMPLATES.scanFailed[lang]);
    }
    if (gateways.length === 0) {
      return MESSAGES.noGatewayFound;
    }
    const list = gateways
      .map((gateway) => `${gateway.name || 'ScreenLogic'} (${gateway.host}:${gateway.port})`)
      .join(', ');
    return localized((lang) => TEMPLATES.found[lang](list));
  },
};

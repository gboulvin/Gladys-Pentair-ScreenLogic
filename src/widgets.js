// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`, Gladys 5.1+).
//
//   - pool_overview   water and air temperatures (live tiles), heating,
//                     freeze protection, running circuits, connection, and
//                     buttons for the color lights;
//   - pool_chemistry  pH and ORP gauges, salt, saturation index (live), tank
//                     levels, water balance, chlorinator outputs.
//
// The content is declarative (the core renders it with its own theme): live
// tiles bind to device features and follow the published states by
// themselves; the computed rows are cached by the core until their TTL or a
// nudge, sent by `refreshWidgetsIfChanged` when what they show changes.
// -----------------------------------------------------------------------------

import { createLogger, DEVICE_TRANSPORTS, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { deviceIds, FEATURES } from './devices.js';
import { MESSAGES, localized } from './messages.js';
import { HEAT_STATUS, heatModeByValue, lightShowByKey } from './screenlogic/constants.js';

const logger = createLogger({ name: 'widgets' });

export const POOL_OVERVIEW_WIDGET = 'pool_overview';
export const POOL_CHEMISTRY_WIDGET = 'pool_chemistry';

// One key per button: the core keys the buttons of a content by their action.
const WIDGET_ACTIONS = { LIGHTS_ON: 'lights_on', LIGHTS_OFF: 'lights_off', REFRESH: 'refresh' };
const LIGHT_BUTTON_SHOWS = { [WIDGET_ACTIONS.LIGHTS_ON]: 'on', [WIDGET_ACTIONS.LIGHTS_OFF]: 'off' };

const TEXT = {
  notConnected: MESSAGES.notConnected,
  air: { en: 'Air', fr: 'Air', de: 'Luft', es: 'Aire' },
  pool: { en: 'Pool', fr: 'Piscine', de: 'Pool', es: 'Piscina' },
  spa: { en: 'Spa', fr: 'Spa', de: 'Whirlpool', es: 'Spa' },
  setpoint: { en: 'Setpoint', fr: 'Consigne', de: 'Sollwert', es: 'Consigna' },
  freeze: {
    en: 'Freeze protection',
    fr: 'Protection antigel',
    de: 'Frostschutz',
    es: 'Protección antihielo',
  },
  active: { en: 'Active', fr: 'Active', de: 'Aktiv', es: 'Activa' },
  inactive: { en: 'Inactive', fr: 'Inactive', de: 'Inaktiv', es: 'Inactiva' },
  circuitsOn: {
    en: 'Circuits on',
    fr: 'Circuits allumés',
    de: 'Eingeschaltete Kreise',
    es: 'Circuitos encendidos',
  },
  connection: { en: 'Connection', fr: 'Connexion', de: 'Verbindung', es: 'Conexión' },
  lightsOn: { en: 'Lights on', fr: 'Allumer', de: 'Licht an', es: 'Encender' },
  lightsOff: { en: 'Lights off', fr: 'Éteindre', de: 'Licht aus', es: 'Apagar' },
  refresh: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
  refreshed: {
    en: 'Pool status refreshed.',
    fr: 'État de la piscine actualisé.',
    de: 'Poolstatus aktualisiert.',
    es: 'Estado de la piscina actualizado.',
  },
  noChemistry: {
    en: 'No IntelliChem controller nor salt chlorinator on this system.',
    fr: 'Ni régulateur IntelliChem ni électrolyseur au sel sur ce système.',
    de: 'Weder IntelliChem-Regler noch Salzelektrolyseur in diesem System.',
    es: 'Ni controlador IntelliChem ni clorador salino en este sistema.',
  },
  salt: { en: 'Salt', fr: 'Sel', de: 'Salz', es: 'Sal' },
  saturation: { en: 'Saturation', fr: 'Saturation', de: 'Sättigung', es: 'Saturación' },
  phTank: { en: 'pH tank', fr: 'Bidon pH', de: 'pH-Behälter', es: 'Depósito pH' },
  orpTank: { en: 'ORP tank', fr: 'Bidon ORP', de: 'ORP-Behälter', es: 'Depósito ORP' },
  balance: {
    en: 'Water balance',
    fr: "Équilibre de l'eau",
    de: 'Wasserbalance',
    es: 'Equilibrio del agua',
  },
  balanced: { en: 'Balanced', fr: 'Équilibrée', de: 'Ausgeglichen', es: 'Equilibrada' },
  corrosive: { en: 'Corrosive', fr: 'Corrosive', de: 'Korrosiv', es: 'Corrosiva' },
  scaling: { en: 'Scaling', fr: 'Entartrante', de: 'Kalkbildend', es: 'Incrustante' },
  chlorinator: {
    en: 'Chlorinator output',
    fr: "Production de l'électrolyseur",
    de: 'Elektrolyseleistung',
    es: 'Producción del clorador',
  },
  superChlorination: {
    en: 'Super chlorination',
    fr: 'Super chloration',
    de: 'Superchlorung',
    es: 'Supercloración',
  },
};

const TRANSPORT_STATUS = {
  [DEVICE_TRANSPORTS.LOCAL]: {
    value: { en: 'Local', fr: 'Locale', de: 'Lokal', es: 'Local' },
    color: WIDGET_COLORS.SUCCESS,
  },
  [DEVICE_TRANSPORTS.CLOUD]: {
    value: {
      en: 'Pentair remote',
      fr: 'Distante Pentair',
      de: 'Pentair-Fern',
      es: 'Remota Pentair',
    },
    color: WIDGET_COLORS.INFO,
  },
  [DEVICE_TRANSPORTS.UNREACHABLE]: {
    value: { en: 'Unreachable', fr: 'Injoignable', de: 'Nicht erreichbar', es: 'Inaccesible' },
    color: WIDGET_COLORS.DANGER,
  },
};

function connectionItem(gateway) {
  const { transport, degraded } = gateway.transport;
  const status = TRANSPORT_STATUS[transport] ?? TRANSPORT_STATUS[DEVICE_TRANSPORTS.UNREACHABLE];
  return {
    label: TEXT.connection,
    icon: 'wifi',
    value: status.value,
    color: degraded ? WIDGET_COLORS.WARNING : status.color,
  };
}

function disconnectedContent(gateway) {
  return {
    ttl_seconds: 60,
    components: [
      { type: 'text', variant: 'body', text: TEXT.notConnected },
      { type: 'status', items: [connectionItem(gateway)] },
    ],
  };
}

function heatingItem(body) {
  const mode = heatModeByValue(body.heatMode);
  const status = HEAT_STATUS[body.heatStatus] ?? HEAT_STATUS[0];
  const modeLabel = mode?.label ?? HEAT_STATUS[0].label;
  return {
    label: TEXT[body.key],
    icon: 'thermometer',
    // "Heater · Solar": the mode chosen, then what runs right now.
    value: localized((lang) =>
      body.heating ? `${modeLabel[lang]} · ${status.label[lang]}` : modeLabel[lang],
    ),
    color: body.heating ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
  };
}

function overviewContent(gladys, gateway) {
  const { model } = gateway;
  const controller = deviceIds.controller(gladys, model);
  const tiles = model.bodies.map((body) => ({
    type: 'value',
    label: TEXT[body.key],
    icon: 'droplet',
    device_feature: deviceIds.body(gladys, model, body).feature(FEATURES.WATER_TEMPERATURE),
  }));
  tiles.push({
    type: 'value',
    label: TEXT.air,
    icon: 'sun',
    device_feature: controller.feature(FEATURES.AIR_TEMPERATURE),
  });
  const pool = model.bodies[0];
  tiles.push({
    type: 'value',
    label: localized((lang) => `${TEXT.setpoint[lang]} ${TEXT.pool[lang].toLowerCase()}`),
    icon: 'target',
    device_feature: deviceIds.body(gladys, model, pool).feature(FEATURES.TARGET_TEMPERATURE),
  });

  const running = model.circuits.filter((circuit) => circuit.on);
  const items = [
    ...model.bodies.map(heatingItem),
    {
      label: TEXT.freeze,
      icon: 'cloud-snow',
      value: model.freezeMode ? TEXT.active : TEXT.inactive,
      color: model.freezeMode ? WIDGET_COLORS.INFO : WIDGET_COLORS.NEUTRAL,
    },
    {
      label: TEXT.circuitsOn,
      icon: 'power',
      value: running.length,
      color: running.length > 0 ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
    },
    connectionItem(gateway),
  ];

  const buttons = [];
  if (model.hasColorLights) {
    buttons.push(
      {
        type: 'button',
        label: TEXT.lightsOn,
        icon: 'sun',
        style: 'primary',
        action: { key: WIDGET_ACTIONS.LIGHTS_ON },
      },
      {
        type: 'button',
        label: TEXT.lightsOff,
        icon: 'moon',
        style: 'secondary',
        action: { key: WIDGET_ACTIONS.LIGHTS_OFF },
      },
    );
  }
  buttons.push({
    type: 'button',
    label: TEXT.refresh,
    icon: 'refresh-cw',
    style: 'secondary',
    action: { key: WIDGET_ACTIONS.REFRESH },
  });

  return {
    // The computed rows are nudged on change: the TTL is a safety net.
    ttl_seconds: 300,
    components: [...tiles.slice(0, 6), { type: 'status', items }, ...buttons],
  };
}

function phColor(ph) {
  if (!Number.isFinite(ph)) {
    return WIDGET_COLORS.NEUTRAL;
  }
  return ph >= 7.2 && ph <= 7.8 ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.WARNING;
}

function orpColor(orp) {
  if (!Number.isFinite(orp)) {
    return WIDGET_COLORS.NEUTRAL;
  }
  return orp >= 650 && orp <= 800 ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.WARNING;
}

function tankItem(label, level) {
  // IntelliChem reports its tanks from 0 (empty) to 6 (full).
  const low = Number.isFinite(level) && level <= 1;
  return {
    label,
    icon: 'database',
    value: Number.isFinite(level) ? `${level}/6` : '—',
    color: low ? WIDGET_COLORS.DANGER : WIDGET_COLORS.NEUTRAL,
  };
}

function chemistryContent(gladys, gateway) {
  const { model } = gateway;
  const { chemistry, chlorinator } = model;
  if (!chemistry && !chlorinator) {
    return {
      ttl_seconds: 3600,
      components: [{ type: 'text', variant: 'body', text: TEXT.noChemistry }],
    };
  }
  const tiles = [];
  const items = [];
  if (chemistry) {
    const ids = deviceIds.chemistry(gladys, model);
    tiles.push(
      {
        type: 'gauge',
        label: 'pH',
        min: 6.8,
        max: 8.2,
        color: phColor(chemistry.ph),
        device_feature: ids.feature(FEATURES.PH),
      },
      {
        type: 'gauge',
        label: 'ORP',
        min: 400,
        max: 900,
        color: orpColor(chemistry.orp),
        device_feature: ids.feature(FEATURES.ORP),
      },
      {
        type: 'value',
        label: TEXT.saturation,
        icon: 'activity',
        device_feature: ids.feature(FEATURES.SATURATION),
      },
    );
    let balance = { value: TEXT.balanced, color: WIDGET_COLORS.SUCCESS };
    if (chemistry.corrosive) {
      balance = { value: TEXT.corrosive, color: WIDGET_COLORS.WARNING };
    } else if (chemistry.scaling) {
      balance = { value: TEXT.scaling, color: WIDGET_COLORS.WARNING };
    }
    items.push(
      { label: TEXT.balance, icon: 'sliders', ...balance },
      tankItem(TEXT.phTank, chemistry.phTankLevel),
      tankItem(TEXT.orpTank, chemistry.orpTankLevel),
    );
  }
  if (chlorinator) {
    const ids = deviceIds.chlorinator(gladys, model);
    tiles.push({
      type: 'value',
      label: TEXT.salt,
      icon: 'layers',
      device_feature: ids.feature(FEATURES.SALT),
    });
    const hasSpa = model.bodies.some((body) => body.key === 'spa');
    items.push({
      label: TEXT.chlorinator,
      icon: 'zap',
      value: hasSpa
        ? `${chlorinator.poolOutput} % / ${chlorinator.spaOutput} %`
        : `${chlorinator.poolOutput} %`,
      color: WIDGET_COLORS.NEUTRAL,
    });
    if (chlorinator.superChlorinating) {
      items.push({
        label: TEXT.superChlorination,
        icon: 'alert-triangle',
        value: TEXT.active,
        color: WIDGET_COLORS.WARNING,
      });
    }
  }
  return { ttl_seconds: 300, components: [...tiles, { type: 'status', items }] };
}

export const WIDGETS = {
  [POOL_OVERVIEW_WIDGET]: {
    async get(gladys, { gateway }) {
      logger.debug(`onWidgetGet <- ${POOL_OVERVIEW_WIDGET}`);
      return gateway.connected ? overviewContent(gladys, gateway) : disconnectedContent(gateway);
    },

    async action(gladys, { actionKey, gateway }) {
      logger.info(`onWidgetAction <- ${POOL_OVERVIEW_WIDGET}.${actionKey}`);
      if (actionKey in LIGHT_BUTTON_SHOWS) {
        const show = lightShowByKey(LIGHT_BUTTON_SHOWS[actionKey]);
        await gateway.setLightShow(show.key);
        return show.label;
      }
      if (actionKey === WIDGET_ACTIONS.REFRESH) {
        gateway.requireSession();
        await gateway.readStatus();
        return TEXT.refreshed;
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },

  [POOL_CHEMISTRY_WIDGET]: {
    async get(gladys, { gateway }) {
      logger.debug(`onWidgetGet <- ${POOL_CHEMISTRY_WIDGET}`);
      return gateway.connected ? chemistryContent(gladys, gateway) : disconnectedContent(gateway);
    },
  },
};

/** Ask the core to re-pull every widget now (rate-limited core-side). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}

// What the computed (non-live) parts of the widgets show: a nudge is only
// worth sending when it changes.
function computedSignature(gateway) {
  const { model } = gateway;
  if (!gateway.connected || !model) {
    return JSON.stringify({ transport: gateway.transport });
  }
  return JSON.stringify({
    transport: gateway.transport,
    bodies: model.bodies.map((b) => [b.key, b.heatMode, b.heatStatus]),
    freeze: model.freezeMode,
    running: model.circuits.filter((c) => c.on).length,
    lights: model.hasColorLights,
    chemistry: model.chemistry && [
      model.chemistry.corrosive,
      model.chemistry.scaling,
      model.chemistry.phTankLevel,
      model.chemistry.orpTankLevel,
      phColor(model.chemistry.ph),
      orpColor(model.chemistry.orp),
    ],
    chlorinator: model.chlorinator && [
      model.chlorinator.poolOutput,
      model.chlorinator.spaOutput,
      model.chlorinator.superChlorinating,
    ],
  });
}

/** Returns a function that nudges the widgets when their computed parts changed. */
export function createWidgetRefresher(gladys) {
  let last = null;
  return function refreshWidgetsIfChanged(gateway, { force = false } = {}) {
    const signature = computedSignature(gateway);
    if (force || signature !== last) {
      last = signature;
      refreshWidgets(gladys);
    }
  };
}

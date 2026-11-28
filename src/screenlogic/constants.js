// -----------------------------------------------------------------------------
// ScreenLogic protocol vocabulary: the numeric codes the gateway speaks, with
// the stable keys the integration publishes (device external ids, select
// values, scene fields). Keys are forever: never rename one.
// -----------------------------------------------------------------------------

/** Bodies of water, by the index the protocol uses (pool = 0, spa = 1). */
export const BODIES = [
  { index: 0, key: 'pool', name: 'Pool' },
  { index: 1, key: 'spa', name: 'Spa' },
];

export function bodyByKey(key) {
  return BODIES.find((body) => body.key === key);
}

/** Heat modes, as `setHeatModeAsync` expects them. */
export const HEAT_MODES = [
  { value: 0, key: 'off', label: { en: 'Off', fr: 'Arrêt', de: 'Aus', es: 'Apagado' } },
  { value: 1, key: 'solar', label: { en: 'Solar', fr: 'Solaire', de: 'Solar', es: 'Solar' } },
  {
    value: 2,
    key: 'solar_preferred',
    label: {
      en: 'Solar preferred',
      fr: 'Solaire de préférence',
      de: 'Solar bevorzugt',
      es: 'Solar preferente',
    },
  },
  {
    value: 3,
    key: 'heater',
    label: { en: 'Heater', fr: 'Chauffage', de: 'Heizung', es: 'Calentador' },
  },
];

export function heatModeByKey(key) {
  return HEAT_MODES.find((mode) => mode.key === key);
}

export function heatModeByValue(value) {
  return HEAT_MODES.find((mode) => mode.value === value);
}

/** What the heating equipment is doing right now (equipment state `heatStatus`). */
export const HEAT_STATUS = {
  0: { key: 'off', label: { en: 'Off', fr: 'Arrêt', de: 'Aus', es: 'Apagado' } },
  1: { key: 'solar', label: { en: 'Solar', fr: 'Solaire', de: 'Solar', es: 'Solar' } },
  2: { key: 'heater', label: { en: 'Heater', fr: 'Chauffage', de: 'Heizung', es: 'Calentador' } },
  3: {
    key: 'both',
    label: {
      en: 'Solar + heater',
      fr: 'Solaire + chauffage',
      de: 'Solar + Heizung',
      es: 'Solar + calentador',
    },
  },
};

// Circuit functions (controller configuration `function`).
export const CIRCUIT_FUNCTIONS = {
  GENERIC: 0,
  SPA: 1,
  POOL: 2,
  LIGHT: 7,
  DIMMER: 8,
  SAM_LIGHT: 9,
  SAL_LIGHT: 10,
  PHOTONGEN: 11,
  COLOR_WHEEL: 12,
  INTELLIBRITE: 16,
  MAGICSTREAM: 17,
};

const LIGHT_FUNCTIONS = new Set([
  CIRCUIT_FUNCTIONS.LIGHT,
  CIRCUIT_FUNCTIONS.DIMMER,
  CIRCUIT_FUNCTIONS.SAM_LIGHT,
  CIRCUIT_FUNCTIONS.SAL_LIGHT,
  CIRCUIT_FUNCTIONS.PHOTONGEN,
  CIRCUIT_FUNCTIONS.COLOR_WHEEL,
  CIRCUIT_FUNCTIONS.INTELLIBRITE,
  CIRCUIT_FUNCTIONS.MAGICSTREAM,
]);

// Color lights driven by the global light commands (shows, fixed colors).
const COLOR_LIGHT_FUNCTIONS = new Set([
  CIRCUIT_FUNCTIONS.SAM_LIGHT,
  CIRCUIT_FUNCTIONS.SAL_LIGHT,
  CIRCUIT_FUNCTIONS.PHOTONGEN,
  CIRCUIT_FUNCTIONS.COLOR_WHEEL,
  CIRCUIT_FUNCTIONS.INTELLIBRITE,
  CIRCUIT_FUNCTIONS.MAGICSTREAM,
]);

export function isLightFunction(fn) {
  return LIGHT_FUNCTIONS.has(fn);
}

export function isColorLightFunction(fn) {
  return COLOR_LIGHT_FUNCTIONS.has(fn);
}

// Circuit interfaces (where the ScreenLogic app shows a circuit). "Don't
// show" and "invalid" circuits are unused outputs of the load center.
export const HIDDEN_CIRCUIT_INTERFACES = new Set([5, 6]);

/**
 * Light commands (IntelliBrite, SAm, SAL, MagicStream...). They address every
 * color light of the controller at once: the protocol has no per-light show.
 */
export const LIGHT_SHOWS = [
  {
    command: 1,
    key: 'on',
    label: { en: 'All on', fr: 'Tout allumer', de: 'Alle an', es: 'Todo encendido' },
  },
  {
    command: 0,
    key: 'off',
    label: { en: 'All off', fr: 'Tout éteindre', de: 'Alle aus', es: 'Todo apagado' },
  },
  {
    command: 3,
    key: 'sync',
    label: {
      en: 'Color sync',
      fr: 'Synchronisation',
      de: 'Farbsynchronisation',
      es: 'Sincronizar color',
    },
  },
  {
    command: 4,
    key: 'swim',
    label: { en: 'Color swim', fr: 'Défilement', de: 'Farbwechsel', es: 'Barrido de color' },
  },
  {
    command: 2,
    key: 'set',
    label: { en: 'Color set', fr: 'Couleurs fixes', de: 'Farbset', es: 'Conjunto de color' },
  },
  { command: 5, key: 'party', label: { en: 'Party', fr: 'Fête', de: 'Party', es: 'Fiesta' } },
  {
    command: 6,
    key: 'romance',
    label: { en: 'Romance', fr: 'Romance', de: 'Romantik', es: 'Romance' },
  },
  {
    command: 7,
    key: 'caribbean',
    label: { en: 'Caribbean', fr: 'Caraïbes', de: 'Karibik', es: 'Caribe' },
  },
  {
    command: 8,
    key: 'american',
    label: { en: 'American', fr: 'Américain', de: 'Amerika', es: 'Americano' },
  },
  {
    command: 9,
    key: 'sunset',
    label: { en: 'Sunset', fr: 'Coucher de soleil', de: 'Sonnenuntergang', es: 'Atardecer' },
  },
  { command: 10, key: 'royal', label: { en: 'Royal', fr: 'Royal', de: 'Königlich', es: 'Real' } },
  { command: 13, key: 'blue', label: { en: 'Blue', fr: 'Bleu', de: 'Blau', es: 'Azul' } },
  { command: 14, key: 'green', label: { en: 'Green', fr: 'Vert', de: 'Grün', es: 'Verde' } },
  { command: 15, key: 'red', label: { en: 'Red', fr: 'Rouge', de: 'Rot', es: 'Rojo' } },
  { command: 16, key: 'white', label: { en: 'White', fr: 'Blanc', de: 'Weiß', es: 'Blanco' } },
  {
    command: 17,
    key: 'magenta',
    label: { en: 'Magenta', fr: 'Magenta', de: 'Magenta', es: 'Magenta' },
  },
];

export function lightShowByKey(key) {
  return LIGHT_SHOWS.find((show) => show.key === key);
}

// Gateway discovery: an 8-byte query broadcast on UDP 1444, answered in
// unicast by every ScreenLogic gateway of the LAN.
export const DISCOVERY_PORT = 1444;
export const DISCOVERY_QUERY = Buffer.from([1, 0, 0, 0, 0, 0, 0, 0]);

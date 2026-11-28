// -----------------------------------------------------------------------------
// Integration configuration.
//
// Filled in by the user from the `config_schema` of
// `gladys-assistant-integration.json`. The SDK fetches it (`gladys.getConfig()`)
// and notifies every change (`gladys.onConfigUpdated()`); this module only
// applies the defaults and normalizes the types, so the rest of the code never
// deals with `undefined` or with numbers typed as strings.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (test/manifest.test.js checks it).
export const DEFAULT_CONFIG = {
  // LAN address of the ScreenLogic gateway. Empty: the integration looks for
  // it on the local network through the Gladys core (mediated broadcast).
  host: '',
  // TCP port of the gateway on the LAN (80 on every ScreenLogic gateway).
  port: 80,
  // "Pentair: XX-XX-XX", printed on the gateway and shown in the ScreenLogic
  // app: needed to reach the gateway through the Pentair remote service.
  system_name: '',
  // Remote access password (ScreenLogic app → Settings → Remote access). A
  // `secret` field: never logged, never sent back to the frontend.
  password: '',
  // Seconds between two full reads of the pool status. Circuit changes made
  // elsewhere (keypad, app, schedules) are pushed in real time anyway.
  refresh_interval: 60,
  // Reserved key (NOT in config_schema): the manifest declares both 'local'
  // and 'cloud' in `transports`, so Gladys shows a standard "Prefer the local
  // connection" toggle and sends the user's choice here. Defaults to true.
  GLADYS_PREFER_LOCAL: true,
};

export const REFRESH_INTERVAL_BOUNDS = { min: 10, max: 3600 };

const SYSTEM_NAME_PATTERN = /^Pentair:\s*([0-9A-F]{2})-([0-9A-F]{2})-([0-9A-F]{2})$/i;

function toText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function toInteger(value, fallback, { min, max }) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(number)));
}

/**
 * Normalize the "Pentair: XX-XX-XX" system name: users type it with various
 * spacing and case, the Pentair dispatcher expects the canonical form.
 * Returns '' for an empty value, the trimmed text when it does not match.
 */
export function normalizeSystemName(raw) {
  const text = toText(raw);
  const match = text.match(SYSTEM_NAME_PATTERN);
  if (!match) {
    return text;
  }
  return `Pentair: ${match.slice(1).join('-').toUpperCase()}`;
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    host: toText(raw.host),
    port: toInteger(raw.port, DEFAULT_CONFIG.port, { min: 1, max: 65535 }),
    system_name: normalizeSystemName(raw.system_name),
    password: typeof raw.password === 'string' ? raw.password : '',
    refresh_interval: toInteger(
      raw.refresh_interval,
      DEFAULT_CONFIG.refresh_interval,
      REFRESH_INTERVAL_BOUNDS,
    ),
    // Anything but an explicit false means true.
    GLADYS_PREFER_LOCAL: raw.GLADYS_PREFER_LOCAL !== false,
  };
}

/** Whether the config allows a connection through the Pentair remote service. */
export function hasRemoteAccess(config) {
  return SYSTEM_NAME_PATTERN.test(config.system_name) && config.password.length > 0;
}

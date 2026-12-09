// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of the manifest. This module only provides the defaults and
// normalizes the object, so the rest of the code never meets `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values of the manifest.
export const DEFAULT_CONFIG = {
  host: '',
  user: '',
  password: '',
};

/**
 * Merge the user config with the defaults, trimming the text values.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const str = (value, fallback) => String(value ?? fallback).trim();
  return {
    host: str(raw.host, DEFAULT_CONFIG.host)
      .replace(/^https?:\/\//, '')
      .replace(/[:/].*$/, ''),
    user: str(raw.user, DEFAULT_CONFIG.user),
    // A password is kept as typed: no trimming.
    password: String(raw.password ?? DEFAULT_CONFIG.password),
  };
}

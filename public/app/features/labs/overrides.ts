import { store } from '@grafana/data';

/**
 * Same key and `name=true,other=false` format that @grafana/runtime reads at boot
 * (overrideFeatureTogglesFromLocalStorage), so overrides apply on the next page load.
 */
export const FEATURE_TOGGLE_OVERRIDES_KEY = 'grafana.featureToggles';

export type FeatureToggleOverrides = Record<string, boolean>;

export function readOverrides(): FeatureToggleOverrides {
  const raw = store.get(FEATURE_TOGGLE_OVERRIDES_KEY);
  const overrides: FeatureToggleOverrides = {};
  if (!raw) {
    return overrides;
  }

  for (const entry of String(raw).split(',')) {
    const [name, value] = entry.split('=');
    if (name) {
      overrides[name] = value === 'true' || value === '1';
    }
  }
  return overrides;
}

export function writeOverrides(overrides: FeatureToggleOverrides) {
  const entries = Object.entries(overrides).map(([name, value]) => `${name}=${value}`);
  if (entries.length === 0) {
    store.delete(FEATURE_TOGGLE_OVERRIDES_KEY);
    return;
  }
  store.set(FEATURE_TOGGLE_OVERRIDES_KEY, entries.join(','));
}

/**
 * Returns overrides with `name` set to `value`. When the value matches the server state
 * the override is dropped instead, so the browser goes back to following the server.
 */
export function setOverride(
  overrides: FeatureToggleOverrides,
  name: string,
  value: boolean,
  serverValue: boolean
): FeatureToggleOverrides {
  const next = { ...overrides };
  if (value === serverValue) {
    delete next[name];
  } else {
    next[name] = value;
  }
  return next;
}

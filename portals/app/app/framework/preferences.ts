import { createPreferenceAdapter, parseDisplayPreferences, type DisplayPreferences, type PreferenceEventsPort, type PreferenceStoragePort } from "@vxturestudio/app-framework/shell/preferences";
import { SUPPORTED_LOCALES } from "@vxture/shared";
import { PREFERENCE_CONSTANTS, THEME_CONSTANTS } from "@vxture/design-system/tokens";

export const DISPLAY_PREFERENCE_NAMESPACE = "yucer:customer:display:v1";
export const DISPLAY_PREFERENCE_COOKIE = "yucer_display_preferences";
export const LEGACY_DISPLAY_KEYS = {
  mode: THEME_CONSTANTS.STORAGE_KEY,
  density: PREFERENCE_CONSTANTS.DENSITY_STORAGE_KEY,
  fontSize: PREFERENCE_CONSTANTS.FONTSIZE_STORAGE_KEY,
};

/** Display preferences are never identity, permissions or business scope. */
export function displayPreferences(locale: string, raw?: string | null): DisplayPreferences {
  const defaults: DisplayPreferences = { mode: "light", density: "default", fontSize: "default", locale, contentWidth: "default" };
  if (!raw || raw.length > 4096) return defaults;
  try {
    const saved = parseDisplayPreferences(JSON.parse(decodeURIComponent(raw)), SUPPORTED_LOCALES);
    // Locale is resolved on the server; width remains the per-account binding.
    return { ...saved, locale, contentWidth: "default" };
  } catch { return defaults; }
}

/** Host persistence around the official FW adapter, with one theme authority. */
export function createDisplayPreferenceAdapter(initial: DisplayPreferences, ports: {
  storage: PreferenceStoragePort;
  events: PreferenceEventsPort;
  writeCookie: (raw: string) => void;
  onLocaleChange: (locale: string) => void;
}) {
  return createPreferenceAdapter({
    namespace: DISPLAY_PREFERENCE_NAMESPACE, locales: SUPPORTED_LOCALES, defaults: initial, events: ports.events,
    storage: {
      getItem: key => {
        const raw = ports.storage.getItem(key);
        if (!raw) return null;
        try { return JSON.stringify({ ...parseDisplayPreferences(JSON.parse(raw), SUPPORTED_LOCALES), locale: initial.locale, contentWidth: "default" }); }
        catch { return null; }
      },
      setItem: (key, raw) => {
        const preferences = parseDisplayPreferences(JSON.parse(raw), SUPPORTED_LOCALES);
        const saved = { ...preferences, contentWidth: "default" };
        // A disabled/quota-full store must not prevent cookies or locale changes.
        for (const [name, value] of [[key, JSON.stringify(saved)], ...Object.entries(LEGACY_DISPLAY_KEYS).map(([field, name]) => [name, preferences[field as keyof typeof LEGACY_DISPLAY_KEYS]])]) {
          try { ports.storage.setItem(name, value); } catch { /* Optional display persistence. */ }
        }
        ports.writeCookie(encodeURIComponent(JSON.stringify(saved)));
        if (preferences.locale !== initial.locale) ports.onLocaleChange(preferences.locale);
      },
    },
  });
}

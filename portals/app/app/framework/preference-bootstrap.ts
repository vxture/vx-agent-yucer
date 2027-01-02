import { createPreferenceBootstrap } from "@vxturestudio/app-framework/shell/preferences/bootstrap";
import type { DisplayPreferences } from "@vxturestudio/app-framework/shell/preferences";
import { SUPPORTED_LOCALES } from "@vxture/shared";
import { DISPLAY_PREFERENCE_NAMESPACE, LEGACY_DISPLAY_KEYS } from "./preferences";

/** Migrate existing DS settings before FW's official pre-paint bootstrap. */
export function displayPreferenceBootstrap(initial: DisplayPreferences): string {
  const encode = (value: unknown) => JSON.stringify(value).replaceAll("<", "\\u003c");
  const migration = `(function(){try{var k=${encode(DISPLAY_PREFERENCE_NAMESPACE)};if(localStorage.getItem(k))return;var p=${encode(initial)},keys=${encode(LEGACY_DISPLAY_KEYS)},allowed={mode:['light','dark','system'],density:['compact','default','comfortable'],fontSize:['small','default','large']};for(var name of Object.keys(keys)){var value=localStorage.getItem(keys[name]);if(allowed[name].includes(value))p[name]=value;}localStorage.setItem(k,JSON.stringify(p));}catch(_){}})();`;
  return migration + createPreferenceBootstrap({ namespace: DISPLAY_PREFERENCE_NAMESPACE, initial, locales: SUPPORTED_LOCALES });
}

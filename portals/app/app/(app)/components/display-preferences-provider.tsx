"use client";

import { useMemo, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { SUPPORTED_LOCALES, type Locale } from "@vxture/shared";
import type { DisplayPreferences } from "@vxturestudio/app-framework/shell/preferences";
import { AppPreferencesProvider } from "@vxturestudio/app-framework/shell/preferences/react";
import { writeLocale } from "../lib/i18n/write-locale";
import { createDisplayPreferenceAdapter, DISPLAY_PREFERENCE_COOKIE } from "../../framework/preferences";

export function DisplayPreferencesProvider({ children, initial }: { children: ReactNode; initial: DisplayPreferences }) {
  const router = useRouter();
  const adapter = useMemo(() => createDisplayPreferenceAdapter(initial, {
    storage: {
      getItem: key => window.localStorage.getItem(key),
      setItem: (key, raw) => window.localStorage.setItem(key, raw),
    },
    writeCookie: raw => {
      const secure = location.protocol === "https:" ? "; Secure" : "";
      document.cookie = `${DISPLAY_PREFERENCE_COOKIE}=${raw}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
    },
    onLocaleChange: locale => { writeLocale(locale as Locale); router.refresh(); },
    events: { subscribe: listener => {
      const receive = (event: StorageEvent) => listener(event.key);
      window.addEventListener("storage", receive);
      return () => window.removeEventListener("storage", receive);
    } },
  }), [initial, router]);
  return <AppPreferencesProvider initial={initial} adapter={adapter} locales={SUPPORTED_LOCALES}>{children}</AppPreferencesProvider>;
}

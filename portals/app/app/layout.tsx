import type { ReactNode } from "react";
import { DEFAULT_LOCALE } from "@vxture/shared";
import { cookies } from "next/headers";
import { Providers } from "./providers";
import { resolveLocale } from "./(app)/lib/i18n/locale";
import { buildMetadata } from "./metadata";
import "./globals.css";
import controlStyles from "./(app)/components/business-controls.module.css";
import { displayPreferenceBootstrap } from "./framework/preference-bootstrap";
import { displayPreferences, DISPLAY_PREFERENCE_COOKIE } from "./framework/preferences";

// STATIC on purpose, at DEFAULT_LOCALE (2026-09-16) - not generateMetadata().
// The (app) route group's own layout.tsx overrides this per-request with the
// visitor's real locale; it can afford to, because that layout already reads
// cookies() for the session and is unconditionally dynamic regardless. This
// root layout also wraps the (demo) route group's explicitly `force-static`
// preview pages, and a PARENT layout's generateMetadata calling a dynamic API
// (resolveLocale -> cookies()) forces every child segment dynamic too, no
// matter what that child declares - it silently broke `/gate-screens` and
// `/product-preview` back to server-rendered-per-request the one time this
// lived here. This static fallback only actually reaches a visitor on a
// route with no more specific layout - the (demo) pages - so its own request
// never carries a locale to read.
export const metadata = buildMetadata(DEFAULT_LOCALE);

// FW owns the single controlled theme/preference provider. The host supplies
// visual cookie defaults and a pre-paint bootstrap; locale is resolved once on
// the server. Neither preference data nor its cookie is an authority source.

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await resolveLocale();
  const jar = await cookies();
  const initial = displayPreferences(locale, jar.get(DISPLAY_PREFERENCE_COOKIE)?.value);
  const bootstrap = displayPreferenceBootstrap(initial);
  return (
    <html lang={locale} suppressHydrationWarning>
      <body className={controlStyles.controls}>
        <script dangerouslySetInnerHTML={{ __html: bootstrap }} />
        <Providers initial={initial}>{children}
        </Providers>
      </body>
    </html>
  );
}

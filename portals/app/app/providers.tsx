"use client";

import type { ReactNode } from "react";
import type { DisplayPreferences } from "@vxturestudio/app-framework/shell/preferences";
import { FullscreenProvider, ToastProvider, TooltipProvider } from "@vxture/design-ui";
import { ChoicePanelBoundary } from "./(app)/components/choice-panel-boundary";
import { DisplayPreferencesProvider } from "./(app)/components/display-preferences-provider";

/** FW controls display preferences; product adapters own persistence and locale. */
export function Providers({ children, initial }: { children: ReactNode; initial: DisplayPreferences }) {
  return (
    <DisplayPreferencesProvider initial={initial}>
      <FullscreenProvider>
        <ToastProvider>
          <TooltipProvider>
            <ChoicePanelBoundary>{children}</ChoicePanelBoundary>
          </TooltipProvider>
        </ToastProvider>
      </FullscreenProvider>
    </DisplayPreferencesProvider>
  );
}

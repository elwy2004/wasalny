"use client";

import type { ReactNode } from "react";
import { readPreference } from "@/lib/client/preferences";
import { useMounted } from "@/lib/client/hooks";
import { LOCALE_COOKIE, THEME_COOKIE } from "@/lib/i18n/dict";
import { AppProviders } from "./providers";

/** Starts the store app once the saved language and theme can be read; the launch screen covers the gap. */
export function MobileRoot({ children }: { children: ReactNode }) {
  if (!useMounted()) return null;
  const theme = readPreference(THEME_COOKIE);
  return (
    <AppProviders initialLocale={readPreference(LOCALE_COOKIE) === "en" ? "en" : "ar"} initialTheme={theme === "light" || theme === "dark" ? theme : "system"}>
      {children}
    </AppProviders>
  );
}

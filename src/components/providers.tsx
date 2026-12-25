"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DICTS, LOCALE_COOKIE, THEME_COOKIE, type DictKey, type Locale, type ThemeChoice } from "@/lib/i18n/dict";
import { api } from "@/lib/client/api";
import { isApp, startAppShell } from "@/lib/client/native";
import { savePreference } from "@/lib/client/preferences";
import { refreshRail } from "@/lib/offline/client";

export interface ClientUser {
  id: number;
  email: string;
  name: string;
  role: "user" | "admin";
  locale: Locale;
  notifyDisruptions: boolean;
}

interface AppContextValue {
  locale: Locale;
  t: (key: DictKey) => string;
  setLocale: (l: Locale) => void;
  pick: <T>(en: T, ar: T) => T;
  user: ClientUser | null;
  userLoaded: boolean;
  refreshUser: () => Promise<void>;
  theme: ThemeChoice;
  setTheme: (t: ThemeChoice) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

async function fetchUser(): Promise<ClientUser | null> {
  const res = await api<ClientUser | null>("/api/auth/me");
  return res.success ? (res.data ?? null) : null;
}

interface AppProvidersProps {
  initialLocale: Locale;
  initialTheme: ThemeChoice;
  children: ReactNode;
}

export function AppProviders({ initialLocale, initialTheme, children }: AppProvidersProps) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [user, setUser] = useState<ClientUser | null>(null);
  const [userLoaded, setUserLoaded] = useState(false);

  const [theme, setThemeState] = useState<ThemeChoice>(initialTheme);
  const setTheme = useCallback((choice: ThemeChoice) => {
    setThemeState(choice);
    savePreference(THEME_COOKIE, choice);
    const root = document.documentElement;
    const dark = choice === "dark" || (choice === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    root.setAttribute("data-theme-choice", choice);
    root.setAttribute("data-theme", dark ? "dark" : "light");
  }, []);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    savePreference(LOCALE_COOKIE, l);
    document.documentElement.lang = l;
    document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
  }, []);

  const applyUser = useCallback((u: ClientUser | null) => {
    setUser(u);
    setUserLoaded(true);
  }, []);

  const refreshUser = useCallback(async () => applyUser(await fetchUser()), [applyUser]);

  useEffect(() => {
    fetchUser().then(applyUser);
  }, [applyUser]);

  useEffect(() => {
    if (isApp() || !("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  useEffect(() => {
    void refreshRail();
    const shell = startAppShell();
    return () => void shell.then((close) => close()).catch(() => undefined);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      locale,
      t: (key) => DICTS[locale][key],
      setLocale,
      pick: (en, ar) => (locale === "ar" ? ar : en),
      user,
      userLoaded,
      refreshUser,
      theme,
      setTheme,
    }),
    [locale, setLocale, user, userLoaded, refreshUser, theme, setTheme],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProviders");
  return ctx;
}

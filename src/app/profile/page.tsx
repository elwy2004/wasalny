"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Database, ChevronLeft, ChevronRight, CloudDownload, Flag, Heart, History, Languages, LayoutDashboard, LifeBuoy, LogOut, MapPin, Moon, ScrollText, ShieldCheck, Sun, SunMoon, Trash2, UserX } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PlaceInput } from "@/components/PlaceInput";
import { useApp } from "@/components/providers";
import { api } from "@/lib/client/api";
import { isApp } from "@/lib/client/native";
import { setToken } from "@/lib/client/session";
import { useApiData } from "@/lib/client/hooks";
import { planUrl } from "@/lib/client/place-url";
import { setCurrentJourney, type SavedJourney } from "@/lib/client/storage";
import type { Place } from "@/lib/routing/types";

const NEXT_THEME = { system: "light", light: "dark", dark: "system" } as const;

interface SavedLocation { id: number; label: string; name: string; lat: number; lng: number }
interface Favorite { id: number; summary: string; journey: Omit<SavedJourney, "key" | "savedAt"> }
interface HistoryRow { id: number; from_name: string; from_lat: number; from_lng: number; to_name: string; to_lat: number; to_lng: number; created_at: string }

function Row({ icon, label, href, onClick, trailing }: { icon: React.ReactNode; label: string; href?: string; onClick?: () => void; trailing?: React.ReactNode }) {
  const { locale } = useApp();
  const Chevron = locale === "ar" ? ChevronLeft : ChevronRight;
  const body = (
    <>
      <span className="text-primary">{icon}</span>
      <span className="flex-1 text-sm font-medium">{label}</span>
      {trailing ?? <Chevron size={16} className="text-muted" />}
    </>
  );
  const cls = "flex w-full items-center gap-3 px-4 py-3.5 text-start hover:bg-bg-soft";
  return href ? <Link href={href} className={cls}>{body}</Link> : <button onClick={onClick} className={cls}>{body}</button>;
}

function useUserData(enabled: boolean) {
  const places = useApiData<SavedLocation[]>(enabled ? "/api/me/locations" : null);
  const favorites = useApiData<Favorite[]>(enabled ? "/api/me/favorites" : null);
  const history = useApiData<HistoryRow[]>(enabled ? "/api/me/history" : null);
  const reload = () => {
    places.reload();
    favorites.reload();
    history.reload();
  };
  return { places: places.data ?? [], favorites: favorites.data ?? [], history: history.data ?? [], reload };
}

export default function ProfilePage() {
  const { t, locale, setLocale, user, userLoaded, refreshUser, theme, setTheme } = useApp();
  const router = useRouter();
  const { places, favorites, history, reload } = useUserData(Boolean(user));
  const [newPlace, setNewPlace] = useState<Place | null>(null);
  const [label, setLabel] = useState("");

  const switchLocale = async () => {
    const next = locale === "ar" ? "en" : "ar";
    setLocale(next);
    if (user) await api("/api/auth/me", { method: "PATCH", json: { locale: next } });
  };
  const toggleNotify = async () => {
    await api("/api/auth/me", { method: "PATCH", json: { notifyDisruptions: !user?.notifyDisruptions } });
    await refreshUser();
  };
  const signOut = async () => {
    await api("/api/auth/logout", { method: "POST" });
    await setToken(null);
    await refreshUser();
    router.push("/");
  };
  const addPlace = async () => {
    if (!newPlace || !label.trim()) return;
    await api("/api/me/locations", { method: "POST", json: { label: label.trim(), name: newPlace.name, lat: newPlace.lat, lng: newPlace.lng } });
    setNewPlace(null);
    setLabel("");
    reload();
  };
  const remove = async (url: string) => {
    await api(url, { method: "DELETE" });
    reload();
  };
  const openFavorite = (f: Favorite) => {
    setCurrentJourney(f.journey);
    router.push("/journey");
  };

  return (
    <AppShell title={t("profile")}>
      <div className="space-y-5 p-4">
        {userLoaded && !user && (
          <section className="card p-5 text-center">
            <p className="text-sm text-muted">{t("signInToSave")}</p>
            <Link href="/login" className="btn-primary mt-3 w-full">{t("signIn")}</Link>
          </section>
        )}
        {user && (
          <section className="card flex items-center gap-3 p-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-lg font-bold text-white">{user.name.slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0">
              <p className="truncate font-bold">{user.name}</p>
              <p className="truncate text-sm text-muted" dir="ltr">{user.email}</p>
            </div>
          </section>
        )}

        {user && (
          <section>
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-muted"><MapPin size={14} />{t("savedPlaces")}</h3>
            <div className="card divide-y divide-line">
              {places.map((p) => (
                <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{p.label}</span>
                    <span className="block truncate text-xs text-muted">{p.name}</span>
                  </span>
                  <button aria-label={t("delete")} onClick={() => remove(`/api/me/locations?id=${p.id}`)} className="p-1 text-muted hover:text-rose-600"><Trash2 size={16} /></button>
                </div>
              ))}
              <div className="space-y-2 p-3">
                <PlaceInput label={t("addPlace")} placeholder={t("addPlace")} value={newPlace} onChange={setNewPlace} dotColor="#FF9F43" />
                <div className="flex gap-2">
                  <input className="input py-2" placeholder={t("label")} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} />
                  <button onClick={addPlace} disabled={!newPlace || !label.trim()} className="btn-primary px-4 py-2 text-sm">{t("save")}</button>
                </div>
              </div>
            </div>
          </section>
        )}

        {user && favorites.length > 0 && (
          <section>
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-muted"><Heart size={14} />{t("favoriteRoutes")}</h3>
            <ul className="card divide-y divide-line">
              {favorites.map((f) => (
                <li key={f.id} className="flex items-center gap-2 px-4 py-3">
                  <button onClick={() => openFavorite(f)} className="min-w-0 flex-1 truncate text-start text-sm">{f.summary}</button>
                  <button aria-label={t("delete")} onClick={() => remove(`/api/me/favorites?id=${f.id}`)} className="p-1 text-muted hover:text-rose-600"><Trash2 size={16} /></button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {user && history.length > 0 && (
          <section>
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-muted"><History size={14} />{t("recentJourneys")}</h3>
            <ul className="card divide-y divide-line">
              {history.slice(0, 8).map((h) => (
                <li key={h.id}>
                  <Link
                    href={planUrl({ lat: h.from_lat, lng: h.from_lng, name: h.from_name }, { lat: h.to_lat, lng: h.to_lng, name: h.to_name })}
                    className="block truncate px-4 py-3 text-sm hover:bg-bg-soft"
                  >
                    {h.from_name} → {h.to_name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="card divide-y divide-line">
          <Row icon={<Languages size={18} />} label={t("language")} onClick={switchLocale} trailing={<span className="text-sm text-muted">{locale === "ar" ? "العربية" : "English"}</span>} />
          <Row
            icon={theme === "dark" ? <Moon size={18} /> : theme === "light" ? <Sun size={18} /> : <SunMoon size={18} />}
            label={t("theme")}
            onClick={() => setTheme(NEXT_THEME[theme])}
            trailing={<span className="text-sm text-muted">{t(`theme_${theme}`)}</span>}
          />
          {user && (
            <Row
              icon={<Bell size={18} />}
              label={t("notifications")}
              onClick={toggleNotify}
              trailing={<span className={`h-6 w-10 rounded-full p-0.5 transition ${user.notifyDisruptions ? "bg-primary" : "bg-slate-300"}`}><span className={`block h-5 w-5 rounded-full bg-surface transition ${user.notifyDisruptions ? "translate-x-4 rtl:-translate-x-4" : ""}`} /></span>}
            />
          )}
          <Row icon={<CloudDownload size={18} />} label={t("offlineRoutes")} href="/saved" />
          <Row icon={<Flag size={18} />} label={t("reportProblem")} href="/report" />
          <Row icon={<Database size={18} />} label={t("dataSources")} href="/data" />
          <Row icon={<LifeBuoy size={18} />} label={t("help")} href="/help" />
          <Row icon={<ShieldCheck size={18} />} label={t("privacy")} href="/privacy" />
          <Row icon={<ScrollText size={18} />} label={t("terms")} href="/terms" />
          {user?.role === "admin" && !isApp() && <Row icon={<LayoutDashboard size={18} />} label={t("admin")} href="/admin" />}
          {user && <Row icon={<LogOut size={18} />} label={t("signOut")} onClick={signOut} trailing={<span />} />}
          {user && user.role !== "admin" && <Row icon={<UserX size={18} />} label={t("deleteAccount")} href="/delete-account" />}
        </section>
      </div>
    </AppShell>
  );
}

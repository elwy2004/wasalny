"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Clock, Heart, Info, Languages, MapPin } from "lucide-react";
import { AlertsPanel } from "@/components/AlertsPanel";
import { AppShell } from "@/components/AppShell";
import { LogoMark, Wordmark } from "@/components/Logo";
import { ModeIcon } from "@/components/ModeIcon";
import { Onboarding } from "@/components/Onboarding";
import { PopularPlaces } from "@/components/PopularPlaces";
import { SearchCard } from "@/components/SearchCard";
import { Splash } from "@/components/Splash";
import { useApp } from "@/components/providers";
import { api } from "@/lib/client/api";
import { getPosition, locationGranted } from "@/lib/client/native";
import { formatDistance } from "@/lib/client/format";
import { planUrl } from "@/lib/client/place-url";
import { useApiData, useMounted } from "@/lib/client/hooks";
import { getRecent } from "@/lib/client/storage";
import type { Mode, Place } from "@/lib/routing/types";

interface NearbyStop {
  id: string;
  nameEn: string;
  nameAr: string;
  lat: number;
  lng: number;
  meters: number;
  routes: { id: string; mode: Mode; color: string }[];
}

interface SavedLocation {
  id: number;
  label: string;
  name: string;
  lat: number;
  lng: number;
}

const QUICK: { mode: Mode; href: string }[] = [
  { mode: "metro", href: "/explore/metro" },
  { mode: "microbus", href: "/explore/microbus" },
  { mode: "bus", href: "/explore/bus" },
  { mode: "monorail", href: "/explore/monorail" },
];
const EVENING_HOUR = 12;
const NEARBY_RADIUS_M = 1500;
const NEARBY_SHOWN = 4;

function useNearbyStops() {
  const [stops, setStops] = useState<NearbyStop[] | null>(null);
  const [here, setHere] = useState<Place | null>(null);

  const load = async () => {
    const found = await getPosition();
    if ("error" in found) return;
    const { lat, lng } = found.position;
    setHere({ lat, lng, name: "" });
    const res = await api<NearbyStop[]>(`/api/nearby?lat=${lat}&lng=${lng}&radius=${NEARBY_RADIUS_M}`);
    setStops(res.data ?? []);
  };

  useEffect(() => {
    // Only auto-load when permission was granted before; never prompt on page load.
    void locationGranted().then((ok) => (ok ? load() : undefined));
  }, []);

  return { stops, here, load };
}

export default function HomePage() {
  const { t, locale, setLocale, pick, user } = useApp();
  const mounted = useMounted();
  const recent = mounted ? getRecent() : [];
  const places = useApiData<SavedLocation[]>(user ? "/api/me/locations" : null).data ?? [];
  const nearby = useNearbyStops();
  const greeting = new Date().getHours() < EVENING_HOUR ? t("greetingMorning") : t("greetingEvening");


  return (
    <AppShell>
      <Splash />
      <Onboarding />
      <section className="relative overflow-hidden safe-top bg-primary px-5 pb-20 text-white">
        <svg className="pointer-events-none absolute -end-10 -top-6 opacity-20" width="260" height="200" viewBox="0 0 260 200" aria-hidden>
          <path d="M10 190 C60 120, 120 160, 150 90 S230 40, 250 10" fill="none" stroke="#56B4E9" strokeWidth="10" strokeLinecap="round" />
          <path d="M0 140 C70 100, 110 120, 170 60" fill="none" stroke="#FF9F43" strokeWidth="6" strokeLinecap="round" strokeDasharray="2 14" />
        </svg>
        <div className="relative flex items-center justify-between pt-6">
          <div className="flex items-center gap-2.5">
            <LogoMark size={36} />
            <Wordmark locale={locale} />
          </div>
          <button
            onClick={() => setLocale(locale === "ar" ? "en" : "ar")}
            className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium hover:bg-white/25"
          >
            <Languages size={16} />
            {locale === "ar" ? "English" : "عربي"}
          </button>
        </div>
        <p className="relative mt-6 text-sm text-white/80">
          {greeting}
          {user ? `، ${user.name}` : ""}
        </p>
        <h2 className="relative mt-0.5 text-2xl font-bold leading-snug">{t("whereTo")}</h2>
      </section>

      <div className="relative z-10 -mt-14 px-4">
        <SearchCard />
      </div>

      <AlertsPanel />

      <PopularPlaces />

      <section className="mt-6 px-4">
        <h3 className="mb-2.5 text-sm font-semibold text-muted">{t("quickAccess")}</h3>
        <div className="grid grid-cols-4 gap-2.5">
          {QUICK.map(({ mode, href }) => (
            <Link key={mode} href={href} className="card flex flex-col items-center gap-1.5 py-3 text-xs font-semibold transition hover:-translate-y-0.5 hover:shadow-md">
              <ModeIcon mode={mode} size={22} boxed />
              {t(mode)}
            </Link>
          ))}
        </div>
      </section>

      {user && places.length > 0 && (
        <section className="mt-6 px-4">
          <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-muted"><Heart size={14} />{t("favorites")}</h3>
          <div className="flex flex-wrap gap-2">
            {places.map((p) => (
              <Link
                key={p.id}
                href={planUrl({ lat: 30.0444, lng: 31.2357, name: t("myLocation") }, p).replace("/plan?", "/plan?locate=1&")}
                className="chip bg-surface px-3 py-1.5 text-sm shadow-sm ring-1 ring-line"
              >
                <MapPin size={14} className="text-accent" />
                {p.label}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-6 px-4">
        <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-muted"><Clock size={14} />{t("recent")}</h3>
        {recent.length === 0 ? (
          <p className="text-sm text-muted">{t("noRecent")}</p>
        ) : (
          <ul className="card divide-y divide-line">
            {recent.slice(0, 5).map((r) => (
              <li key={`${r.from.name}-${r.to.name}`}>
                <Link href={planUrl(r.from, r.to)} className="flex items-center gap-3 px-3 py-3 hover:bg-bg-soft">
                  <Clock size={16} className="shrink-0 text-muted" />
                  <span className="min-w-0 truncate text-sm">
                    {r.from.name} <span className="text-muted">←→</span> {r.to.name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 px-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-muted"><MapPin size={14} />{t("nearbyStations")}</h3>
          <Link href="/nearby" className="text-xs font-semibold text-primary">{t("nearby")} ›</Link>
        </div>
        {nearby.stops === null ? (
          <button onClick={nearby.load} className="btn-ghost w-full">{t("useLocation")}</button>
        ) : nearby.stops.length === 0 ? (
          <p className="text-sm text-muted">{t("noResults")}</p>
        ) : (
          <ul className="card divide-y divide-line">
            {nearby.stops.slice(0, NEARBY_SHOWN).map((s) => (
              <li key={s.id}>
                <Link
                  href={planUrl({ ...nearby.here!, name: t("myLocation") }, { lat: s.lat, lng: s.lng, name: pick(s.nameEn, s.nameAr) })}
                  className="flex items-center gap-3 px-3 py-2.5 hover:bg-bg-soft"
                >
                  <ModeIcon mode={s.routes[0]?.mode ?? "metro"} boxed size={16} />
                  <span className="flex-1 truncate text-sm font-medium">{pick(s.nameEn, s.nameAr)}</span>
                  <span className="text-xs text-muted">{formatDistance(s.meters, locale)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link href="/data" className="mx-4 mt-8 flex gap-2 rounded-xl bg-surface/60 p-3 text-xs leading-relaxed text-muted ring-1 ring-line hover:text-ink">
        <Info size={14} className="mt-0.5 shrink-0" />
        {t("dataNotice")}
      </Link>
    </AppShell>
  );
}

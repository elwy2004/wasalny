"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Crosshair, Navigation } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Map } from "@/components/map";
import { ModeIcon } from "@/components/ModeIcon";
import { useApp } from "@/components/providers";
import { api } from "@/lib/client/api";
import { formatDistance } from "@/lib/client/format";
import { planUrl } from "@/lib/client/place-url";
import type { Mode } from "@/lib/routing/types";

interface NearbyStop {
  id: string; nameEn: string; nameAr: string; lat: number; lng: number; meters: number; isDemo: boolean;
  routes: { id: string; mode: Mode; ref: string | null; nameEn: string; nameAr: string; color: string; isDemo: boolean }[];
}

const CAIRO_CENTER = { lat: 30.0444, lng: 31.2357 };
const RADII = [1000, 2000, 5000];

export default function NearbyPage() {
  const { t, pick, locale } = useApp();
  const [center, setCenter] = useState(CAIRO_CENTER);
  const [usingGps, setUsingGps] = useState(false);
  const [radius, setRadius] = useState(2000);
  const [stops, setStops] = useState<NearbyStop[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const locate = useCallback(() => {
    navigator.geolocation?.getCurrentPosition((pos) => {
      setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setUsingGps(true);
    });
  }, []);

  useEffect(() => {
    navigator.permissions?.query({ name: "geolocation" }).then((p) => p.state === "granted" && locate()).catch(() => undefined);
  }, [locate]);

  useEffect(() => {
    api<NearbyStop[]>(`/api/nearby?lat=${center.lat}&lng=${center.lng}&radius=${radius}`).then((r) => setStops(r.data ?? []));
  }, [center, radius]);

  const chosen = stops?.find((s) => s.id === selected);
  const here = { ...center, name: usingGps ? t("myLocation") : pick("Tahrir Square", "ميدان التحرير") };

  return (
    <AppShell title={t("nearbyTitle")}>
      <div className="relative h-[45vh] min-h-72">
        <Map
          className="h-full w-full"
          center={[center.lat, center.lng]}
          zoom={radius > 2000 ? 13 : 14}
          markers={[
            { id: "me", lat: center.lat, lng: center.lng, color: "#1769AA", filled: true, radius: 8, label: here.name },
            ...(stops ?? []).map((s) => ({
              id: s.id, lat: s.lat, lng: s.lng, color: s.routes[0]?.color ?? "#1769AA", radius: s.id === selected ? 9 : 6,
              filled: s.id === selected, label: pick(s.nameEn, s.nameAr), onClick: () => setSelected(s.id),
            })),
          ]}
        />
        <button onClick={locate} className="absolute bottom-4 end-4 z-[500] flex items-center gap-1.5 rounded-full bg-surface px-3 py-2 text-sm font-semibold text-primary shadow-lg">
          <Crosshair size={16} />{t("useLocation")}
        </button>
      </div>

      <div className="space-y-3 p-4">
        {!usingGps && <p className="text-xs text-muted">{t("showingCenter")}</p>}
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted">{t("radius")}:</span>
          {RADII.map((r) => (
            <button key={r} onClick={() => setRadius(r)} className={`rounded-full px-3 py-1 text-sm ${radius === r ? "bg-ink text-white" : "bg-surface ring-1 ring-line"}`}>
              {formatDistance(r, locale)}
            </button>
          ))}
        </div>

        {chosen && (
          <section className="card p-4 animate-rise">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold">{pick(chosen.nameEn, chosen.nameAr)}</h3>
              <Link href={planUrl(here, { lat: chosen.lat, lng: chosen.lng, name: pick(chosen.nameEn, chosen.nameAr) })} className="btn-primary px-3 py-1.5 text-sm">
                <Navigation size={14} />{t("searchRoutes")}
              </Link>
            </div>
            <ul className="mt-3 space-y-2">
              {chosen.routes.map((r) => (
                <li key={r.id}>
                  <Link href={`/explore/route/${r.id}`} className="flex items-center gap-2 text-sm hover:underline">
                    <ModeIcon mode={r.mode} color={r.color} boxed size={14} />
                    {pick(r.nameEn, r.nameAr)}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {stops === null ? (
          <div className="card h-32 animate-pulse" />
        ) : stops.length === 0 ? (
          <p className="text-sm text-muted">{t("noResults")}</p>
        ) : (
          <ul className="card divide-y divide-line">
            {stops.map((s) => (
              <li key={s.id}>
                <button onClick={() => setSelected(s.id)} className={`flex w-full items-center gap-3 px-3 py-2.5 text-start hover:bg-bg-soft ${s.id === selected ? "bg-primary/5" : ""}`}>
                  <ModeIcon mode={s.routes[0]?.mode ?? "metro"} boxed size={16} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{pick(s.nameEn, s.nameAr)}</span>
                    <span className="flex gap-1">
                      {[...new Set(s.routes.map((r) => r.ref ?? r.mode))].map((ref) => (
                        <span key={ref} className="text-[11px] text-muted">{ref}</span>
                      ))}
                    </span>
                  </span>
                  <span className="text-xs text-muted">{formatDistance(s.meters, locale)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}

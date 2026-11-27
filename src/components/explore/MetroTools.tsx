"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpDown, ChevronLeft, ChevronRight, Repeat, Ticket, Timer } from "lucide-react";
import { api } from "@/lib/client/api";
import { formatFare, formatMinutes, formatNumber } from "@/lib/client/format";
import { setCurrentJourney } from "@/lib/client/storage";
import type { Journey, RideLeg } from "@/lib/routing/types";
import type { PlanResponse } from "../journey/types";
import { Map, type MapLine, type MapMarker } from "../map";
import { useApp } from "../providers";

const METRO_ROUTES = ["M1", "M2", "M3A", "M3B"] as const;

interface RouteStop { id: string; name_en: string; name_ar: string; lat: number; lng: number; connections: string | null }
interface RouteDetail { route: { id: string; ref: string; color: string; name_en: string; name_ar: string }; stops: RouteStop[] }

interface Station { id: string; nameEn: string; nameAr: string; lat: number; lng: number; lines: string[] }

function useMetroNetwork(): { routes: RouteDetail[]; stations: Station[] } {
  const [routes, setRoutes] = useState<RouteDetail[]>([]);
  useEffect(() => {
    let alive = true;
    Promise.all(METRO_ROUTES.map((id) => api<RouteDetail>(`/api/routes/${id}`))).then((res) => {
      if (alive) setRoutes(res.flatMap((r) => (r.success && r.data ? [r.data] : [])));
    });
    return () => {
      alive = false;
    };
  }, []);
  const stations = useMemo(() => {
    const byId = new globalThis.Map<string, Station>();
    for (const { route, stops } of routes) {
      for (const s of stops) {
        const cur = byId.get(s.id);
        const lines = [...new Set([...(cur?.lines ?? []), route.ref])];
        byId.set(s.id, { id: s.id, nameEn: s.name_en, nameAr: s.name_ar, lat: s.lat, lng: s.lng, lines });
      }
    }
    return [...byId.values()];
  }, [routes]);
  return { routes, stations };
}

function NetworkMap({ routes, stations }: { routes: RouteDetail[]; stations: Station[] }) {
  const { pick } = useApp();
  const lines: MapLine[] = routes.map(({ route, stops }) => ({ id: route.id, points: stops.map((s) => [s.lat, s.lng]), color: route.color, weight: 5 }));
  const markers: MapMarker[] = stations.map((s) => ({
    id: s.id, lat: s.lat, lng: s.lng, color: "#14212e", radius: s.lines.length > 1 ? 6 : 3.5, filled: s.lines.length > 1,
    label: `${pick(s.nameEn, s.nameAr)} · ${s.lines.join(" / ")}`,
  }));
  return (
    <div className="h-80 overflow-hidden rounded-2xl ring-1 ring-line">
      <Map className="h-full w-full" lines={lines} markers={markers} />
    </div>
  );
}

export function MetroTools() {
  const { t, pick, locale } = useApp();
  const router = useRouter();
  const { routes, stations } = useMetroNetwork();
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [result, setResult] = useState<{ key: string; data: PlanResponse | null } | null>(null);
  const Arrow = locale === "ar" ? ChevronLeft : ChevronRight;

  const sorted = useMemo(
    () => [...stations].sort((a, b) => pick(a.nameEn, a.nameAr).localeCompare(pick(b.nameEn, b.nameAr), locale)),
    [stations, pick, locale],
  );
  const from = stations.find((s) => s.id === fromId);
  const to = stations.find((s) => s.id === toId);
  const key = `${fromId}>${toId}`;
  const ready = Boolean(from && to && fromId !== toId);

  useEffect(() => {
    if (!from || !to || fromId === toId) return;
    let alive = true;
    api<PlanResponse>("/api/plan", {
      method: "POST",
      json: {
        from: { lat: from.lat, lng: from.lng, name: pick(from.nameEn, from.nameAr) },
        to: { lat: to.lat, lng: to.lng, name: pick(to.nameEn, to.nameAr) },
        modes: ["metro"],
      },
    }).then((res) => alive && setResult({ key, data: res.data ?? null }));
    return () => {
      alive = false;
    };
    // key captures from/to.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const data = result?.key === key ? result.data : null;
  // The calculator answers "which ticket": take the option with the fewest walks off-network.
  const journey: Journey | undefined = data?.journeys.find((j) => j.modes.length === 1) ?? data?.journeys[0];
  const rides = journey?.legs.filter((l): l is RideLeg => l.kind === "ride") ?? [];
  const stationsTravelled = rides.reduce((s, l) => s + l.hops, 0);

  const openDirections = () => {
    if (!journey || !data || !from || !to) return;
    setCurrentJourney({
      from: { lat: from.lat, lng: from.lng, name: pick(from.nameEn, from.nameAr) },
      to: { lat: to.lat, lng: to.lng, name: pick(to.nameEn, to.nameAr) },
      journey,
      stops: data.stops,
    });
    router.push("/journey");
  };

  const select = (value: string, onChange: (v: string) => void, label: string) => (
    <label className="block text-xs font-medium text-muted">
      {label}
      <select className="input mt-1 text-sm text-ink" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">—</option>
        {sorted.map((s) => <option key={s.id} value={s.id}>{pick(s.nameEn, s.nameAr)} ({s.lines.join("/")})</option>)}
      </select>
    </label>
  );

  return (
    <div className="space-y-4">
      <section className="card p-4">
        <h3 className="mb-3 flex items-center gap-2 font-bold"><Ticket size={18} className="text-primary" />{t("fareCalculator")}</h3>
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          {select(fromId, setFromId, t("from"))}
          <button type="button" aria-label={t("swap")} onClick={() => { setFromId(toId); setToId(fromId); }} className="mb-1 rounded-full p-2 text-primary ring-1 ring-line">
            <ArrowUpDown size={16} className="rotate-90" />
          </button>
          {select(toId, setToId, t("to"))}
        </div>

        {ready && !data && <div className="mt-3 h-24 animate-pulse rounded-xl bg-bg-soft" />}
        {ready && data && !journey && <p className="mt-3 text-sm text-muted">{t("noResults")}</p>}
        {ready && journey && (
          <div className="mt-4 animate-rise">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-primary p-3 text-white">
                <p className="text-2xl font-bold leading-none">{formatFare(journey.totalFare, locale)}</p>
                <p className="mt-1 text-[11px] text-white/80">{t("ticket")}</p>
              </div>
              <div className="rounded-xl bg-bg-soft p-3">
                <p className="text-xl font-bold leading-none">{formatNumber(stationsTravelled, locale)}</p>
                <p className="mt-1 text-[11px] text-muted">{t("stationsWord")}</p>
              </div>
              <div className="rounded-xl bg-bg-soft p-3">
                <p className="text-xl font-bold leading-none">{formatMinutes(journey.rideMinutes + journey.waitMinutes, locale)}</p>
                <p className="mt-1 flex items-center justify-center gap-1 text-[11px] text-muted"><Timer size={11} />{t("duration")}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-sm">
              {rides.map((l, i) => (
                <span key={`${l.routeId}-${i}`} className="flex items-center gap-1.5">
                  {i > 0 && <Arrow size={14} className="text-slate-300" />}
                  <span className="chip text-white" style={{ background: l.color }}>{l.ref}</span>
                  <span className="text-xs text-muted">{t("stepTowards")} {data?.stops[l.towardsStopId] ? pick(data.stops[l.towardsStopId].nameEn, data.stops[l.towardsStopId].nameAr) : ""}</span>
                </span>
              ))}
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
              <Repeat size={13} />
              {journey.transfers === 0 ? t("direct") : `${formatNumber(journey.transfers, locale)} ${journey.transfers === 1 ? t("transfer") : t("transfers")}`}
              {" · "}{t("oneTicketNote")}
            </p>
            <button onClick={openDirections} className="btn-ghost mt-3 w-full">{t("details")}</button>
          </div>
        )}
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold text-muted">{t("metroMap")}</h3>
        {routes.length > 0 ? <NetworkMap routes={routes} stations={stations} /> : <div className="h-80 animate-pulse rounded-2xl bg-slate-200" />}
      </section>
    </div>
  );
}

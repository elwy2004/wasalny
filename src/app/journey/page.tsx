"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlarmClock, AlertTriangle, CloudDownload, Flag, Heart, Share2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfidenceChip } from "@/components/ConfidenceChip";
import { JourneySteps } from "@/components/journey/JourneySteps";
import { TripBanner } from "@/components/journey/TripBanner";
import { useTrip } from "@/components/journey/useTrip";
import type { PlanResponse } from "@/components/journey/types";
import { Map, type MapLine, type MapMarker } from "@/components/map";
import { MODE_COLORS } from "@/components/ModeIcon";
import { useApp } from "@/components/providers";
import { api, siteUrl } from "@/lib/client/api";
import { isApp, scheduleReminder, shareText } from "@/lib/client/native";
import { cairoMinuteNow } from "@/lib/offline/client";
import { reminderTime } from "@/lib/trip/reminder";
import { formatClock, formatDistance, formatJourneyFare, formatMinutes, formatNumber, parseClock } from "@/lib/client/format";
import { useApiData, useMounted } from "@/lib/client/hooks";
import type { LiveStatus } from "@/lib/live";
import { decodePlace, encodePlace } from "@/lib/client/place-url";
import { getCurrentJourney, saveOffline, setCurrentJourney, type SavedJourney, type StopInfo } from "@/lib/client/storage";
import type { RideLeg } from "@/lib/routing/types";

/** Uses the journey handed over from the results page, or recomputes it for shared links. */
function useJourney(): { entry: SavedJourney | null; missing: boolean } {
  const params = useSearchParams();
  const mounted = useMounted();
  const [fetched, setFetched] = useState<SavedJourney | "missing" | null>(null);
  const id = params.get("id");
  const fromRaw = params.get("from");
  const atRaw = params.get("at");
  const byRaw = params.get("by");
  const toRaw = params.get("to");
  const stored = mounted ? getCurrentJourney() : null;
  const handedOver = stored && (!id || stored.journey.id === id) ? stored : null;
  const needsFetch = mounted && !handedOver;
  const hasPlaces = Boolean(decodePlace(fromRaw) && decodePlace(toRaw));

  useEffect(() => {
    const from = decodePlace(fromRaw);
    const to = decodePlace(toRaw);
    if (!needsFetch || !from || !to) return;
    let alive = true;
    api<PlanResponse>("/api/plan", { method: "POST", json: { from, to, departMinute: parseClock(atRaw), arriveByMinute: parseClock(byRaw) } }).then((res) => {
      if (!alive) return;
      const journey = res.data?.journeys.find((j) => j.id === id) ?? res.data?.journeys[0];
      if (!journey || !res.data) return setFetched("missing");
      const next = { from, to, journey, stops: res.data.stops };
      setCurrentJourney(next);
      setFetched({ ...next, key: "current", savedAt: new Date().toISOString() });
    });
    return () => {
      alive = false;
    };
  }, [needsFetch, fromRaw, toRaw, id, atRaw, byRaw]);

  const entry = handedOver ?? (fetched && fetched !== "missing" ? fetched : null);
  return { entry, missing: (needsFetch && !hasPlaces) || fetched === "missing" };
}

const EMPTY_STOPS: Record<string, StopInfo> = {};

function useRouteMap(entry: SavedJourney | null) {
  const { pick } = useApp();
  return useMemo(() => {
    if (!entry) return { lines: [], markers: [] };
    const { journey, stops, from, to } = entry;
    const lines: MapLine[] = journey.legs.map((leg, i) => {
      if (leg.kind === "walk") {
        return { id: `w${i}`, points: [[leg.from.lat, leg.from.lng], [leg.to.lat, leg.to.lng]], color: MODE_COLORS.walk, dashed: true, weight: 4 };
      }
      return { id: `r${i}`, points: leg.stopIds.map((s) => [stops[s].lat, stops[s].lng] as [number, number]), color: leg.color };
    });
    const rideStops: MapMarker[] = journey.legs
      .filter((l): l is RideLeg => l.kind === "ride")
      .flatMap((l) =>
        l.stopIds.map((s, k) => ({
          id: `${l.routeId}-${s}`,
          lat: stops[s].lat,
          lng: stops[s].lng,
          color: l.color,
          radius: k === 0 || k === l.stopIds.length - 1 ? 6 : 3,
          label: pick(stops[s].nameEn, stops[s].nameAr),
        })),
      );
    const markers: MapMarker[] = [
      ...rideStops,
      { id: "from", lat: from.lat, lng: from.lng, color: "#1769AA", radius: 8, filled: true, label: from.name },
      { id: "to", lat: to.lat, lng: to.lng, color: "#FF9F43", radius: 8, filled: true, label: to.name },
    ];
    return { lines, markers };
  }, [entry, pick]);
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-bg-soft px-3 py-2">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="font-bold">{value}</p>
    </div>
  );
}

function JourneyContent() {
  const { t, locale, user, pick } = useApp();
  const { entry, missing } = useJourney();
  const map = useRouteMap(entry);
  const [flash, setFlash] = useState<string | null>(null);
  const stops = entry?.stops ?? EMPTY_STOPS;
  const stopName = useCallback((id: string) => (stops[id] ? pick(stops[id].nameEn, stops[id].nameAr) : id), [stops, pick]);
  const tripMessages = useMemo(
    () => ({ getOff: (stop: string) => t("tripGetOffAlert").replace("{stop}", stop), arrived: t("tripArrived") }),
    [t],
  );
  const trip = useTrip(entry?.journey ?? null, stops, stopName, tripMessages);
  const liveRouteIds = [...new Set(entry?.journey.legs.flatMap((l) => (l.kind === "ride" ? [l.routeId] : [])) ?? [])].join(",");
  const live = useApiData<LiveStatus[]>(liveRouteIds ? `/api/live?routes=${encodeURIComponent(liveRouteIds)}` : null);
  const markers = trip.position
    ? [...map.markers, { id: "me", lat: trip.position.lat, lng: trip.position.lng, color: "#2563eb", filled: true, radius: 9, label: t("myLocation") }]
    : map.markers;

  const notify = (msg: string) => {
    setFlash(msg);
    setTimeout(() => setFlash(null), 2200);
  };

  if (missing) {
    return (
      <AppShell title={t("journey")} back>
        <p className="p-6 text-center text-muted">{t("noResults")}</p>
      </AppShell>
    );
  }
  if (!entry) {
    return (
      <AppShell title={t("journey")} back>
        <div className="h-64 animate-pulse bg-slate-200" />
      </AppShell>
    );
  }

  const { journey, from, to } = entry;
  const fareText = formatJourneyFare(journey.totalFare, journey.fareComplete, locale, { partial: t("partialFare"), unknown: t("fareUnknown") });
  const summary = `${from.name} → ${to.name}: ${formatMinutes(journey.totalMinutes, locale)}, ${fareText}`;
  const usesSurvey = journey.modes.some((m) => m === "bus" || m === "microbus");

  const share = async () => {
    const query = new URLSearchParams({ from: encodePlace(from), to: encodePlace(to), id: journey.id });
    if ((await shareText("WASALNY", summary, `${siteUrl()}/journey?${query}`)) === "copied") notify(t("shared"));
  };

  const saveFavorite = async () => {
    const res = await api("/api/me/favorites", { method: "POST", json: { from, to, summary, journey: entry } });
    notify(res.success ? t("saved") : (res.error ?? t("error")));
  };

  const keepOffline = () => {
    saveOffline({ from, to, journey, stops: entry.stops });
    notify(t("savedOffline"));
  };

  const remindAt = isApp() && journey.timing ? reminderTime(journey.timing.departMinute, cairoMinuteNow(), new Date()) : null;
  const remind = async () => {
    if (!remindAt) return;
    const ok = await scheduleReminder(`leave-${journey.id}`, remindAt, t("remindTitle"), summary);
    notify(ok ? t("remindSet") : t("remindDenied"));
  };

  const firstRide = journey.legs.find((l): l is RideLeg => l.kind === "ride");

  return (
    <AppShell title={t("journey")} back>
      <div className="h-[42vh] min-h-64 w-full">
        <Map lines={map.lines} markers={markers} className="h-full w-full" />
      </div>

      <section className="relative z-[450] -mt-5 rounded-t-3xl bg-surface px-4 pb-4 pt-5 shadow-[0_-6px_20px_rgba(20,33,46,0.08)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-3xl font-bold leading-none">{formatMinutes(journey.totalMinutes, locale)}</p>
            <p className="mt-1.5 text-sm text-muted">{from.name} {locale === "ar" ? "←" : "→"} {to.name}</p>
          </div>
          <div className="text-end">
            <p className={`font-bold leading-tight text-primary ${journey.fareComplete ? "text-2xl" : "max-w-44 text-lg"}`}>{fareText}</p>
            <p className="mt-1.5 text-[11px] text-muted">{t("totalFare")}</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Stat label={t("transfers")} value={formatNumber(journey.transfers, locale)} />
          <Stat label={t("walking")} value={formatDistance(journey.walkMeters, locale)} />
          <Stat label={t("waiting")} value={formatMinutes(journey.waitMinutes, locale)} />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
          <ConfidenceChip level={journey.confidence} />
          {journey.fareLastVerified && <span>{t("fareUpdated")}: {journey.fareLastVerified}</span>}
          {journey.timing && (
            <span className="font-medium tabular-nums" dir="ltr">
              {formatClock(journey.timing.departMinute, locale)} → {formatClock(journey.timing.arriveMinute, locale)}
            </span>
          )}
        </div>
        {journey.timing?.warning === "closed" && (
          <p className="mt-3 flex gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-800 ring-1 ring-rose-200">
            <AlertTriangle size={16} className="shrink-0" />
            {t("closedHint")}
          </p>
        )}
        {usesSurvey && (
          <p className="mt-3 flex gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 ring-1 ring-amber-200">
            <AlertTriangle size={16} className="shrink-0" />
            {t("surveyWarning")}
          </p>
        )}
        {journey.confidence === "demo" && (
          <p className="mt-3 flex gap-2 rounded-xl bg-orange-50 p-3 text-xs text-orange-900 ring-1 ring-orange-200">
            <AlertTriangle size={16} className="shrink-0" />
            {t("demoWarning")}
          </p>
        )}

        <TripBanner journey={journey} trip={trip} stopName={stopName} />
        {remindAt && (
          <button onClick={remind} className="btn-ghost mt-3 w-full"><AlarmClock size={16} />{t("remindMe")}</button>
        )}

        <div className="mt-4 grid grid-cols-4 gap-2">
          <button onClick={share} className="btn-ghost flex-col gap-1 px-1 py-2.5 text-center text-[11px] leading-tight"><Share2 size={18} />{t("share")}</button>
          {user ? (
            <button onClick={saveFavorite} className="btn-ghost flex-col gap-1 px-1 py-2.5 text-center text-[11px] leading-tight"><Heart size={18} />{t("save")}</button>
          ) : (
            <Link href="/login" className="btn-ghost flex-col gap-1 px-1 py-2.5 text-center text-[11px] leading-tight"><Heart size={18} />{t("save")}</Link>
          )}
          <button onClick={keepOffline} className="btn-ghost flex-col gap-1 px-1 py-2.5 text-center text-[11px] leading-tight"><CloudDownload size={18} />{t("saveOffline")}</button>
          <Link
            href={`/report?${new URLSearchParams(firstRide ? { route: firstRide.routeId } : {}).toString()}`}
            className="btn-ghost flex-col gap-1 px-1 py-2.5 text-center text-[11px] leading-tight"
          >
            <Flag size={18} />{t("reportProblem")}
          </Link>
        </div>
      </section>

      <section className="bg-surface px-4 pb-8 pt-2">
        <JourneySteps legs={journey.legs} stops={entry.stops} from={from} to={to} timing={journey.timing} activeLeg={trip.activeLeg} live={live.data ?? []} onLiveReported={live.reload} />
      </section>

      {flash && (
        <div role="status" className="fixed inset-x-0 bottom-[calc(6rem+var(--safe-bottom))] z-[900] mx-auto w-fit rounded-full bg-ink px-4 py-2 text-sm text-surface shadow-lg animate-rise">
          {flash}
        </div>
      )}
    </AppShell>
  );
}

export default function JourneyPage() {
  return (
    <Suspense>
      <JourneyContent />
    </Suspense>
  );
}

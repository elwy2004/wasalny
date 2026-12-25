"use client";

import { BellRing, Flag, Navigation, Square } from "lucide-react";
import type { Journey } from "@/lib/routing/types";
import { formatNumber } from "@/lib/client/format";
import { useApp } from "../providers";
import type { TripControls } from "./useTrip";

interface BannerProps {
  journey: Journey;
  trip: TripControls;
  stopName: (id: string) => string;
}

/** Start button when idle; a live instruction bar above the bottom nav while a trip is running. */
export function TripBanner({ journey, trip, stopName }: BannerProps) {
  const { t, pick, locale } = useApp();
  const fill = (template: string, values: Record<string, string>) =>
    Object.entries(values).reduce((s, [k, v]) => s.replace(`{${k}}`, v), template);

  if (!trip.active) {
    return (
      <div className="mt-4">
        <button onClick={trip.start} className="btn-primary w-full">
          <Navigation size={18} />
          {t("startTrip")}
        </button>
        <p className="mt-1.5 text-center text-xs text-muted">{trip.error === "denied" ? t("locationDenied") : t("tripHint")}</p>
      </div>
    );
  }

  const s = trip.status;
  const leg = s && !s.done ? journey.legs[s.activeLeg] : null;
  const targetName = s?.target ? (s.target.stopId ? stopName(s.target.stopId) : t("arrive")) : "";
  let line = t("tripLocating");
  let urgent = false;
  if (s?.done) line = t("tripArrived");
  else if (s && leg?.kind === "walk") line = `${t("stepWalkTo")} ${targetName}`;
  else if (s && leg?.kind === "ride" && s.getOffNext) {
    line = fill(t("tripGetOffNext"), { stop: targetName });
    urgent = true;
  } else if (s && leg?.kind === "ride") {
    line = fill(t("tripStopsLeft"), { n: formatNumber(s.stopsLeft, locale), stop: stopName(leg.stopIds[leg.stopIds.length - 1]), line: pick(leg.routeNameEn, leg.routeNameAr) });
  }

  return (
    <div
      role="status"
      aria-live="assertive"
      className={`fixed inset-x-0 bottom-[calc(68px+var(--safe-bottom))] z-[800] mx-auto flex max-w-xl items-center gap-3 px-4 py-3 text-white shadow-[0_-4px_16px_rgba(0,0,0,0.15)] ${urgent ? "animate-pulse bg-accent" : s?.done ? "bg-emerald-600" : "bg-primary"}`}
    >
      {urgent ? <BellRing size={22} className="shrink-0" /> : s?.done ? <Flag size={22} className="shrink-0" /> : <Navigation size={22} className="shrink-0" />}
      <p className="flex-1 text-sm font-semibold leading-snug">{line}</p>
      <button onClick={trip.stop} className="flex shrink-0 items-center gap-1 rounded-full bg-white/20 px-3 py-1.5 text-xs font-semibold hover:bg-white/30">
        <Square size={12} />
        {t("endTrip")}
      </button>
    </div>
  );
}

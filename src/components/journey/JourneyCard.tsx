"use client";

import { AlertTriangle, ChevronLeft, ChevronRight, Footprints, Repeat } from "lucide-react";
import type { Badge, Journey, RideLeg } from "@/lib/routing/types";
import { formatClock, formatDistance, formatJourneyFare, formatMinutes, formatNumber } from "@/lib/client/format";
import { ConfidenceChip } from "../ConfidenceChip";
import { ModeIcon } from "../ModeIcon";
import { useApp } from "../providers";

const BADGE_STYLE: Record<Badge, string> = {
  recommended: "bg-primary text-white",
  fastest: "bg-sky-100 text-sky-800",
  cheapest: "bg-emerald-100 text-emerald-800",
  fewestTransfers: "bg-violet-100 text-violet-800",
  leastWalking: "bg-amber-100 text-amber-800",
};
const LIGHT_BG_THRESHOLD = 0.6;

/** Dark text on light line colours (e.g. Line 2 yellow), white otherwise. */
function textOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const luminance = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return luminance > LIGHT_BG_THRESHOLD ? "#14212e" : "#ffffff";
}

const CONVENIENCE_STYLE = { easy: "text-emerald-700", moderate: "text-amber-700", hard: "text-rose-700" };

function LegStrip({ journey }: { journey: Journey }) {
  const { locale, t } = useApp();
  const Arrow = locale === "ar" ? ChevronLeft : ChevronRight;
  return (
    <div className="flex flex-wrap items-center gap-1">
      {journey.legs.map((leg, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <Arrow size={14} className="text-slate-300" />}
          {leg.kind === "walk" ? (
            <span className="flex items-center gap-0.5 text-xs text-muted">
              <Footprints size={14} />
              {formatNumber(Math.max(1, Math.round(leg.minutes)), locale)}
            </span>
          ) : (
            <span className="chip" style={{ background: (leg as RideLeg).color, color: textOn((leg as RideLeg).color) }}>
              <ModeIcon mode={leg.mode} size={13} color={textOn((leg as RideLeg).color)} />
              {leg.mode === "metro" ? (leg.ref ?? t("metro")) : t(leg.mode)}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}

export function JourneyCard({ journey, onSelect }: { journey: Journey; onSelect: () => void }) {
  const { t, locale } = useApp();
  const fareText = formatJourneyFare(journey.totalFare, journey.fareComplete, locale, { partial: t("partialFare"), unknown: t("fareUnknown") });
  return (
    <button onClick={onSelect} className="card block w-full p-4 text-start transition hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-primary">
      {journey.badges.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {journey.badges.map((b) => (
            <span key={b} className={`chip ${BADGE_STYLE[b]}`}>{t(b)}</span>
          ))}
        </div>
      )}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-2xl font-bold leading-none">{formatMinutes(journey.totalMinutes, locale)}</p>
          {journey.timing && (
            <p className="mt-1 text-xs font-medium tabular-nums text-muted" dir="ltr">
              {formatClock(journey.timing.departMinute, locale)} → {formatClock(journey.timing.arriveMinute, locale)}
            </p>
          )}
          <p className={`mt-1 text-xs font-semibold ${CONVENIENCE_STYLE[journey.convenience]}`}>{t(journey.convenience)}</p>
        </div>
        <div className="text-end">
          <p className={`font-bold leading-tight text-primary ${journey.fareComplete ? "text-xl" : "max-w-40 text-base"}`}>{fareText}</p>
          <p className="mt-1 text-[11px] text-muted">{t("totalFare")}</p>
        </div>
      </div>
      <div className="mt-3"><LegStrip journey={journey} /></div>
      {journey.timing?.warning && (
        <p className={`mt-2 flex items-center gap-1.5 text-xs font-medium ${journey.timing.warning === "closed" ? "text-rose-700" : "text-amber-800"}`}>
          <AlertTriangle size={13} />
          {t(journey.timing.warning === "closed" ? "closedWarning" : "lateNightWarning")}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
        <span className="flex items-center gap-1">
          <Repeat size={13} />
          {journey.transfers === 0 ? t("direct") : `${formatNumber(journey.transfers, locale)} ${journey.transfers === 1 ? t("transfer") : t("transfers")}`}
        </span>
        <span className="flex items-center gap-1">
          <Footprints size={13} />
          {formatDistance(journey.walkMeters, locale)}
        </span>
        <ConfidenceChip level={journey.confidence} />
      </div>
    </button>
  );
}

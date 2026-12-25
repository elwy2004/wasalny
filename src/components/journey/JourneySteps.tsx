"use client";

import Link from "next/link";
import { useState } from "react";
import { Accessibility, ChevronDown, Clock, Footprints, MessageSquareText, Ticket, Users } from "lucide-react";
import type { JourneyTiming, Leg, LegTiming, Place, RideLeg, ServiceWarning, WalkLeg } from "@/lib/routing/types";
import type { StopInfo } from "@/lib/client/storage";
import { formatClock, formatDistance, formatFare, formatMinutes, formatNumber } from "@/lib/client/format";
import type { LiveStatus } from "@/lib/live";
import { ConfidenceChip } from "../ConfidenceChip";
import { DriverCard } from "./DriverCard";
import { LiveLine } from "./LiveLine";
import { ModeIcon, MODE_COLORS } from "../ModeIcon";
import { useApp } from "../providers";

const LONG_WALK_M = 1500;

interface StepsProps {
  legs: readonly Leg[];
  stops: Record<string, StopInfo>;
  from: Place;
  to: Place;
  timing?: JourneyTiming | null;
  /** Index of the leg the rider is on during live trip mode. */
  activeLeg?: number | null;
  /** Recent rider reports; when given, each ride step shows them and offers report buttons. */
  live?: readonly LiveStatus[];
  onLiveReported?: () => void;
}

export function ServiceWarningNote({ warning }: { warning: ServiceWarning }) {
  const { t } = useApp();
  const cls = warning === "closed" ? "bg-rose-50 text-rose-800 ring-rose-200" : "bg-amber-50 text-amber-900 ring-amber-200";
  return <p className={`mt-1.5 rounded-lg px-2 py-1 text-xs ring-1 ${cls}`}>{t(warning === "closed" ? "closedWarning" : "lateNightWarning")}</p>;
}

function ClockTag({ minute }: { minute: number | null | undefined }) {
  const { locale } = useApp();
  if (minute === null || minute === undefined) return null;
  return <span className="ms-auto shrink-0 text-xs font-semibold tabular-nums text-muted">{formatClock(minute, locale)}</span>;
}

function useStopName(stops: Record<string, StopInfo>) {
  const { pick } = useApp();
  return (id: string) => {
    const s = stops[id];
    return s ? pick(s.nameEn, s.nameAr) : id;
  };
}

function WalkStep({ leg, isLast, stops }: { leg: WalkLeg; isLast: boolean; stops: Record<string, StopInfo> }) {
  const { t, locale } = useApp();
  const stopName = useStopName(stops);
  const target = isLast ? t("stepWalkToDest") : `${t("stepWalkTo")} ${leg.to.stopId ? stopName(leg.to.stopId) : leg.to.name}`;
  return (
    <div className="pb-5">
      <p className="font-semibold">{target}</p>
      <p className="mt-0.5 text-sm text-muted">
        {formatMinutes(leg.minutes, locale)} · {formatDistance(leg.meters, locale)}
      </p>
      {leg.meters > LONG_WALK_M && <p className="mt-1.5 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-800">{t("longWalkHint")}</p>}
    </div>
  );
}

interface RideStepProps {
  leg: RideLeg;
  stops: Record<string, StopInfo>;
  timing?: LegTiming;
  live?: readonly LiveStatus[];
  onLiveReported?: () => void;
}

function RideStep({ leg, stops, timing, live, onLiveReported }: RideStepProps) {
  const { t, locale, pick } = useApp();
  const stopName = useStopName(stops);
  const [expanded, setExpanded] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const first = leg.stopIds[0];
  const last = leg.stopIds[leg.stopIds.length - 1];
  const middle = leg.stopIds.slice(1, -1);

  return (
    <div className="pb-5">
      <p className="font-semibold">
        {t("stepTake")} <span style={{ color: leg.color }}>{pick(leg.routeNameEn, leg.routeNameAr)}</span>
      </p>
      {leg.vehicleEn && (
        <p className="text-sm text-muted">
          {t("vehicle")}: <span className="font-medium text-ink">{pick(leg.vehicleEn, leg.vehicleAr ?? leg.vehicleEn)}</span>
          {leg.ref && <span dir="ltr"> · {leg.ref}</span>}
        </p>
      )}
      {timing?.warning && <ServiceWarningNote warning={timing.warning} />}
      <p className="text-sm text-muted">
        {t("stepTowards")} <span className="font-medium text-ink">{stopName(leg.towardsStopId)}</span>
      </p>

      <div className="mt-2.5 rounded-xl bg-bg-soft p-3 text-sm">
        <p><span className="text-muted">{t("stepBoardAt")}:</span> <span className="font-semibold">{stopName(first)}</span></p>
        {middle.length > 0 && (
          <button onClick={() => setExpanded((e) => !e)} className="my-1 flex items-center gap-1 text-xs font-medium text-primary" aria-expanded={expanded}>
            <ChevronDown size={14} className={`transition ${expanded ? "rotate-180" : ""}`} />
            {formatNumber(leg.hops, locale)} {t("stops")} · {formatMinutes(leg.minutes, locale)}
          </button>
        )}
        {expanded && (
          <ol className="mb-1 ms-1.5 border-s-2 border-dashed ps-3 text-xs text-muted" style={{ borderColor: leg.color }}>
            {middle.map((id) => <li key={id} className="py-0.5">{stopName(id)}</li>)}
          </ol>
        )}
        <p><span className="text-muted">{t("stepGetOff")}:</span> <span className="font-semibold">{stopName(last)}</span></p>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
        <span className="flex items-center gap-1">
          <Ticket size={13} />
          {leg.fareNote === "included" ? t("included") : leg.fare === null ? `${t("fareUnknown")}. ${t("fareAskDriver")}` : `${t("ticket")}: ${formatFare(leg.fare, locale)}`}
          {leg.fare === null && (
            <Link href={`/report?kind=fare_update&route=${encodeURIComponent(leg.routeId)}`} className="font-medium text-primary underline">
              {t("reportFare")}
            </Link>
          )}
        </span>
        <span className="flex items-center gap-1"><Clock size={13} />~{formatMinutes(leg.waitMin, locale)} {t("wait")}</span>
        <ConfidenceChip level={leg.confidence} />
      </div>
      {leg.fare !== null && leg.fareVerification && leg.fareVerification !== leg.confidence && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">{t("fareConfidence")}: <ConfidenceChip level={leg.fareVerification} /></p>
      )}
      <div className="mt-1.5 space-y-1 text-xs text-muted">
        {leg.womenOnlyCar && <p className="flex items-center gap-1"><Users size={13} />{t("womenCar")}</p>}
        <p className="flex items-center gap-1"><Accessibility size={13} />{t("wheelchairUnknown")}</p>
        {leg.operatingHours && <p className="flex items-center gap-1"><Clock size={13} />{t("hours")}: {leg.operatingHours} ({t("estimated")})</p>}
      </div>
      {leg.mode !== "metro" && leg.mode !== "monorail" && (
        <button type="button" onClick={() => setShowCard(true)} className="btn-ghost mt-2.5 w-full"><MessageSquareText size={16} />{t("showDriver")}</button>
      )}
      {showCard && <DriverCard leg={leg} stops={stops} onClose={() => setShowCard(false)} />}
      {live && onLiveReported && <LiveLine routeId={leg.routeId} statuses={live} onReported={onLiveReported} />}
    </div>
  );
}

export function JourneySteps({ legs, stops, from, to, timing, activeLeg, live, onLiveReported }: StepsProps) {
  const { t } = useApp();
  return (
    <ol className="relative">
      <li className="flex gap-3">
        <span className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full border-[3px] border-primary bg-surface" />
        <p className="flex flex-1 gap-2 pb-5 font-semibold">{t("start")}: <span className="font-normal">{from.name}</span><ClockTag minute={timing?.departMinute} /></p>
      </li>
      {legs.map((leg, i) => {
        const color = leg.kind === "walk" ? MODE_COLORS.walk : leg.color;
        return (
          <li key={i} className={`flex gap-3 ${activeLeg === i ? "-mx-2 rounded-xl bg-primary/5 px-2 ring-2 ring-primary/30" : ""}`} aria-current={activeLeg === i ? "step" : undefined}>
            <div className="flex flex-col items-center">
              {leg.kind === "walk" ? <Footprints size={18} color={color} /> : <ModeIcon mode={leg.mode} size={18} color={color} />}
              <span className={`mt-1 w-1 flex-1 rounded ${leg.kind === "walk" ? "border-s-2 border-dotted" : ""}`} style={leg.kind === "walk" ? { borderColor: color } : { background: color }} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex"><ClockTag minute={timing?.legs[i]?.boardMinute ?? timing?.legs[i]?.startMinute} /></div>
              {leg.kind === "walk" ? <WalkStep leg={leg} isLast={i === legs.length - 1} stops={stops} /> : <RideStep leg={leg} stops={stops} timing={timing?.legs[i]} live={live} onLiveReported={onLiveReported} />}
            </div>
          </li>
        );
      })}
      <li className="flex gap-3">
        <span className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full bg-accent ring-4 ring-accent/25" />
        <p className="flex flex-1 gap-2 font-semibold">{t("arrive")}: <span className="font-normal">{to.name}</span><ClockTag minute={timing?.arriveMinute} /></p>
      </li>
    </ol>
  );
}

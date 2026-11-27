import type { JourneyTiming, Leg, LegTiming, ServiceWarning } from "./types";

export const MINUTES_PER_DAY = 1440;
/** Before this time of night, lines without published hours may not be running. */
const LATE_NIGHT_END = 5 * 60 + 30;
const HOURS_PATTERN = /^(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})$/;

export interface ServiceHours {
  open: number;
  close: number;
}

/** "05:00–00:00" → { open: 300, close: 1440 }. Returns null for anything it can't read. */
export function parseHours(text: string | null): ServiceHours | null {
  const m = text?.trim().match(HOURS_PATTERN);
  if (!m) return null;
  const open = Number(m[1]) * 60 + Number(m[2]);
  const closeRaw = Number(m[3]) * 60 + Number(m[4]);
  if (open >= MINUTES_PER_DAY || closeRaw > MINUTES_PER_DAY) return null;
  // A close of 00:00 means midnight at the end of the service day.
  return { open, close: closeRaw === 0 ? MINUTES_PER_DAY : closeRaw };
}

export function isRunning(hours: ServiceHours, minute: number): boolean {
  const m = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  if (hours.close > hours.open) return m >= hours.open && m < hours.close;
  return m >= hours.open || m < hours.close; // service runs past midnight
}

function legWarning(operatingHours: string | null, boardMinute: number): ServiceWarning | null {
  const hours = parseHours(operatingHours);
  if (hours) return isRunning(hours, boardMinute) ? null : "closed";
  return boardMinute % MINUTES_PER_DAY < LATE_NIGHT_END ? "lateNightUnknown" : null;
}

const SEVERITY: Record<ServiceWarning, number> = { lateNightUnknown: 1, closed: 2 };

/** Walks the legs from a departure minute, giving clock times and service warnings per leg. */
export function computeTiming(legs: readonly Leg[], departMinute: number): JourneyTiming {
  let clock = departMinute;
  const timed: LegTiming[] = legs.map((leg) => {
    const startMinute = clock;
    if (leg.kind === "walk") {
      clock += leg.minutes;
      return { startMinute, boardMinute: null, endMinute: clock, warning: null };
    }
    const boardMinute = clock + leg.waitMin;
    clock = boardMinute + leg.minutes;
    return { startMinute, boardMinute, endMinute: clock, warning: legWarning(leg.operatingHours, boardMinute) };
  });
  const warning = timed.reduce<ServiceWarning | null>(
    (worst, t) => (t.warning && (!worst || SEVERITY[t.warning] > SEVERITY[worst]) ? t.warning : worst),
    null,
  );
  return { departMinute, arriveMinute: Math.round(clock), legs: timed, warning };
}

import { API_BASE } from "@/lib/client/api";
import { isApp } from "@/lib/client/native";
import type { Mode, Place } from "@/lib/routing/types";
import { planOffline, searchStationsOffline, type OfflineRail } from "./rail";

const KEY = "wasalny:rail";
const REFRESH_MS = 24 * 3_600_000;
let current: OfflineRail | null = null;

function stored(): OfflineRail | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") as OfflineRail | null;
  } catch {
    return null;
  }
}

/** Saved copy first; the store apps also ship one, so the very first launch works offline too. */
async function getRail(): Promise<OfflineRail | null> {
  current ??= stored();
  if (!current && isApp()) current = await fetch("/offline-rail.json").then((r) => r.json() as Promise<OfflineRail>).catch(() => null);
  return current;
}

/** Keeps the on-device metro data fresh; at most one small download a day. */
export async function refreshRail(): Promise<void> {
  const saved = stored();
  if (saved && Date.now() - Date.parse(saved.savedAt) < REFRESH_MS) return;
  try {
    const res = (await (await fetch(`${API_BASE}/api/offline/rail`)).json()) as { success: boolean; data?: OfflineRail };
    if (!res.success || !res.data) return;
    current = res.data;
    localStorage.setItem(KEY, JSON.stringify(res.data));
  } catch {
    // Offline or storage full: keep whatever copy we have.
  }
}

interface PlanBody {
  from: Place;
  to: Place;
  modes?: Mode[];
  budget?: number;
  womenCarOnly?: boolean;
  departMinute?: number;
  arriveByMinute?: number;
}

export function cairoMinuteNow(): number {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()).split(":").map(Number);
  return h * 60 + m;
}

/** Returns null when the request can't be answered from the device. */
export async function answerOffline(url: string, body: unknown): Promise<unknown> {
  const path = url.split("?")[0];
  if (path !== "/api/plan" && path !== "/api/places") return null;
  const rail = await getRail();
  if (!rail) return null;
  if (path === "/api/places") return searchStationsOffline(rail, new URLSearchParams(url.split("?")[1]).get("q") ?? "");
  const b = body as PlanBody;
  return planOffline(rail, b.from, b.to, {
    modes: b.modes, maxBudget: b.budget, womenCarOnly: b.womenCarOnly,
    departMinute: b.departMinute ?? cairoMinuteNow(), arriveByMinute: b.arriveByMinute,
  });
}

import type { Journey, Place } from "@/lib/routing/types";

/**
 * Per-device conveniences only (recent searches, offline copies).
 * Storage can be unavailable (private mode), so every access is guarded.
 */
const RECENT_KEY = "wasalny:recent";
const OFFLINE_KEY = "wasalny:offline";
const CURRENT_KEY = "wasalny:current";
const MAX_RECENT = 8;
const MAX_OFFLINE = 20;

export interface StopInfo {
  nameEn: string;
  nameAr: string;
  lat: number;
  lng: number;
  wheelchair: string;
  isDemo: boolean;
}

export interface SavedJourney {
  key: string;
  from: Place;
  to: Place;
  journey: Journey;
  stops: Record<string, StopInfo>;
  savedAt: string;
}

function read<T>(key: string, store: () => Storage, fallback: T): T {
  try {
    const raw = store().getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, store: () => Storage, value: unknown): void {
  try {
    store().setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: these are conveniences, safe to skip.
  }
}

const local = () => window.localStorage;
const session = () => window.sessionStorage;

export interface RecentSearch {
  from: Place;
  to: Place;
}

export const getRecent = (): RecentSearch[] => read<RecentSearch[]>(RECENT_KEY, local, []);

export function addRecent(entry: RecentSearch): void {
  const same = (a: Place, b: Place) => a.name === b.name;
  const rest = getRecent().filter((r) => !(same(r.from, entry.from) && same(r.to, entry.to)));
  write(RECENT_KEY, local, [entry, ...rest].slice(0, MAX_RECENT));
}

export const getOffline = (): SavedJourney[] => read<SavedJourney[]>(OFFLINE_KEY, local, []);

export function saveOffline(entry: Omit<SavedJourney, "key" | "savedAt">): void {
  const key = `${entry.from.name}|${entry.to.name}|${entry.journey.id}`;
  const rest = getOffline().filter((s) => s.key !== key);
  write(OFFLINE_KEY, local, [{ ...entry, key, savedAt: new Date().toISOString() }, ...rest].slice(0, MAX_OFFLINE));
}

export function removeOffline(key: string): void {
  write(OFFLINE_KEY, local, getOffline().filter((s) => s.key !== key));
}

export const getCurrentJourney = (): SavedJourney | null => read<SavedJourney | null>(CURRENT_KEY, session, null);
export const setCurrentJourney = (entry: Omit<SavedJourney, "key" | "savedAt">): void =>
  write(CURRENT_KEY, session, { ...entry, key: "current", savedAt: new Date().toISOString() });

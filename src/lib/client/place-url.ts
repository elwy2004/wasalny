import type { Place } from "@/lib/routing/types";

const COORD_DECIMALS = 5;

export function encodePlace(p: Place): string {
  return `${p.lat.toFixed(COORD_DECIMALS)},${p.lng.toFixed(COORD_DECIMALS)},${p.name}`;
}

export function decodePlace(raw: string | null): Place | null {
  if (!raw) return null;
  const [lat, lng, ...name] = raw.split(",");
  const p = { lat: Number(lat), lng: Number(lng), name: name.join(",").trim() };
  return Number.isFinite(p.lat) && Number.isFinite(p.lng) && p.name ? p : null;
}

export function planUrl(from: Place, to: Place, extra?: Record<string, string>): string {
  const params = new URLSearchParams({ from: encodePlace(from), to: encodePlace(to), ...extra });
  return `/plan?${params.toString()}`;
}

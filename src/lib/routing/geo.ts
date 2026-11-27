import type { LatLng } from "./types";

const EARTH_RADIUS_M = 6_371_000;
/** Streets are not straight lines; inflate crow-flies distance. */
export const WALK_DETOUR_FACTOR = 1.25;
export const ROAD_DETOUR_FACTOR = 1.3;
export const WALK_SPEED_KMH = 4.5;

const toRad = (deg: number): number => (deg * Math.PI) / 180;

export function haversineM(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function walkMeters(a: LatLng, b: LatLng): number {
  return Math.round(haversineM(a, b) * WALK_DETOUR_FACTOR);
}

export function walkMinutes(meters: number): number {
  return (meters / 1000 / WALK_SPEED_KMH) * 60;
}

export function travelMinutes(meters: number, speedKmh: number): number {
  return (meters / 1000 / speedKmh) * 60;
}

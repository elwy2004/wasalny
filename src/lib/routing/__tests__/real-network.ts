import metro from "../../../../data/metro.json";
import monorail from "../../../../data/monorail.json";
import tfc from "../../../../data/tfc-gtfs.json";
import { buildNetwork } from "../network";
import { waitForHeadway } from "../waits";
import type { FareRule, Network, NetRoute, NetStop } from "../types";
import { METRO_FARE } from "./fixtures";

/**
 * The production network rebuilt from the data files (no database): metro, monorail
 * and every surveyed bus/microbus route with its headway windows. Used for
 * regression and performance tests.
 */
export function realNetwork(): Network {
  const stops: NetStop[] = [
    ...metro.stations.map((s) => ({ id: s.id, nameEn: s.en, nameAr: s.ar, lat: s.lat, lng: s.lng, isDemo: false, wheelchair: "unknown" as const })),
    ...monorail.stops.map((s) => ({ id: s.id, nameEn: s.en, nameAr: s.ar, lat: s.lat, lng: s.lng, isDemo: false, wheelchair: "unknown" as const })),
    ...tfc.stops.map((s) => ({ id: s.id, nameEn: s.en, nameAr: s.ar, lat: s.lat, lng: s.lng, isDemo: false, wheelchair: "unknown" as const })),
  ];
  const base = { isDemo: false, womenOnlyCar: false, operatingHours: null, vehicleEn: null, vehicleAr: null, verification: "verified" as const };
  const routes: NetRoute[] = [
    ...metro.lines.map((l): NetRoute => ({
      ...base, id: l.id, mode: "metro", ref: l.id.replace(/[AB]$/, ""), nameEn: l.en, nameAr: l.ar, color: l.color, fareGroup: "metro",
      stops: l.stops, speedKmh: 36, waitMin: waitForHeadway(5), oneWay: false, womenOnlyCar: true, operatingHours: "05:15–23:40",
    })),
    {
      ...base, id: "MR", mode: "monorail", ref: "MR", nameEn: "East Nile Monorail", nameAr: "مونوريل", color: "#C0392B", fareGroup: "monorail",
      stops: monorail.stops.map((s) => s.id), speedKmh: 45, waitMin: 10, oneWay: false, operatingHours: "06:00–19:50",
    },
    ...tfc.routes.map((r): NetRoute => {
      const avg = r.headways.length ? r.headways.reduce((s, w) => s + w.headwayMin, 0) / r.headways.length : null;
      return {
        ...base, id: r.id, mode: r.mode as NetRoute["mode"], ref: r.ref, nameEn: r.en, nameAr: r.ar, color: r.mode === "bus" ? "#2E9E6A" : "#FF9F43",
        fareGroup: r.id, stops: r.stops, speedKmh: r.speedKmh ?? (r.mode === "bus" ? 16 : 22), waitMin: avg ? waitForHeadway(avg) : 7,
        oneWay: true, verification: "unverified", headways: r.headways.map((w) => ({ start: w.start, end: w.end, headwayMin: w.headwayMin })),
      };
    }),
  ];
  const flat = (group: string, fare: number): FareRule => ({ ...METRO_FARE, group, type: "flat", bands: [], flatFare: fare, verification: "estimated" });
  const fares: FareRule[] = [
    METRO_FARE,
    { ...METRO_FARE, group: "monorail", bands: [{ maxStops: 5, fare: 20 }, { maxStops: 10, fare: 40 }, { maxStops: 15, fare: 55 }, { maxStops: 21, fare: 80 }] },
    ...tfc.routes.filter((r) => r.agency === "CTA").map((r) => flat(r.id, 13)),
    ...tfc.routes.filter((r) => r.agency === "CTA_M").map((r) => flat(r.id, 19)),
  ];
  return buildNetwork({ stops, routes, fares });
}

/** Representative trips across Greater Cairo: [name, from, to, departMinute]. */
export const BENCH_TRIPS: readonly [string, { lat: number; lng: number }, { lat: number; lng: number }, number][] = [
  ["New Cairo → Tahrir", { lat: 30.0216, lng: 31.4797 }, { lat: 30.0444, lng: 31.2357 }, 480],
  ["Nasr City → Justice City", { lat: 30.059, lng: 31.338 }, { lat: 30.006, lng: 31.77 }, 600],
  ["Maadi → Heliopolis", { lat: 29.9602, lng: 31.2569 }, { lat: 30.0911, lng: 31.322 }, 600],
  ["Giza Square → Pyramids", { lat: 30.0108, lng: 31.2073 }, { lat: 29.9792, lng: 31.1342 }, 600],
  ["Shubra → Helwan", { lat: 30.08, lng: 31.245 }, { lat: 29.8489, lng: 31.3342 }, 1020],
  ["Sheikh Zayed → Abbassia", { lat: 30.0295, lng: 31.024 }, { lat: 30.07, lng: 31.2815 }, 450],
  ["Obour → Dokki", { lat: 30.228, lng: 31.479 }, { lat: 30.0382, lng: 31.212 }, 900],
  ["Rehab → Cairo University", { lat: 30.0596, lng: 31.4917 }, { lat: 30.026, lng: 31.201 }, 1200],
];

import metro from "../../../../data/metro.json";
import { buildNetwork } from "../network";
import type { FareRule, NetRoute, NetStop, Network } from "../types";

export const METRO_FARE: FareRule = {
  group: "metro",
  type: "bands",
  bands: [
    { maxStops: 9, fare: 10 },
    { maxStops: 16, fare: 12 },
    { maxStops: 23, fare: 15 },
    { maxStops: 39, fare: 20 },
  ],
  flatFare: null,
  verification: "verified",
  lastVerified: "2026-11-03",
  sourceUrl: null,
  isDemo: false,
};

const stops: NetStop[] = metro.stations.map((s) => ({
  id: s.id, nameEn: s.en, nameAr: s.ar, lat: s.lat, lng: s.lng, isDemo: false, wheelchair: "unknown",
}));

const metroRoutes: NetRoute[] = metro.lines.map((l) => ({
  id: l.id, mode: "metro", ref: l.id, nameEn: l.en, nameAr: l.ar, color: l.color, fareGroup: "metro",
  stops: l.stops, speedKmh: 36, waitMin: 4, verification: "verified", isDemo: false, womenOnlyCar: true,
  operatingHours: null, oneWay: false, vehicleEn: null, vehicleAr: null,
}));

/** A made-up microbus feeding Line 1 from the east, priced flat. */
const feederStops: NetStop[] = [
  { id: "F1", nameEn: "Feeder start", nameAr: "بداية", lat: 30.02, lng: 31.48, isDemo: true, wheelchair: "unknown" },
  { id: "F2", nameEn: "Feeder end (Ramses)", nameAr: "رمسيس", lat: 30.063, lng: 31.247, isDemo: true, wheelchair: "unknown" },
];
const feeder: NetRoute = {
  id: "MB", mode: "microbus", ref: "MB", nameEn: "Feeder", nameAr: "ميكروباص", color: "#f90", fareGroup: "MB",
  stops: ["F1", "F2"], speedKmh: 22, waitMin: 7, verification: "unverified", isDemo: true, womenOnlyCar: false,
  operatingHours: null, oneWay: false, vehicleEn: "14-seat microbus", vehicleAr: "ميكروباص",
};
const feederFare: FareRule = { ...METRO_FARE, group: "MB", type: "flat", bands: [], flatFare: 20, isDemo: true, verification: "estimated" };

export const metroOnly: Network = buildNetwork({ stops, routes: metroRoutes, fares: [METRO_FARE] });
/** Same feeder, but surveyed in one direction only (towards Ramses). */
export const withOneWayFeeder: Network = buildNetwork({
  stops: [...stops, ...feederStops],
  routes: [...metroRoutes, { ...feeder, oneWay: true }],
  fares: [METRO_FARE, feederFare],
});

export const withFeeder: Network = buildNetwork({
  stops: [...stops, ...feederStops],
  routes: [...metroRoutes, feeder],
  fares: [METRO_FARE, feederFare],
});

export const stationPlace = (network: Network, nameEn: string) => {
  const s = [...network.stops.values()].find((x) => x.nameEn === nameEn);
  if (!s) throw new Error(`no station ${nameEn}`);
  return { lat: s.lat, lng: s.lng, name: s.nameEn };
};

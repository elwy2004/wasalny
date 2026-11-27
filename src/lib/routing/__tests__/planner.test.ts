import { describe, expect, test } from "vitest";
import { planJourneys } from "../planner";
import type { RideLeg } from "../types";
import { metroOnly, stationPlace, withFeeder } from "./fixtures";

const rides = (legs: readonly { kind: string }[]) => legs.filter((l): l is RideLeg => l.kind === "ride");

describe("planJourneys on the real Cairo Metro graph", () => {
  test("Sadat to Helwan is a single Line 1 ride of 18 stations costing 15 EGP", () => {
    const [best] = planJourneys(metroOnly, stationPlace(metroOnly, "Sadat"), stationPlace(metroOnly, "Helwan"));
    const legs = rides(best.legs);
    expect(legs).toHaveLength(1);
    expect(legs[0].routeId).toBe("M1");
    expect(legs[0].hops).toBe(18);
    expect(best.totalFare).toBe(15);
    expect(best.transfers).toBe(0);
  });

  test("Helwan to Shubra El-Kheima changes lines once and charges one ticket for all stations", () => {
    const journeys = planJourneys(metroOnly, stationPlace(metroOnly, "Helwan"), stationPlace(metroOnly, "Shubra El-Kheima"));
    const best = journeys.find((j) => j.badges.includes("fastest"))!;
    const legs = rides(best.legs);
    expect(legs.map((l) => l.routeId)).toEqual(["M1", "M2"]);
    const stations = legs.reduce((s, l) => s + l.hops, 0);
    expect(legs[1].fare).toBe(0);
    expect(legs[1].fareNote).toBe("included");
    expect(best.totalFare).toBe(stations > 23 ? 20 : 15);
  });

  test("Adly Mansour to Cairo University uses the Line 3 university branch", () => {
    const [best] = planJourneys(metroOnly, stationPlace(metroOnly, "Adly Mansour"), stationPlace(metroOnly, "Cairo University"));
    expect(rides(best.legs).map((l) => l.routeId)).toContain("M3B");
  });

  test("ride direction names the terminus the train is heading to", () => {
    const [best] = planJourneys(metroOnly, stationPlace(metroOnly, "Sadat"), stationPlace(metroOnly, "Helwan"));
    expect(metroOnly.stops.get(rides(best.legs)[0].towardsStopId)?.nameEn).toBe("Helwan");
  });

  test("very close points produce a walking-only journey with zero fare", () => {
    const a = { lat: 30.0444, lng: 31.2357, name: "Tahrir" };
    const b = { lat: 30.0478, lng: 31.2336, name: "Museum" };
    const [best] = planJourneys(metroOnly, a, b);
    expect(rides(best.legs)).toHaveLength(0);
    expect(best.totalFare).toBe(0);
  });
});

describe("multi-modal planning", () => {
  const from = { lat: 30.02, lng: 31.481, name: "New Cairo" };
  const to = stationPlace(withFeeder, "Sadat");

  test("combines a flat-fare microbus with a metro ticket and adds both fares", () => {
    const journeys = planJourneys(withFeeder, from, to);
    const combo = journeys.find((j) => j.modes.includes("microbus") && j.modes.includes("metro"));
    expect(combo).toBeDefined();
    const metroFare = rides(combo!.legs).filter((l) => l.mode === "metro").reduce((s, l) => s + (l.fare ?? 0), 0);
    expect(combo!.totalFare).toBe(20 + metroFare);
    expect(combo!.confidence).toBe("demo");
  });

  test("mode filter excludes microbus routes", () => {
    const journeys = planJourneys(withFeeder, from, to, { modes: ["metro"] });
    expect(journeys.every((j) => !j.modes.includes("microbus"))).toBe(true);
  });

  test("budget filter drops journeys that cost more than the budget", () => {
    const journeys = planJourneys(withFeeder, from, to, { maxBudget: 12 });
    expect(journeys.every((j) => j.totalFare !== null && j.totalFare <= 12)).toBe(true);
  });

  test("every result carries at least one badge-winner and unique ids", () => {
    const journeys = planJourneys(withFeeder, from, to);
    expect(new Set(journeys.map((j) => j.id)).size).toBe(journeys.length);
    expect(journeys.some((j) => j.badges.includes("recommended"))).toBe(true);
  });
});

describe("one-way routes and unknown fares", () => {
  test("a one-way microbus is used forwards but never ridden backwards", async () => {
    const { withOneWayFeeder } = await import("./fixtures");
    const east = { lat: 30.02, lng: 31.481, name: "New Cairo" };
    const ramses = { lat: 30.063, lng: 31.247, name: "Ramses" };
    const forwards = planJourneys(withOneWayFeeder, east, ramses);
    expect(forwards.some((j) => j.modes.includes("microbus"))).toBe(true);
    const backwards = planJourneys(withOneWayFeeder, ramses, east);
    expect(backwards.every((j) => !j.modes.includes("microbus"))).toBe(true);
  });

  test("a leg without a fare rule keeps the known total and flags it incomplete", async () => {
    const { buildNetwork } = await import("../network");
    const { METRO_FARE } = await import("./fixtures");
    const net = buildNetwork({
      stops: [...withFeeder.stops.values()],
      routes: [...withFeeder.routes.values()].map((r) => (r.id === "MB" ? { ...r, fareGroup: "NO-FARE" } : r)),
      fares: [METRO_FARE],
    });
    const combo = planJourneys(net, { lat: 30.02, lng: 31.481, name: "A" }, stationPlace(net, "Sadat"))
      .find((j) => j.modes.includes("microbus") && j.modes.includes("metro"))!;
    const metroFare = rides(combo.legs).filter((l) => l.mode === "metro").reduce((s, l) => s + (l.fare ?? 0), 0);
    expect(combo.fareComplete).toBe(false);
    expect(combo.totalFare).toBe(metroFare);
  });
});

describe("badges", () => {
  test("cheapest is never given to a journey with an unknown fare", async () => {
    const { buildNetwork } = await import("../network");
    const { METRO_FARE } = await import("./fixtures");
    const net = buildNetwork({
      stops: [...withFeeder.stops.values()],
      routes: [...withFeeder.routes.values()].map((r) => (r.id === "MB" ? { ...r, fareGroup: "NO-FARE" } : r)),
      fares: [METRO_FARE],
    });
    const journeys = planJourneys(net, { lat: 30.02, lng: 31.481, name: "A" }, stationPlace(net, "Sadat"));
    expect(journeys.filter((j) => j.badges.includes("cheapest")).every((j) => j.fareComplete)).toBe(true);
  });
});

describe("fare confidence", () => {
  test("each priced leg carries its own fare verification", () => {
    const combo = planJourneys(withFeeder, { lat: 30.02, lng: 31.481, name: "A" }, stationPlace(withFeeder, "Sadat"))
      .find((j) => j.modes.includes("microbus") && j.modes.includes("metro"))!;
    const legs = rides(combo.legs);
    expect(legs.find((l) => l.mode === "microbus")?.fareVerification).toBe("estimated");
    expect(legs.find((l) => l.mode === "metro")?.fareVerification).toBe("verified");
  });
});

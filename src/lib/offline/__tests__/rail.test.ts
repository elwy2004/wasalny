import { describe, expect, test } from "vitest";
import { metroOnly, stationPlace } from "@/lib/routing/__tests__/fixtures";
import { planJourneys } from "@/lib/routing/planner";
import { normalize, planOffline, searchStationsOffline, type OfflineRail } from "../rail";

const rail: OfflineRail = JSON.parse(JSON.stringify({
  savedAt: "2026-12-25T00:00:00.000Z",
  routes: [...metroOnly.routes.values()],
  stops: [...metroOnly.stops.values()],
  fares: [...metroOnly.fares.values()],
}));

describe("offline rail planner", () => {
  const from = stationPlace(metroOnly, "Helwan");
  const to = stationPlace(metroOnly, "Shubra El-Kheima");

  test("gives the same journeys as the server after a round trip through storage", () => {
    const offline = planOffline(rail, from, to, { departMinute: 600 });
    expect(offline.journeys).toEqual(planJourneys(metroOnly, from, to, { departMinute: 600 }));
    expect(offline.journeys.length).toBeGreaterThan(0);
  });

  test("includes the name of every stop a journey mentions", () => {
    const { journeys, stops } = planOffline(rail, from, to, {});
    for (const leg of journeys.flatMap((j) => j.legs)) {
      if (leg.kind !== "ride") continue;
      for (const id of [...leg.stopIds, leg.towardsStopId]) expect(stops[id]?.nameAr).toBeTruthy();
    }
  });

  test("offers nothing when the trip starts far from any station", () => {
    expect(planOffline(rail, { lat: 30.0216, lng: 31.4797, name: "New Cairo" }, to, {}).journeys).toEqual([]);
  });

  test("finds stations in English and in Arabic regardless of hamza or ta marbuta", () => {
    expect(searchStationsOffline(rail, "sadat")[0].nameEn).toBe("Sadat");
    expect(searchStationsOffline(rail, "العتبه")[0].nameEn).toBe("Attaba");
    expect(normalize("إمبابة")).toBe(normalize("امبابه"));
    expect(searchStationsOffline(rail, "helwan")[0].nameEn).toBe("Helwan");
    expect(searchStationsOffline(rail, " ")).toEqual([]);
  });
});

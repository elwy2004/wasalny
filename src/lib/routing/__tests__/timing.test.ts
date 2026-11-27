import { describe, expect, test } from "vitest";
import { planJourneys } from "../planner";
import { computeTiming, isRunning, parseHours } from "../timing";
import { metroOnly, stationPlace } from "./fixtures";

const at = (h: number, m = 0) => h * 60 + m;

describe("parseHours", () => {
  test("reads en dash and hyphen, treats 00:00 close as midnight", () => {
    expect(parseHours("05:00–00:00")).toEqual({ open: 300, close: 1440 });
    expect(parseHours("06:30-23:00")).toEqual({ open: 390, close: 1380 });
  });

  test("returns null for missing or free-text hours", () => {
    expect(parseHours(null)).toBeNull();
    expect(parseHours("all day")).toBeNull();
  });
});

describe("isRunning", () => {
  test("normal day service", () => {
    const hours = parseHours("05:00–00:00")!;
    expect(isRunning(hours, at(5))).toBe(true);
    expect(isRunning(hours, at(23, 59))).toBe(true);
    expect(isRunning(hours, at(2))).toBe(false);
    expect(isRunning(hours, at(24 + 6))).toBe(true); // next day
  });

  test("service that runs past midnight", () => {
    const hours = parseHours("18:00–02:00")!;
    expect(isRunning(hours, at(1))).toBe(true);
    expect(isRunning(hours, at(12))).toBe(false);
  });
});

describe("journey timing", () => {
  const metroWithHours = {
    ...metroOnly,
    routes: new Map([...metroOnly.routes].map(([id, r]) => [id, { ...r, operatingHours: "05:00–00:00" }])),
  };

  test("arrival equals departure plus total minutes, give or take rounding", () => {
    const [j] = planJourneys(metroWithHours, stationPlace(metroOnly, "Sadat"), stationPlace(metroOnly, "Helwan"), { departMinute: at(10) });
    expect(j.timing).not.toBeNull();
    expect(Math.abs(j.timing!.arriveMinute - (at(10) + j.totalMinutes))).toBeLessThanOrEqual(1);
    expect(j.timing!.warning).toBeNull();
  });

  test("metro at 02:00 is flagged closed", () => {
    const [j] = planJourneys(metroWithHours, stationPlace(metroOnly, "Sadat"), stationPlace(metroOnly, "Helwan"), { departMinute: at(2) });
    expect(j.timing!.warning).toBe("closed");
  });

  test("lines without hours only get a caution late at night", () => {
    const [j] = planJourneys(metroOnly, stationPlace(metroOnly, "Sadat"), stationPlace(metroOnly, "Helwan"), { departMinute: at(3) });
    expect(j.timing!.warning).toBe("lateNightUnknown");
    const [day] = planJourneys(metroOnly, stationPlace(metroOnly, "Sadat"), stationPlace(metroOnly, "Helwan"), { departMinute: at(14) });
    expect(day.timing!.warning).toBeNull();
  });

  test("no departure time means no timing", () => {
    const [j] = planJourneys(metroOnly, stationPlace(metroOnly, "Sadat"), stationPlace(metroOnly, "Helwan"));
    expect(j.timing).toBeNull();
  });

  test("walk-only journeys have times but no warning", () => {
    const t = computeTiming([{ kind: "walk", from: { lat: 0, lng: 0, name: "a" }, to: { lat: 0, lng: 0, name: "b" }, meters: 400, minutes: 6 }], at(3));
    expect(t).toMatchObject({ departMinute: at(3), arriveMinute: at(3, 6), warning: null });
  });
});

describe("arrive by", () => {
  test("each option arrives at (or just before) the requested time", () => {
    const journeys = planJourneys(metroOnly, stationPlace(metroOnly, "Sadat"), stationPlace(metroOnly, "Helwan"), { arriveByMinute: at(9) });
    for (const j of journeys) {
      expect(j.timing!.arriveMinute).toBeLessThanOrEqual(at(9) + 1);
      expect(j.timing!.arriveMinute).toBeGreaterThanOrEqual(at(9) - 2);
    }
  });

  test("an early arrival wraps the departure to the previous evening", () => {
    const [j] = planJourneys(metroOnly, stationPlace(metroOnly, "Sadat"), stationPlace(metroOnly, "Helwan"), { arriveByMinute: at(0, 10) });
    expect(j.timing!.departMinute).toBeGreaterThan(at(23));
  });

  test("arrive-by overrides depart-at", () => {
    const [j] = planJourneys(metroOnly, stationPlace(metroOnly, "Sadat"), stationPlace(metroOnly, "Helwan"), { departMinute: at(6), arriveByMinute: at(18) });
    expect(j.timing!.departMinute).toBeGreaterThan(at(16));
  });
});

describe("time-of-day waits", () => {
  test("the wait follows the headway window the trip starts in", async () => {
    const { networkAt } = await import("../waits");
    const m1 = metroOnly.routes.get("M1")!;
    const net = {
      ...metroOnly,
      routes: new Map([...metroOnly.routes].map(([id, r]) => [id, id === "M1" ? { ...r, headways: [{ start: at(6), end: at(10), headwayMin: 4 }, { start: at(10), end: at(23), headwayMin: 12 }] } : r])),
    };
    expect(networkAt(net, at(8)).routes.get("M1")!.waitMin).toBe(3);
    expect(networkAt(net, at(14)).routes.get("M1")!.waitMin).toBe(7);
    // Outside every window the all-day value stays.
    expect(networkAt(net, at(2)).routes.get("M1")!.waitMin).toBe(m1.waitMin);
  });

  test("planning at rush hour vs midday changes the journey's waiting time", () => {
    const net = {
      ...metroOnly,
      routes: new Map([...metroOnly.routes].map(([id, r]) => [id, { ...r, headways: [{ start: at(6), end: at(10), headwayMin: 4 }, { start: at(10), end: at(23), headwayMin: 20 }] }])),
    };
    const [rush] = planJourneys(net, stationPlace(metroOnly, "Sadat"), stationPlace(metroOnly, "Helwan"), { departMinute: at(8) });
    const [midday] = planJourneys(net, stationPlace(metroOnly, "Sadat"), stationPlace(metroOnly, "Helwan"), { departMinute: at(13) });
    expect(midday.waitMinutes).toBeGreaterThan(rush.waitMinutes);
  });
});

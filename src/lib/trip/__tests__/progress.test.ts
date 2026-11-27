import { describe as group, expect, test } from "vitest";
import { advance, buildCheckpoints, describe } from "../progress";
import type { Leg } from "@/lib/routing/types";

const P = (lat: number) => ({ lat, lng: 31.2 });
const coords: Record<string, { lat: number; lng: number }> = { A: P(30.0), B: P(30.01), C: P(30.02), D: P(30.03) };

const legs: Leg[] = [
  { kind: "walk", from: { ...P(29.995), name: "Home" }, to: { ...coords.A, name: "A", stopId: "A" }, meters: 500, minutes: 7 },
  {
    kind: "ride", routeId: "M1", mode: "metro", ref: "M1", routeNameEn: "Line 1", routeNameAr: "الخط الأول", color: "#d00",
    stopIds: ["A", "B", "C", "D"], towardsStopId: "D", hops: 3, meters: 3000, minutes: 6, waitMin: 3, fare: 10, fareNote: "ticket",
    fareVerification: "verified", confidence: "verified", womenOnlyCar: true, operatingHours: null, vehicleEn: null, vehicleAr: null,
  },
  { kind: "walk", from: { ...coords.D, name: "D", stopId: "D" }, to: { ...P(30.035), name: "Office" }, meters: 400, minutes: 6 },
];
const checkpoints = buildCheckpoints(legs, (id) => coords[id]);

group("trip progress", () => {
  test("checkpoints: walk end, stops after boarding, final walk end", () => {
    expect(checkpoints.map((c) => c.stopId ?? "end")).toEqual(["A", "B", "C", "D", "end"]);
    expect(checkpoints.filter((c) => c.isAlight).map((c) => c.stopId)).toEqual(["D"]);
  });

  test("starts on the first walk", () => {
    const s = describe({ next: 0 }, checkpoints, legs);
    expect(s).toMatchObject({ done: false, activeLeg: 0, stopsLeft: 0, getOffNext: false });
  });

  test("reaching the boarding stop moves to the ride with 3 stops left", () => {
    const p = advance({ next: 0 }, checkpoints, coords.A);
    expect(describe(p, checkpoints, legs)).toMatchObject({ activeLeg: 1, stopsLeft: 3, getOffNext: false });
  });

  test("after passing C, the next stop is the one to get off at", () => {
    const p = advance({ next: 1 }, checkpoints, coords.C);
    expect(describe(p, checkpoints, legs)).toMatchObject({ activeLeg: 1, stopsLeft: 1, getOffNext: true });
  });

  test("a missed GPS fix doesn't block progress: jumping ahead within the window works", () => {
    const p = advance({ next: 0 }, checkpoints, coords.C);
    expect(p.next).toBe(3);
  });

  test("far from everything, progress stays put", () => {
    expect(advance({ next: 2 }, checkpoints, P(31))).toEqual({ next: 2 });
  });

  test("reaching the destination finishes the trip", () => {
    const p = advance({ next: 4 }, checkpoints, P(30.035));
    expect(describe(p, checkpoints, legs).done).toBe(true);
  });
});

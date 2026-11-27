import { beforeAll, describe, expect, test } from "vitest";
import { planJourneys } from "../planner";
import type { Network } from "../types";
import { BENCH_TRIPS, realNetwork } from "./real-network";

/**
 * Freezes the planner's output on the real network for representative trips, so
 * performance work cannot silently change which journeys riders are offered.
 * If a change to the results is intended, review the diff and update the snapshot.
 */
let network: Network;
beforeAll(() => {
  network = realNetwork();
}, 60_000);

describe("planner results on the real network", () => {
  for (const [name, from, to, departMinute] of BENCH_TRIPS) {
    test(name, { timeout: 60_000 }, () => {
      const journeys = planJourneys(network, { ...from, name: "A" }, { ...to, name: "B" }, { departMinute });
      expect(
        journeys.map((j) => ({
          id: j.id,
          badges: j.badges,
          totalMinutes: j.totalMinutes,
          totalFare: j.totalFare,
          fareComplete: j.fareComplete,
          transfers: j.transfers,
          walkMeters: j.walkMeters,
          arrive: j.timing?.arriveMinute,
          warning: j.timing?.warning,
        })),
      ).toMatchSnapshot();
    });
  }
});

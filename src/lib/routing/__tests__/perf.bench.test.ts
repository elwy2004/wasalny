import { describe, expect, test } from "vitest";
import { planJourneys } from "../planner";
import { BENCH_TRIPS, realNetwork } from "./real-network";

/** Run with BENCH=1 to print timings; skipped otherwise so the normal suite stays fast. */
describe.skipIf(!process.env.BENCH)("planner performance on the real network", () => {
  test("timings", { timeout: 120_000 }, () => {
    let t = performance.now();
    const network = realNetwork();
    console.log(`build network: ${(performance.now() - t).toFixed(0)} ms (${network.stops.size} stops, ${network.routes.size} routes)`);
    for (const [name, from, to, departMinute] of BENCH_TRIPS) {
      planJourneys(network, { ...from, name: "A" }, { ...to, name: "B" }, { departMinute }); // warm-up
      t = performance.now();
      const runs = 3;
      let n = 0;
      for (let i = 0; i < runs; i += 1) n = planJourneys(network, { ...from, name: "A" }, { ...to, name: "B" }, { departMinute }).length;
      console.log(`${name.padEnd(28)} ${((performance.now() - t) / runs).toFixed(0).padStart(5)} ms  (${n} options)`);
      expect(n).toBeGreaterThan(0);
    }
  });
});

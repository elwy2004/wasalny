import { describe, expect, test } from "vitest";
import { bandFare } from "../fares";
import { METRO_FARE } from "./fixtures";

describe("bandFare", () => {
  test.each([
    [1, 10], [9, 10], [10, 12], [16, 12], [17, 15], [23, 15], [24, 20], [39, 20],
  ])("%i stations costs %i EGP", (stations, expected) => {
    expect(bandFare(METRO_FARE, stations)).toBe(expected);
  });

  test("returns null beyond the last band", () => {
    expect(bandFare(METRO_FARE, 40)).toBeNull();
  });
});

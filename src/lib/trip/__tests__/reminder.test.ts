import { expect, test } from "vitest";
import { reminderTime } from "../reminder";

const now = new Date("2026-12-25T10:00:00Z");
const minutesFromNow = (d: Date | null) => (d ? (d.getTime() - now.getTime()) / 60_000 : null);

test("reminds ten minutes before leaving", () => {
  expect(minutesFromNow(reminderTime(780, 720, now))).toBe(50);
});
test("works across midnight", () => {
  expect(minutesFromNow(reminderTime(30, 1410, now))).toBe(50);
});
test("no reminder when leaving within ten minutes or already gone", () => {
  expect(reminderTime(730, 720, now)).toBeNull();
  expect(reminderTime(715, 720, now)).toBeNull();
});

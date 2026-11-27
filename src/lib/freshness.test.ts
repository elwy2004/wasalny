import { describe, expect, test } from "vitest";
import { DATA_SOURCES, dueDate, statusOf, type DataSource } from "./freshness";

const src: DataSource = { ...DATA_SOURCES[0], checkEveryDays: 30, recheckBy: undefined };

describe("freshness", () => {
  test("due date is last check plus the interval", () => {
    expect(dueDate(src, "2026-11-11")).toBe("2026-12-11");
  });

  test("a known change date wins when it comes first", () => {
    expect(dueDate({ ...src, recheckBy: "2026-12-01" }, "2026-11-11")).toBe("2026-12-01");
  });

  test("status moves from current to due, and a probe finding overrides both", () => {
    expect(statusOf(src, "2026-11-11", "2026-11-20", false)).toBe("current");
    expect(statusOf(src, "2026-11-11", "2026-12-11", false)).toBe("due");
    expect(statusOf(src, "2026-11-11", "2026-11-20", true)).toBe("newer_available");
  });

  test("every source has a unique id and a checkable link", () => {
    expect(new Set(DATA_SOURCES.map((s) => s.id)).size).toBe(DATA_SOURCES.length);
    expect(DATA_SOURCES.every((s) => s.url.startsWith("https://"))).toBe(true);
  });
});

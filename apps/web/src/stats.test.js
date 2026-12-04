import { describe, expect, it } from "vitest";
import { countByType, weeklySeries } from "./stats.js";

const NOW = new Date("2026-12-05T12:00:00Z");
const day = 86400000;
const at = (daysAgo) => new Date(NOW.getTime() - daysAgo * day).toISOString();
const item = (type, createdDaysAgo, closedDaysAgo = null) => ({
  type,
  state: closedDaysAgo === null ? "open" : "closed",
  createdAt: at(createdDaysAgo),
  closedAt: closedDaysAgo === null ? null : at(closedDaysAgo),
});

describe("weeklySeries", () => {
  it("returns 12 weekly buckets of opened and closed, oldest first", () => {
    const series = weeklySeries([item("Bug", 1, 0.5), item("Bug", 8), item("Bug", 83), item("Bug", 85)], "All", NOW);

    expect(series).toHaveLength(12);
    expect(series[11]).toMatchObject({ opened: 1, closed: 1 });
    expect(series[10]).toMatchObject({ opened: 1, closed: 0 });
    expect(series[0]).toMatchObject({ opened: 1, closed: 0 });
    expect(series.reduce((sum, week) => sum + week.opened, 0)).toBe(3);
    expect(series[0].week < series[11].week).toBe(true);
  });

  it("counts only the requested type", () => {
    const series = weeklySeries([item("Bug", 1), item("Proposal", 1)], "Proposal", NOW);
    expect(series.reduce((sum, week) => sum + week.opened, 0)).toBe(1);
  });
});

describe("countByType", () => {
  it("splits each type into open and closed and ignores untyped issues", () => {
    const counts = countByType([item("Bug", 1), item("Bug", 2, 1), { ...item("Bug", 1), type: null }]);
    expect(counts.Bug).toEqual({ open: 1, closed: 1 });
    expect(counts.Proposal).toEqual({ open: 0, closed: 0 });
  });
});

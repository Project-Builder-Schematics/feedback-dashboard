import { ISSUE_TYPES } from "./github.js";

export const WEEKS = 12;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export const TYPE_LABELS = { Bug: "Bugs", Improvement: "Improvements", Proposal: "Proposals" };
export const TYPE_TONES = { Bug: "error", Improvement: "violet", Proposal: "success" };

export function countByType(issues) {
  return Object.fromEntries(
    ISSUE_TYPES.map((type) => {
      const typed = issues.filter((item) => item.type === type);
      const open = typed.filter((item) => item.state === "open").length;
      return [type, { open, closed: typed.length - open }];
    }),
  );
}

// Buckets are consecutive 7-day windows ending at `now`, oldest first.
export function weeklySeries(issues, type, now = new Date()) {
  const start = now.getTime() - WEEKS * WEEK_MS;
  const buckets = Array.from({ length: WEEKS }, (_, index) => ({
    week: new Date(start + index * WEEK_MS).toISOString().slice(0, 10),
    opened: 0,
    closed: 0,
  }));
  const place = (iso, key) => {
    if (!iso) return;
    const index = Math.floor((new Date(iso).getTime() - start) / WEEK_MS);
    if (index >= 0 && index < WEEKS) buckets[index][key] += 1;
  };
  for (const item of issues) {
    if (type !== "All" && item.type !== type) continue;
    place(item.createdAt, "opened");
    place(item.closedAt, "closed");
  }
  return buckets;
}

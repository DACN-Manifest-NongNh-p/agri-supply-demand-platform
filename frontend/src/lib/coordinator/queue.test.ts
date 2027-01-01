// COO-01 and COO-02: which profiles the filters keep, in what order, and how long they wait.
import { describe, expect, it } from "vitest";
import type { ProfileItem } from "@/lib/verification/types";
import { filterProfiles, nextWaiting, waitingBands, type QueueFilter } from "./queue";

const item = (id: string, submittedAt: string, rest: Partial<ProfileItem> = {}) =>
  ({ id, role: "SUPPLIER", name: `Hồ sơ ${id}`, ownerName: "Lê Văn Tám", version: "1.0", status: "PENDING_VERIFICATION", waitingHours: 1, overdue: false, submittedAt, ...rest }) as ProfileItem;

const all: QueueFilter = { role: "SUPPLIER", query: "", status: "", from: "", to: "" };
const ids = (items: ProfileItem[]) => items.map(({ id }) => id);

const items = [
  item("new", "2026-12-31T02:00:00Z"),
  item("old", "2026-12-28T18:00:00Z", { waitingHours: 80, overdue: true }),
  item("approved", "2026-12-20T02:00:00Z", { status: "VERIFIED", ownerName: "HTX Đồng Tiến" }),
  item("rejected", "2026-12-25T02:00:00Z", { status: "REJECTED" }),
  item("buyer", "2026-12-30T02:00:00Z", { role: "BUYER", waitingHours: 30 }),
];

describe("review queue", () => {
  it("puts the longest wait first, then the latest decisions", () => {
    expect(ids(filterProfiles(items, all))).toEqual(["old", "new", "rejected", "approved"]);
  });

  it("searches the profile name and the user name without accents", () => {
    expect(ids(filterProfiles(items, { ...all, query: "dong tien" }))).toEqual(["approved"]);
    expect(ids(filterProfiles(items, { ...all, query: "ho so new" }))).toEqual(["new"]);
  });

  it("filters by status and by the day of submission in Vietnam, both ends included", () => {
    expect(ids(filterProfiles(items, { ...all, status: "REJECTED" }))).toEqual(["rejected"]);
    // 18:00 UTC on the 28th is already the 29th in Vietnam.
    expect(ids(filterProfiles(items, { ...all, from: "2026-12-29", to: "2026-12-29" }))).toEqual(["old"]);
  });

  it("goes on to the next waiting profile of the same role, and round to the oldest", () => {
    expect(nextWaiting(items, items[1])?.id).toBe("new");
    expect(nextWaiting(items, items[0])?.id).toBe("old");
    expect(nextWaiting(items, items[4])).toBeUndefined();
  });

  it("counts waiting profiles by age as suppliers and buyers", () => {
    expect(waitingBands(items)).toEqual({ day: [1, 0], late: [0, 1], overdue: [1, 0] });
  });
});

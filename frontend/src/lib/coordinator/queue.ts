// The coordinator's queue of profiles: what the filters keep, how long they wait and which one comes next.
import { plain } from "@/lib/format";
import type { ProfileItem, ProfileRole } from "@/lib/verification/types";

export const waits = (item: ProfileItem) => item.status === "PENDING_VERIFICATION";

/** Days are ISO days in Vietnam; "" leaves a filter out. */
export type QueueFilter = { role: ProfileRole; query: string; status: string; from: string; to: string };

const dayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });

/** The profiles that match, those still waiting first and the oldest of them on top; then the latest decided ones. */
export function filterProfiles(items: ProfileItem[], { role, query, status, from, to }: QueueFilter) {
  const wanted = plain(query.trim());
  return items
    .filter((item) => {
      const day = dayFormat.format(new Date(item.submittedAt));
      return (
        item.role === role &&
        (!status || item.status === status) &&
        (!from || day >= from) &&
        (!to || day <= to) &&
        (plain(item.name).includes(wanted) || plain(item.ownerName).includes(wanted))
      );
    })
    .sort((a, b) => Number(waits(b)) - Number(waits(a)) || (waits(a) ? 1 : -1) * a.submittedAt.localeCompare(b.submittedAt));
}

/** The waiting profile after this one in the same queue, back to the oldest at the end. */
export function nextWaiting(items: ProfileItem[], current: ProfileItem) {
  const line = filterProfiles(items, { role: current.role, query: "", status: "PENDING_VERIFICATION", from: "", to: "" }).filter((item) => item.id !== current.id);
  return line.find((item) => item.submittedAt > current.submittedAt) ?? line[0];
}

/** Waiting profiles by age: under a day, over a day, and past the review deadline. Each has [suppliers, buyers]. */
export function waitingBands(items: ProfileItem[]) {
  const bands = { day: [0, 0], late: [0, 0], overdue: [0, 0] };
  for (const item of items.filter(waits)) {
    bands[item.overdue ? "overdue" : item.waitingHours < 24 ? "day" : "late"][item.role === "SUPPLIER" ? 0 : 1] += 1;
  }
  return bands;
}

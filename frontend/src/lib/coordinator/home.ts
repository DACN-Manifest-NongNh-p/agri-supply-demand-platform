// Figures of the coordinator's home page that come from the orders and sessions kept in this browser.
import { computeSlaAlert } from "@/lib/contract/document";
import { isOverdue, stageOf, type Fulfilment, type Stage } from "@/lib/fulfilmentStore";

/** An order still on its way that missed a review, signing or payment deadline. */
export const isLate = (record: Fulfilment, now = Date.now()) =>
  inProgress(record) && (record.obligations.some((item) => isOverdue(item, now)) || !!computeSlaAlert(record.termSheet, record.contract, now)?.overdue);

const inProgress = (record: Fulfilment) => !record.cancelled && stageOf(record) !== "COMPLETED";

const STEPS: Record<string, Stage[]> = {
  terms: ["TERM_SHEET"],
  contract: ["CONTRACT"],
  transport: ["TRANSPORT_PLAN", "IN_TRANSIT"],
  acceptance: ["ACCEPTANCE"],
  payment: ["SETTLEMENT", "PAYMENT"],
};

/** Orders in progress at each step, as [on time, late]. */
export function ordersByStep(records: Fulfilment[], now = Date.now()) {
  const open = records.filter(inProgress);
  return Object.entries(STEPS).map(([key, stages]) => {
    const here = open.filter((record) => stages.includes(stageOf(record)));
    const late = here.filter((record) => isLate(record, now)).length;
    return { key, parts: [here.length - late, late] };
  });
}

type Slot = { code: string; cutoff: number; scheduled: number };
type Ran = { code: string; status: string; buyOrders?: number; sellOrders?: number; matchedQuantity?: number };

/** One line per session of the day. An order waits for the first session still to come that closes after it was placed. */
export function sessionLines(slots: Slot[], ran: Ran[], orders: { side: "BUY" | "SELL"; at: number }[], now: number) {
  const ahead = slots.filter((slot) => slot.scheduled > now && !ran.some((session) => session.code === slot.code));
  return slots.map((slot) => {
    const session = ran.find((item) => item.code === slot.code);
    if (session) return { ...slot, state: session.status === "COMPLETED" ? ("matched" as const) : ("none" as const), buy: session.buyOrders ?? null, sell: session.sellOrders ?? null, matchedKg: session.matchedQuantity ?? null };
    if (slot.scheduled <= now) return { ...slot, state: "none" as const, buy: null, sell: null, matchedKg: null };
    const mine = orders.filter((order) => ahead.find((next) => next.cutoff > order.at)?.code === slot.code);
    const buy = mine.filter((order) => order.side === "BUY").length;
    return { ...slot, state: now < slot.cutoff ? ("open" as const) : ("closed" as const), buy, sell: mine.length - buy, matchedKg: null };
  });
}

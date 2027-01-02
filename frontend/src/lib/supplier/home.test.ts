import { describe, expect, it } from "vitest";
import type { Fulfilment } from "@/lib/fulfilmentStore";
import { homeBadges, type SupplierHomeView } from "./home";

const view = { badges: { proposalsToAnswer: 2, auctionsToAllocate: 1, contractsToAct: 3 }, transactionCodes: ["A", "B", "C", "D"] } as SupplierHomeView;
const record = (over: object) => ({ termSheet: { status: "CONFIRMED" }, contract: { status: "ACTIVE", signings: { BUYER: {}, SUPPLIER: {} }, amendments: [] }, plan: { status: "CONFIRMED" }, shipment: { status: "ARRIVED" }, obligations: [], ...over }) as unknown as Fulfilment;

describe("supplier home badges", () => {
  it("counts only what waits for the supplier, in transactions of this account", () => {
    const records = {
      A: record({ shipment: { status: "PLANNED" } }), // the supplier records the departure
      B: record({ acceptance: { status: "INSPECTED" } }), // the supplier answers the acceptance
      C: record({}), // the buyer inspects the goods
      OTHER: record({ shipment: { status: "PLANNED" } }),
    };
    expect(homeBadges(view, records)).toEqual({ ...view.badges, transport: 1, acceptance: 1, settlement: 0, orders: 5 });
  });

  it("counts a settlement neither side has confirmed", () => {
    const records = { D: record({ acceptance: { status: "CONFIRMED" }, settlement: { status: "PENDING_CONFIRMATION", adjustments: [] } }) };
    expect(homeBadges(view, records).settlement).toBe(1);
  });

  it("shows nothing before the page is loaded", () => {
    expect(homeBadges(null, { A: record({}) }).orders).toBe(0);
  });
});

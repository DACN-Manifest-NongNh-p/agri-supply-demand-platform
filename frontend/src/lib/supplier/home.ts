// The supplier's home page: what the server returns, and the counts on its apps.
import { apiJson } from "@/lib/api";
import { nextStep, stageOf, type Fulfilment, type Stage } from "@/lib/fulfilmentStore";

/** Every quantity is in kg. */
export type SupplierHomeView = {
  legalName: string | null;
  identityStatus: string;
  transactionCodes: string[];
  badges: { proposalsToAnswer: number; auctionsToAllocate: number; contractsToAct: number };
  lots: { lotId: string; productName: string; productNameVi: string | null; varietyName: string; gradeCode: string | null; availableKg: number; reservedKg: number; inTransactionKg: number }[];
  harvests: Harvest[];
  closingDemands: { code: string; productName: string; productNameVi: string | null; varietyName: string | null; requiredKg: number; deliveryLocation: string; dueAt: string }[];
  openDemands: number;
};
export type Harvest = { planId: string; productName: string; productNameVi: string | null; varietyName: string; harvestFrom: string; harvestTo: string; expectedKg: number };

export const supplierHomeApi = { get: () => apiJson<SupplierHomeView>("api/supplier/home") };

export type HomeBadges = SupplierHomeView["badges"] & { transport: number; acceptance: number; settlement: number; orders: number };

/** The supplier acts next, or both sides still have to confirm the settlement. */
function myTurn(record: Fulfilment) {
  const { settlement } = record;
  return nextStep(record).who === "SUPPLIER" || (settlement?.status === "PENDING_CONFIRMATION" && !settlement.buyerConfirmedAt && !settlement.supplierConfirmedAt);
}

/** Counts of the apps. Delivery and settlement still live in this browser, so they are counted here. */
export function homeBadges(home: SupplierHomeView | null, records: Record<string, Fulfilment>): HomeBadges {
  const server = home?.badges ?? { proposalsToAnswer: 0, auctionsToAllocate: 0, contractsToAct: 0 };
  const mine = (home?.transactionCodes ?? []).flatMap((code) => records[code] ?? []).filter(myTurn);
  const at = (...stages: Stage[]) => mine.filter((record) => stages.includes(stageOf(record))).length;
  const transport = at("TRANSPORT_PLAN", "IN_TRANSIT");
  const acceptance = at("ACCEPTANCE");
  const settlement = at("SETTLEMENT", "PAYMENT");
  return { ...server, transport, acceptance, settlement, orders: server.contractsToAct + transport + acceptance + settlement };
}

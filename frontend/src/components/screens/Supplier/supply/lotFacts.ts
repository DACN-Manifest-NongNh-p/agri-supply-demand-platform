// Facts worked out from a season plan or a supply lot (SUP-04, SUP-05). No screen here; see parts.tsx.
import { cropName, todayIso } from "@/lib/supply/labels";
import type { LotStatus, Plan, PlanStatus } from "@/lib/supply/types";
import type { Units } from "@/lib/units";
import { dataLabel, t, translated } from "@/i18n";

export type PlanStage = "GROWING" | "HARVESTING" | Exclude<PlanStatus, "ACTIVE">;

/** "Harvesting" is not stored: an active plan is harvesting from the day its harvest starts. */
export const planStage = (plan: Pick<Plan, "status" | "harvestStart">, today = todayIso()): PlanStage =>
  plan.status !== "ACTIVE" ? plan.status : plan.harvestStart <= today ? "HARVESTING" : "GROWING";

/** kg in one of the stored units of weight. */
export const KG_IN: Record<string, number> = { KG: 1, TA: 100, TAN: 1000, TON: 1000 };
export const inKg = (value: number, unit: string) => value * (KG_IN[unit] ?? 1);

const bare = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** "Xoài Cát Hòa Lộc": the produce followed by its variety, unless the variety's name already starts with it. */
export function produceName(lot: { productName: string; productNameVi: string | null; varietyName: string }) {
  const product = cropName(lot.productName, lot.productNameVi);
  const variety = dataLabel(lot.varietyName);
  return bare(variety).startsWith(bare(product)) ? variety : `${product} ${variety}`;
}

/** Published, but buyers cannot see it for now. */
export const isHidden = (lot: { status: LotStatus; offering: boolean }) => !lot.offering && (lot.status === "PUBLISHED" || lot.status === "PARTIALLY_RESERVED");

export const evidencePath = (lotId: string, evidenceId: string) => `api/supplier/lots/${lotId}/evidence/${evidenceId}/file`;

export type Stock = { available: number; reserved: number; committed: number };

/** What is left, held and sold, in kg. */
export const stockOf = (lot: { availableQuantity: number; reservedQuantity: number; inTransactionQuantity: number; quantityUnit: string }): Stock => ({
  available: inKg(lot.availableQuantity, lot.quantityUnit),
  reserved: inKg(lot.reservedQuantity, lot.quantityUnit),
  committed: inKg(lot.inTransactionQuantity, lot.quantityUnit),
});

export const STOCK_PARTS = translated(() => [
  { key: "available", label: t("supplier.lots.available"), fill: "bg-card" },
  { key: "reserved", label: t("supplier.lots.reserved"), fill: "bg-muted-foreground/35" },
  { key: "committed", label: t("supplier.lots.committed"), fill: "bg-primary" },
] as const);

export const stockLine = (stock: Stock, units: Units) => `${STOCK_PARTS.map((part) => `${part.label} ${units.number("weight", stock[part.key])}`).join(" · ")} ${units.unit.weight}`;

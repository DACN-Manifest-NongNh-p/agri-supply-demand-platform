// Labels, pill tones and formatting of the supply management pages.
import type { Tone } from "@/components/screens/Buyer/ui/parts";
import type { CultivationMethod, DeliveryMethod, EvidenceType, LotStatus, PackagingType, PlanStatus, ProductionType, Season } from "./types";

export const PLAN_STATUS_LABEL: Record<PlanStatus, string> = { ACTIVE: "Active", CLOSED: "Closed", CANCELLED: "Cancelled" };
export const PLAN_STATUS_TONE: Record<PlanStatus, Tone> = { ACTIVE: "good", CLOSED: "muted", CANCELLED: "muted" };

export const LOT_STATUS_LABEL: Record<LotStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "On offer",
  PARTIALLY_RESERVED: "Partly reserved",
  FULLY_RESERVED: "Fully reserved",
  IN_TRANSACTION: "In transaction",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};
export const LOT_STATUS_TONE: Record<LotStatus, Tone> = {
  DRAFT: "neutral",
  PUBLISHED: "info",
  PARTIALLY_RESERVED: "info",
  FULLY_RESERVED: "warn",
  IN_TRANSACTION: "good",
  COMPLETED: "good",
  CANCELLED: "muted",
  EXPIRED: "muted",
};

export const SEASON_LABEL: Record<Season, string> = {
  DONG_XUAN: "Winter–Spring",
  HE_THU: "Summer–Autumn",
  THU_DONG: "Autumn–Winter",
  MUA_KHO: "Dry season",
  MUA_MUA: "Rainy season",
  QUANH_NAM: "Year-round",
};
export const METHOD_LABEL: Record<CultivationMethod, string> = { CONVENTIONAL: "Conventional", VIETGAP: "VietGAP", GLOBALGAP: "GlobalG.A.P.", ORGANIC: "Organic" };
export const PRODUCTION_TYPE_LABEL: Record<ProductionType, string> = { OUTDOOR: "Open field", GREENHOUSE: "Greenhouse / net house", OTHER: "Other" };
export const EVIDENCE_LABEL: Record<EvidenceType, string> = {
  PRODUCT_IMAGE: "Photo of the produce",
  HARVEST_MEDIA: "Harvest photo",
  TEST_RESULT: "Test result",
  STANDARD_CERTIFICATE: "Certificate",
  OTHER: "Other",
};
export const DELIVERY_LABEL: Record<DeliveryMethod, string> = {
  SUPPLIER_DELIVERY: "Supplier delivers",
  BUYER_PICKUP: "Buyer picks up",
  THIRD_PARTY_LOGISTICS: "Agreed carrier",
};
export const PACKAGING_LABEL: Record<PackagingType, string> = { CARTON: "Cartons", CRATE: "Crates", BAG: "Bags", BASKET: "Baskets", BULK: "Bulk", OTHER: "Other" };

export const QUANTITY_EVENT_LABEL: Record<string, string> = {
  PUBLISH: "Published",
  TOTAL_CHANGED: "Total changed",
  RESERVE: "Held",
  RELEASE: "Released",
  COMMIT: "Confirmed in a transaction",
  CANCEL_TRANSACTION: "Transaction cancelled",
  COMPLETE: "Transactions completed",
};

export const options = <T extends string>(labels: Record<T, string>) => (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));

const UNIT_SYMBOL: Record<string, string> = { KG: "kg", TA: "tạ", TAN: "t" };

/** 1 250,5 kg — in the lot's own unit. */
export function qty(value: number | null | undefined, unit: string) {
  if (value === null || value === undefined) return "—";
  return `${Number(value).toLocaleString("en-GB", { maximumFractionDigits: 3 })} ${UNIT_SYMBOL[unit] ?? unit.toLowerCase()}`;
}

export const ha = (value: number | null | undefined) => (value === null || value === undefined ? "—" : `${Number(value).toLocaleString("en-GB", { maximumFractionDigits: 4 })} ha`);

export function price(value: number | null | undefined, priceUnit?: string | null) {
  if (value === null || value === undefined) return "No asking price";
  const per = priceUnit === "VND_PER_KG" || !priceUnit ? "₫/kg" : priceUnit;
  return `${Number(value).toLocaleString("en-GB")} ${per}`;
}

/** 12 Jan 2027 */
export function day(iso: string | null | undefined) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function dayRange(from: string | null | undefined, to: string | null | undefined) {
  return `${day(from)} – ${day(to)}`;
}

export function when(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** "Xoài (Mango)" when a Vietnamese name exists. */
export const cropName = (name: string, vi?: string | null) => (vi ? `${vi} (${name})` : name);

export const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

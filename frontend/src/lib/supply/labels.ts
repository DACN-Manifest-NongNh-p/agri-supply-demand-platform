// Labels, pill tones and formatting of the supply management pages.
import type { Tone } from "@/components/screens/Buyer/ui/parts";
import type { CultivationMethod, DeliveryMethod, EvidenceType, LotStatus, PackagingType, PlanStatus, ProductionType, Season } from "./types";
import { LOCALE, localizedName, t, translated } from "@/i18n";

export const PLAN_STATUS_LABEL: Record<PlanStatus, string> = translated(() => ({ ACTIVE: t("common.active"), CLOSED: t("common.closed"), CANCELLED: t("common.cancelled") }));
export const PLAN_STATUS_TONE: Record<PlanStatus, Tone> = { ACTIVE: "good", CLOSED: "muted", CANCELLED: "muted" };

export const LOT_STATUS_LABEL: Record<LotStatus, string> = translated(() => ({
  DRAFT: t("common.draft"),
  PUBLISHED: t("common.onOffer"),
  PARTIALLY_RESERVED: t("common.partlyReserved"),
  FULLY_RESERVED: t("common.fullyReserved"),
  IN_TRANSACTION: t("common.inTransaction"),
  COMPLETED: t("common.completed"),
  CANCELLED: t("common.cancelled"),
  EXPIRED: t("common.expired"),
}));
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

export const SEASON_LABEL: Record<Season, string> = translated(() => ({
  DONG_XUAN: t("common.winterSpring"),
  HE_THU: t("common.summerAutumn"),
  THU_DONG: t("common.autumnWinter"),
  MUA_KHO: t("common.drySeason"),
  MUA_MUA: t("common.rainySeason"),
  QUANH_NAM: t("common.yearRound"),
}));
export const METHOD_LABEL: Record<CultivationMethod, string> = translated(() => ({ CONVENTIONAL: t("common.conventional"), VIETGAP: t("common.vietGAP"), GLOBALGAP: t("common.globalGAP"), ORGANIC: t("common.organic") }));
export const PRODUCTION_TYPE_LABEL: Record<ProductionType, string> = translated(() => ({ OUTDOOR: t("supply.openField"), GREENHOUSE: t("supply.greenhouseNetHouse"), OTHER: t("common.other") }));
export const EVIDENCE_LABEL: Record<EvidenceType, string> = translated(() => ({
  PRODUCT_IMAGE: t("common.photoOfTheProduce"),
  HARVEST_MEDIA: t("supply.harvestPhoto"),
  TEST_RESULT: t("supply.testResult"),
  STANDARD_CERTIFICATE: t("common.certificate"),
  OTHER: t("common.other"),
}));
export const DELIVERY_LABEL: Record<DeliveryMethod, string> = translated(() => ({
  SUPPLIER_DELIVERY: t("common.supplierDelivers"),
  BUYER_PICKUP: t("common.buyerPicksUp"),
  THIRD_PARTY_LOGISTICS: t("supply.agreedCarrier"),
}));
export const PACKAGING_LABEL: Record<PackagingType, string> = translated(() => ({ CARTON: t("supply.cartons"), CRATE: t("supply.crates"), BAG: t("supply.bags"), BASKET: t("supply.baskets"), BULK: t("supply.bulk"), OTHER: t("common.other") }));

export const QUANTITY_EVENT_LABEL: Record<string, string> = translated(() => ({
  PUBLISH: t("common.published"),
  TOTAL_CHANGED: t("supply.totalChanged"),
  RESERVE: t("common.held"),
  RELEASE: t("common.released"),
  COMMIT: t("supply.confirmedInATransaction"),
  CANCEL_TRANSACTION: t("common.transactionCancelled"),
  COMPLETE: t("supply.transactionsCompleted"),
}));

export const options = <T extends string>(labels: Record<T, string>) => (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));

const UNIT_SYMBOL: Record<string, string> = translated(() => ({ KG: "kg", TA: "tạ", TON: t("supply.t"), TAN: t("supply.t") }));

/** 1 250,5 kg — in the lot's own unit. */
export function qty(value: number | null | undefined, unit: string) {
  if (value === null || value === undefined) return "—";
  return `${Number(value).toLocaleString(LOCALE, { maximumFractionDigits: 3 })} ${UNIT_SYMBOL[unit] ?? unit.toLowerCase()}`;
}

export const ha = (value: number | null | undefined) => (value === null || value === undefined ? "—" : t("supply.valueHa", { value: Number(value).toLocaleString(LOCALE, { maximumFractionDigits: 4 }) }));

export function price(value: number | null | undefined, priceUnit?: string | null) {
  if (value === null || value === undefined) return t("supply.noAskingPrice");
  const per = priceUnit === "PER_KG" || priceUnit === "VND_PER_KG" || !priceUnit ? "₫/kg" : priceUnit;
  return `${Number(value).toLocaleString(LOCALE)} ${per}`;
}

/** 12 Jan 2027 */
export function day(iso: string | null | undefined) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE, { day: "numeric", month: "short", year: "numeric" });
}

export function dayRange(from: string | null | undefined, to: string | null | undefined) {
  return `${day(from)} – ${day(to)}`;
}

export function when(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(LOCALE, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** The product's name in the current language; the catalog holds both. */
export const cropName = (name: string, vi?: string | null) => localizedName({ en: name, vi });

export const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

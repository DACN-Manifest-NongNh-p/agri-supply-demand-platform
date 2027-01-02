// Labels, status tones and formatting helpers for SRD-04 (Term Sheet & Contract).
import type { Tone } from "@/components/screens/Buyer/ui/parts";
import type {
  AmendmentStatus,
  ContractSigningStatus,
  ContractStatus,
  DeliveryMethod,
  TermSheetStatus,
  TermSheetVersionStatus,
  TransportCostBearer,
} from "./types";
import { LOCALE, t, translated } from "@/i18n";

export const TERM_SHEET_STATUS_LABEL: Record<TermSheetStatus, string> = translated(() => ({
  PENDING_SUPPLIER_INPUT: t("common.waitingForSupplier"),
  PENDING_BUYER_REVIEW: t("contract.waitingForBuyerReview"),
  REVISION_REQUESTED: t("common.revisionRequested"),
  CONFIRMED: t("common.confirmed"),
  CANCELLED: t("common.cancelled"),
}));

export const TERM_SHEET_STATUS_TONE: Record<TermSheetStatus, Tone> = {
  PENDING_SUPPLIER_INPUT: "warn",
  PENDING_BUYER_REVIEW: "info",
  REVISION_REQUESTED: "bad",
  CONFIRMED: "good",
  CANCELLED: "muted",
};

export const VERSION_STATUS_LABEL: Record<TermSheetVersionStatus, string> = translated(() => ({
  SUBMITTED: t("common.submitted"),
  SUPERSEDED: t("contract.superseded"),
  CONFIRMED: t("common.confirmed"),
}));

export const VERSION_STATUS_TONE: Record<TermSheetVersionStatus, Tone> = {
  SUBMITTED: "info",
  SUPERSEDED: "muted",
  CONFIRMED: "good",
};

export const CONTRACT_STATUS_LABEL: Record<ContractStatus, string> = translated(() => ({
  PENDING_REVIEW: t("contract.pendingConfirmation"),
  PARTIALLY_SIGNED: t("contract.partiallyConfirmed"),
  ACTIVE: t("common.active"),
  EXPIRED: t("common.expired"),
  TERMINATED: t("contract.terminated"),
  CANCELLED: t("common.cancelled"),
}));

export const CONTRACT_STATUS_TONE: Record<ContractStatus, Tone> = {
  PENDING_REVIEW: "warn",
  PARTIALLY_SIGNED: "info",
  ACTIVE: "good",
  EXPIRED: "muted",
  TERMINATED: "bad",
  CANCELLED: "muted",
};

export const SIGNING_STATUS_LABEL: Record<ContractSigningStatus, string> = translated(() => ({
  PENDING: t("contract.notYetConfirmed"),
  SIGNED: t("common.confirmed"),
  REJECTED: t("common.rejected"),
}));

export const SIGNING_STATUS_TONE: Record<ContractSigningStatus, Tone> = {
  PENDING: "warn",
  SIGNED: "good",
  REJECTED: "bad",
};

export const AMENDMENT_STATUS_LABEL: Record<AmendmentStatus, string> = translated(() => ({
  PENDING_APPROVAL: t("contract.pendingApproval"),
  APPROVED: t("common.approved"),
  REJECTED: t("common.rejected"),
  CANCELLED: t("common.cancelled"),
}));

export const AMENDMENT_STATUS_TONE: Record<AmendmentStatus, Tone> = {
  PENDING_APPROVAL: "warn",
  APPROVED: "good",
  REJECTED: "bad",
  CANCELLED: "muted",
};

export const DELIVERY_METHOD_LABEL: Record<DeliveryMethod, string> = translated(() => ({
  SUPPLIER_DELIVERY: t("common.supplierDelivers"),
  BUYER_PICKUP: t("common.buyerPicksUp"),
  THIRD_PARTY_LOGISTICS: t("contract.agreedThirdPartyCarrier"),
}));

export const COST_BEARER_LABEL: Record<TransportCostBearer, string> = translated(() => ({
  SUPPLIER: t("common.supplier"),
  BUYER: t("common.buyer"),
  SHARED: t("contract.shared"),
}));

export const REVISION_WARNING_THRESHOLD = 3;

export const kg = (value: number) => t("common.quantityInKg", { value: value.toLocaleString(LOCALE) });
export const vnd = (value: number) => `${Math.round(value).toLocaleString(LOCALE)} ₫`;
export const perKg = (value: number) => t("common.pricePerKg", { value: Math.round(value).toLocaleString(LOCALE) });

export function formatIsoDate(iso: string | undefined) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE, { day: "numeric", month: "short", year: "numeric" });
}

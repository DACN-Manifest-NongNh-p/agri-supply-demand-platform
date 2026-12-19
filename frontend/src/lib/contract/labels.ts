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

export const TERM_SHEET_STATUS_LABEL: Record<TermSheetStatus, string> = {
  PENDING_SUPPLIER_INPUT: "Waiting for supplier",
  PENDING_BUYER_REVIEW: "Waiting for buyer review",
  REVISION_REQUESTED: "Revision requested",
  CONFIRMED: "Confirmed",
  CANCELLED: "Cancelled",
};

export const TERM_SHEET_STATUS_TONE: Record<TermSheetStatus, Tone> = {
  PENDING_SUPPLIER_INPUT: "warn",
  PENDING_BUYER_REVIEW: "info",
  REVISION_REQUESTED: "bad",
  CONFIRMED: "good",
  CANCELLED: "muted",
};

export const VERSION_STATUS_LABEL: Record<TermSheetVersionStatus, string> = {
  SUBMITTED: "Submitted",
  SUPERSEDED: "Superseded",
  CONFIRMED: "Confirmed",
};

export const VERSION_STATUS_TONE: Record<TermSheetVersionStatus, Tone> = {
  SUBMITTED: "info",
  SUPERSEDED: "muted",
  CONFIRMED: "good",
};

export const CONTRACT_STATUS_LABEL: Record<ContractStatus, string> = {
  PENDING_REVIEW: "Pending confirmation",
  PARTIALLY_SIGNED: "Partially confirmed",
  ACTIVE: "Active",
  EXPIRED: "Expired",
  TERMINATED: "Terminated",
  CANCELLED: "Cancelled",
};

export const CONTRACT_STATUS_TONE: Record<ContractStatus, Tone> = {
  PENDING_REVIEW: "warn",
  PARTIALLY_SIGNED: "info",
  ACTIVE: "good",
  EXPIRED: "muted",
  TERMINATED: "bad",
  CANCELLED: "muted",
};

export const SIGNING_STATUS_LABEL: Record<ContractSigningStatus, string> = {
  PENDING: "Not yet confirmed",
  SIGNED: "Confirmed",
  REJECTED: "Rejected",
};

export const SIGNING_STATUS_TONE: Record<ContractSigningStatus, Tone> = {
  PENDING: "warn",
  SIGNED: "good",
  REJECTED: "bad",
};

export const AMENDMENT_STATUS_LABEL: Record<AmendmentStatus, string> = {
  PENDING_APPROVAL: "Pending approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export const AMENDMENT_STATUS_TONE: Record<AmendmentStatus, Tone> = {
  PENDING_APPROVAL: "warn",
  APPROVED: "good",
  REJECTED: "bad",
  CANCELLED: "muted",
};

export const DELIVERY_METHOD_LABEL: Record<DeliveryMethod, string> = {
  SUPPLIER_DELIVERY: "Supplier delivers",
  BUYER_PICKUP: "Buyer picks up",
  THIRD_PARTY_LOGISTICS: "Agreed third-party carrier",
};

export const COST_BEARER_LABEL: Record<TransportCostBearer, string> = {
  SUPPLIER: "Supplier",
  BUYER: "Buyer",
  SHARED: "Shared",
};

export const REVISION_WARNING_THRESHOLD = 3;

export const kg = (value: number) => `${value.toLocaleString("en-GB")} kg`;
export const vnd = (value: number) => `${Math.round(value).toLocaleString("en-GB")} ₫`;
export const perKg = (value: number) => `${Math.round(value).toLocaleString("en-GB")} ₫/kg`;

export function formatIsoDate(iso: string | undefined) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

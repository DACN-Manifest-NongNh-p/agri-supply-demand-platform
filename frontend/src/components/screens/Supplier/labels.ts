// Labels, pill colours and small helpers shared by the supplier pages (components live in ui.tsx).
import type { ChangeEvent } from "react";
import { ensureFulfilment, presetFor, useFulfilmentState, transactionStatus } from "@/lib/fulfilmentStore";
import type { Tone } from "../Buyer/ui/parts";
import { SELF } from "./model/store";
import type { AuctionStatus, LotStatus, MyProposal, ProposalStatus, SupplierTransaction, VerifyStatus } from "./model/types";
import { t } from "@/i18n";

export const VERIFY_LABEL: Record<VerifyStatus, string> = {
  NOT_SUBMITTED: t("common.notSubmitted"),
  PENDING_VERIFICATION: t("common.waitingForReview"),
  UNDER_REVIEW: t("common.underReview"),
  NEEDS_ADDITIONAL_INFORMATION: t("common.actionNeeded"),
  VERIFIED: t("common.verified"),
  REJECTED: t("common.rejected"),
};
export const VERIFY_TONE: Record<VerifyStatus, Tone> = { NOT_SUBMITTED: "warn", PENDING_VERIFICATION: "info", UNDER_REVIEW: "info", NEEDS_ADDITIONAL_INFORMATION: "warn", VERIFIED: "good", REJECTED: "bad" };

export const LOT_LABEL: Record<LotStatus, string> = {
  DRAFT: t("common.draft"),
  PUBLISHED: t("common.published"),
  PARTIALLY_RESERVED: t("common.partlyReserved"),
  FULLY_RESERVED: t("common.fullyReserved"),
  IN_TRANSACTION: t("common.inTransaction"),
  COMPLETED: t("common.completed"),
  CANCELLED: t("common.cancelled"),
  EXPIRED: t("common.expired"),
};
export const LOT_TONE: Record<LotStatus, Tone> = { DRAFT: "neutral", PUBLISHED: "info", PARTIALLY_RESERVED: "info", FULLY_RESERVED: "warn", IN_TRANSACTION: "good", COMPLETED: "good", CANCELLED: "muted", EXPIRED: "muted" };

export const MY_PROPOSAL_LABEL: Record<ProposalStatus, string> = { SUBMITTED: t("common.submitted"), WITHDRAWN: t("common.withdrawn"), UNDER_REVIEW: t("common.underReview"), SELECTED: t("common.selected"), NOT_SELECTED: t("common.notSelected"), INVALID: t("common.invalid") };
export const MY_PROPOSAL_TONE: Record<ProposalStatus, Tone> = { SUBMITTED: "info", WITHDRAWN: "muted", UNDER_REVIEW: "info", SELECTED: "good", NOT_SELECTED: "muted", INVALID: "bad" };

export const MY_AUCTION_LABEL: Record<AuctionStatus, string> = {
  DRAFT: t("common.draft"),
  SCHEDULED: t("common.scheduled"),
  ACTIVE: t("supplier.labels.takingBids"),
  ENDED: t("supplier.labels.endedChooseBids"),
  PENDING_CONFIRMATION: t("supplier.labels.waitingForBuyers"),
  COMPLETED: t("common.completed"),
  NO_WINNER: t("common.noWinner"),
  CANCELLED: t("common.cancelled"),
};
export const MY_AUCTION_TONE: Record<AuctionStatus, Tone> = { DRAFT: "neutral", SCHEDULED: "info", ACTIVE: "info", ENDED: "warn", PENDING_CONFIRMATION: "info", COMPLETED: "good", NO_WINNER: "muted", CANCELLED: "muted" };

/** What the proposal shows to the supplier: the award or the negotiation outranks the plain status. */
export function proposalState(proposal: MyProposal): { label: string; tone: Tone } {
  if (proposal.award?.status === "PENDING_SUPPLIER_CONFIRMATION") return { label: t("supplier.labels.awardedConfirm"), tone: "warn" };
  if (proposal.award?.status === "CONFIRMED") return { label: t("supplier.labels.awardConfirmed"), tone: "good" };
  if (proposal.award?.status === "DECLINED") return { label: t("supplier.labels.awardDeclined"), tone: "muted" };
  const round = proposal.rounds.at(-1);
  if (round?.status === "PENDING") return round.by === "BUYER" ? { label: t("supplier.labels.buyerProposedTerms"), tone: "warn" } : { label: t("supplier.common.waitingForTheBuyer"), tone: "info" };
  return { label: MY_PROPOSAL_LABEL[proposal.status], tone: MY_PROPOSAL_TONE[proposal.status] };
}

/** A transaction's status follows its term sheet, contract and fulfilment (B4–B8). */
export function useTxStatus() {
  const { records } = useFulfilmentState();
  return (tx: SupplierTransaction) => (records[tx.code] ? transactionStatus(records[tx.code]) : tx.status);
}

/** Creates the delivery and payment record of a transaction the first time it is needed. */
export const openFulfilment = (tx: SupplierTransaction) =>
  ensureFulfilment({ code: tx.code, mechanism: tx.mechanism, buyer: tx.buyer, supplier: SELF, lotCode: tx.lotCode, crop: tx.crop, variety: tx.variety, quantity: tx.quantity, price: tx.price, deliveryTerms: tx.deliveryTerms, createdAt: tx.createdAt }, "SUPPLIER", presetFor(tx.status));

export const fileName = (event: ChangeEvent<HTMLInputElement>) => event.target.files?.[0]?.name ?? "";

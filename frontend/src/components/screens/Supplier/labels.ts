// Labels, pill colours and small helpers shared by the supplier pages (components live in ui.tsx).
import type { ChangeEvent } from "react";
import { ensureFulfilment, presetFor } from "@/lib/fulfilmentStore";
import type { Tone } from "../Buyer/ui/parts";
import { SELF } from "./model/store";
import type { LotStatus, SupplierTransaction, VerifyStatus } from "./model/types";
import { t, translated } from "@/i18n";

export const VERIFY_LABEL: Record<VerifyStatus, string> = translated(() => ({
  NOT_SUBMITTED: t("common.notSubmitted"),
  PENDING_VERIFICATION: t("common.waitingForReview"),
  UNDER_REVIEW: t("common.underReview"),
  NEEDS_ADDITIONAL_INFORMATION: t("common.actionNeeded"),
  VERIFIED: t("common.verified"),
  REJECTED: t("common.rejected"),
}));
export const VERIFY_TONE: Record<VerifyStatus, Tone> = { NOT_SUBMITTED: "warn", PENDING_VERIFICATION: "info", UNDER_REVIEW: "info", NEEDS_ADDITIONAL_INFORMATION: "warn", VERIFIED: "good", REJECTED: "bad" };

export const LOT_LABEL: Record<LotStatus, string> = translated(() => ({
  DRAFT: t("common.draft"),
  PUBLISHED: t("common.published"),
  PARTIALLY_RESERVED: t("common.partlyReserved"),
  FULLY_RESERVED: t("common.fullyReserved"),
  IN_TRANSACTION: t("common.inTransaction"),
  COMPLETED: t("common.completed"),
  CANCELLED: t("common.cancelled"),
  EXPIRED: t("common.expired"),
}));
export const LOT_TONE: Record<LotStatus, Tone> = { DRAFT: "neutral", PUBLISHED: "info", PARTIALLY_RESERVED: "info", FULLY_RESERVED: "warn", IN_TRANSACTION: "good", COMPLETED: "good", CANCELLED: "muted", EXPIRED: "muted" };

/** Creates the delivery and payment record of a transaction the first time it is needed. */
export const openFulfilment = (tx: SupplierTransaction) =>
  ensureFulfilment({ code: tx.code, mechanism: tx.mechanism, buyer: tx.buyer, supplier: SELF, lotCode: tx.lotCode, crop: tx.crop, variety: tx.variety, quantity: tx.quantity, price: tx.price, deliveryTerms: tx.deliveryTerms, createdAt: tx.createdAt }, "SUPPLIER", presetFor(tx.status));

export const fileName = (event: ChangeEvent<HTMLInputElement>) => event.target.files?.[0]?.name ?? "";

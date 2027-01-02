// What the contract screens say differently to the buyer and to the supplier.
import { toast } from "sonner";
import { SELF as BUYER_SELF } from "@/components/screens/Buyer/model/store";
import { SELF as SUPPLIER_SELF } from "@/components/screens/Supplier/model/store";
import { ApiError } from "@/lib/api";
import type { PartySide } from "@/lib/contract/types";
import { t, translated } from "@/i18n";

export const SIDES = translated(() => ({
  BUYER: {
    area: "buyer",
    self: BUYER_SELF,
    states: "contract",
    otherSide: "SUPPLIER",
    otherName: t("common.supplier"),
    contact: t("contract.detail.sellerContact"),
    message: t("buyer.transactions.messageSeller"),
    confirmNote: t("contract.detail.confirmNote"),
    confirmed: t("contract.detail.confirmed"),
    waiting: t("contract.detail.waitingSeller"),
    rejectReader: t("contract.detail.rejectReader"),
    reasonSent: t("contract.detail.reasonSent"),
    amendmentHint: t("contract.amendments.hint"),
  },
  SUPPLIER: {
    area: "supplier",
    self: SUPPLIER_SELF,
    states: "supplierContract",
    otherSide: "BUYER",
    otherName: t("common.buyer"),
    contact: t("contract.detail.buyerContact"),
    message: t("buyer.transactions.messageBuyer"),
    confirmNote: t("contract.detail.confirmNoteBuyer"),
    confirmed: t("contract.detail.confirmedWaitingBuyer"),
    waiting: t("contract.detail.waitingBuyer"),
    rejectReader: t("contract.detail.rejectReaderBuyer"),
    reasonSent: t("contract.detail.reasonSentBuyer"),
    amendmentHint: t("contract.amendments.hintBuyer"),
  },
} as const satisfies Record<PartySide, object>));

/** Shows what went wrong; a state that moved on is read again. */
export function failed(error: unknown, reload: () => void) {
  toast.error(error instanceof Error ? error.message : t("controls.loadFailed"));
  if (error instanceof ApiError && error.status === 409) reload();
}

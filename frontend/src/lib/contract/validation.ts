// Pure validation rules for SRD-04 (B4-VAL04 → B4-VAL19).
import type { AdditionalTerms, Contract, TermSheet, TermSheetReviewResult } from "./types";
import { t } from "@/i18n";

export type FieldErrors = Record<string, string>;

/** Validate the 7 mandatory groups + quantitative rules of additional_terms (B4-VAL07, SRD04-D01). */
export function validateAdditionalTerms(terms: AdditionalTerms): FieldErrors {
  const errors: FieldErrors = {};

  // 1. Packaging
  if (!terms.packaging.specification.trim()) {
    errors["packaging.specification"] = t("contract.describeThePackagingSpecification");
  }
  if (!terms.packaging.material.trim()) {
    errors["packaging.material"] = t("contract.specifyPackagingMaterialEGPlastic");
  }

  // 2. Storage
  if (!terms.storage.temperature.trim()) {
    errors["storage.temperature"] = t("contract.specifyStorageTemperatureRange");
  }
  if (!terms.storage.preHandoverRequirement.trim()) {
    errors["storage.preHandoverRequirement"] = t("contract.describeStorageConditionsPriorHandover");
  }

  // 3. Transportation
  if (!terms.transportation.deliveryLocation.trim()) {
    errors["transportation.deliveryLocation"] = t("common.enterTheDeliveryLocation");
  }
  if (!terms.transportation.deliveryFrom || !terms.transportation.deliveryTo || terms.transportation.deliveryTo < terms.transportation.deliveryFrom) {
    errors["transportation.deliveryWindow"] = t("contract.deliveryEndDateMustAfterStart");
  }

  if (!terms.transportation.deliveryMethod) {
    errors["transportation.deliveryMethod"] = t("termSheet.write.chooseMethod");
  }
  if (!terms.transportation.transportCostBy) {
    errors["transportation.transportCostBy"] = t("termSheet.write.choosePayer");
  }

  // 4. Inspection
  if (!terms.inspection.method.trim()) {
    errors["inspection.method"] = t("contract.specifyTheInspectionMethod");
  }
  if (!terms.inspection.timingAndLocation.trim()) {
    errors["inspection.timingAndLocation"] = t("contract.specifyWhenWhereInspectionTakesPlace");
  }

  // 5. Acceptance
  const validCriteria = terms.acceptance.criteria.filter((item) => item.trim().length > 0);
  if (validCriteria.length === 0) {
    errors["acceptance.criteria"] = t("contract.listLeastOneAcceptanceCriterion");
  }
  const { tolerancePercent } = terms.acceptance;
  if (tolerancePercent == null || Number.isNaN(tolerancePercent) || tolerancePercent < 0 || tolerancePercent > 20) {
    errors["acceptance.tolerancePercent"] = t("contract.quantityToleranceMustBetween020");
  }
  if (!terms.acceptance.acceptanceWindow.trim()) {
    errors["acceptance.acceptanceWindow"] = t("contract.specifyTheAcceptanceTimeframe");
  }

  // 6. Rejection
  if (!terms.rejection.conditions.trim()) {
    errors["rejection.conditions"] = t("contract.stateWhenPartialFullRejectionApplies");
  }
  if (!terms.rejection.handlingProcedure.trim()) {
    errors["rejection.handlingProcedure"] = t("contract.describeHowRejectedProduceHandled");
  }

  // 7. Settlement
  if (!terms.settlement.paymentMethod.trim()) {
    errors["settlement.paymentMethod"] = t("contract.specifyThePaymentMethod");
  }
  const instalments = terms.settlement.instalments;
  const totalPercent = instalments.reduce((sum, item) => sum + (Number(item.percent) || 0), 0);
  if (instalments.length === 0 || totalPercent !== 100) {
    errors["settlement.instalments"] = t("contract.instalmentsTotalMustTotalExactly100", { totalPercent });
  } else if (instalments.some((item) => !item.label.trim() || !(item.percent > 0) || item.dueDays == null || item.dueDays < 0)) {
    errors["settlement.instalments"] = t("contract.eachInstalmentNeedsNameShare0");
  }

  return errors;
}

/** Validate Term Sheet submission by Supplier (B4-VAL05, B4-VAL07, B4-VAL08). */
export function validateTermSheetSubmit(ts: TermSheet, terms: AdditionalTerms, changeReason?: string): FieldErrors {
  if (ts.status !== "PENDING_SUPPLIER_INPUT" && ts.status !== "REVISION_REQUESTED") {
    return { form: t("contract.termSheetNotWaitingSupplierInput") };
  }
  const errors = validateAdditionalTerms(terms);
  if (ts.status === "REVISION_REQUESTED" && !changeReason?.trim()) {
    errors.changeReason = t("contract.summarizeChangedResponseBuyersRequest");
  }
  return errors;
}

/** Validate Buyer review on the latest TermSheetVersion (B4-VAL10, B4-VAL11). */
export function validateTermSheetReview(ts: TermSheet, versionId: string, result: TermSheetReviewResult, comment?: string): string | null {
  if (ts.status !== "PENDING_BUYER_REVIEW") {
    return t("contract.termSheetNotWaitingBuyerReview");
  }
  const latest = ts.versions[ts.versions.length - 1];
  if (!latest || latest.versionId !== versionId || latest.status !== "SUBMITTED") {
    return t("contract.viewingOlderVersionReloadReviewLatest");
  }
  if (result === "REVISION_REQUESTED" && !comment?.trim()) {
    return t("contract.stateNeedsRevisedBeforeSendingRequest");
  }
  return null;
}

/** Validate Contract Amendment proposal (B4-VAL19, SRD04-D08). */
export function validateAmendmentProposal(contract: Contract, description: string): string | null {
  if (contract.status !== "ACTIVE") {
    return t("contract.amendmentsOnlyProposedActiveContract");
  }
  if (contract.amendments.some((item) => item.status === "PENDING_APPROVAL")) {
    return t("contract.anotherAmendmentAlreadyPendingApproval");
  }
  if (!description.trim()) {
    return t("contract.describeProposedAmendmentReason");
  }
  return null;
}

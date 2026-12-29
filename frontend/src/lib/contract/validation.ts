// Pure validation rules for SRD-04 (B4-VAL04 → B4-VAL19).
import type { AdditionalTerms, Contract, TermSheet, TermSheetReviewResult } from "./types";

export type FieldErrors = Record<string, string>;

/** Validate the 7 mandatory groups + quantitative rules of additional_terms (B4-VAL07, SRD04-D01). */
export function validateAdditionalTerms(terms: AdditionalTerms): FieldErrors {
  const errors: FieldErrors = {};

  // 1. Packaging
  if (!terms.packaging.specification.trim()) {
    errors["packaging.specification"] = "Describe the packaging specification.";
  }
  if (!terms.packaging.material.trim()) {
    errors["packaging.material"] = "Specify the packaging material (e.g. plastic crates, cartons).";
  }

  // 2. Storage
  if (!terms.storage.temperature.trim()) {
    errors["storage.temperature"] = "Specify the storage temperature range.";
  }
  if (!terms.storage.preHandoverRequirement.trim()) {
    errors["storage.preHandoverRequirement"] = "Describe storage conditions prior to handover.";
  }

  // 3. Transportation
  if (!terms.transportation.deliveryLocation.trim()) {
    errors["transportation.deliveryLocation"] = "Enter the delivery location.";
  }
  if (!terms.transportation.deliveryFrom || !terms.transportation.deliveryTo || terms.transportation.deliveryTo < terms.transportation.deliveryFrom) {
    errors["transportation.deliveryWindow"] = "Delivery end date must be on or after the start date.";
  }

  // 4. Inspection
  if (!terms.inspection.method.trim()) {
    errors["inspection.method"] = "Specify the inspection method.";
  }
  if (!terms.inspection.timingAndLocation.trim()) {
    errors["inspection.timingAndLocation"] = "Specify when and where inspection takes place.";
  }

  // 5. Acceptance
  const validCriteria = terms.acceptance.criteria.filter((item) => item.trim().length > 0);
  if (validCriteria.length === 0) {
    errors["acceptance.criteria"] = "List at least one acceptance criterion.";
  }
  if (Number.isNaN(terms.acceptance.tolerancePercent) || terms.acceptance.tolerancePercent < 0 || terms.acceptance.tolerancePercent > 20) {
    errors["acceptance.tolerancePercent"] = "Quantity tolerance must be between 0% and 20%.";
  }
  if (!terms.acceptance.acceptanceWindow.trim()) {
    errors["acceptance.acceptanceWindow"] = "Specify the acceptance timeframe.";
  }

  // 6. Rejection
  if (!terms.rejection.conditions.trim()) {
    errors["rejection.conditions"] = "State when partial or full rejection applies.";
  }
  if (!terms.rejection.handlingProcedure.trim()) {
    errors["rejection.handlingProcedure"] = "Describe how rejected produce is handled.";
  }

  // 7. Settlement
  if (!terms.settlement.paymentMethod.trim()) {
    errors["settlement.paymentMethod"] = "Specify the payment method.";
  }
  const instalments = terms.settlement.instalments;
  const totalPercent = instalments.reduce((sum, item) => sum + (Number(item.percent) || 0), 0);
  if (instalments.length === 0 || totalPercent !== 100) {
    errors["settlement.instalments"] = `Instalments total ${totalPercent}%; they must total exactly 100%.`;
  } else if (instalments.some((item) => !item.label.trim() || !(item.percent > 0) || item.dueDays < 0 || Number.isNaN(item.dueDays))) {
    errors["settlement.instalments"] = "Each instalment needs a name, share > 0%, and due days ≥ 0.";
  }

  return errors;
}

/** Validate Term Sheet submission by Supplier (B4-VAL05, B4-VAL07, B4-VAL08). */
export function validateTermSheetSubmit(ts: TermSheet, terms: AdditionalTerms, changeReason?: string): FieldErrors {
  if (ts.status !== "PENDING_SUPPLIER_INPUT" && ts.status !== "REVISION_REQUESTED") {
    return { form: "The term sheet is not waiting for supplier input." };
  }
  const errors = validateAdditionalTerms(terms);
  if (ts.status === "REVISION_REQUESTED" && !changeReason?.trim()) {
    errors.changeReason = "Summarize what changed in response to the buyer's request.";
  }
  return errors;
}

/** Validate Buyer review on the latest TermSheetVersion (B4-VAL10, B4-VAL11). */
export function validateTermSheetReview(ts: TermSheet, versionId: string, result: TermSheetReviewResult, comment?: string): string | null {
  if (ts.status !== "PENDING_BUYER_REVIEW") {
    return "The term sheet is not waiting for buyer review.";
  }
  const latest = ts.versions[ts.versions.length - 1];
  if (!latest || latest.versionId !== versionId || latest.status !== "SUBMITTED") {
    return "You are viewing an older version. Reload to review the latest version.";
  }
  if (result === "REVISION_REQUESTED" && !comment?.trim()) {
    return "State what needs to be revised before sending the request.";
  }
  return null;
}

/** Validate Contract Amendment proposal (B4-VAL19, SRD04-D08). */
export function validateAmendmentProposal(contract: Contract, description: string): string | null {
  if (contract.status !== "ACTIVE") {
    return "Amendments can only be proposed on an active contract.";
  }
  if (contract.amendments.some((item) => item.status === "PENDING_APPROVAL")) {
    return "Another amendment is already pending approval.";
  }
  if (!description.trim()) {
    return "Describe the proposed amendment and reason.";
  }
  return null;
}

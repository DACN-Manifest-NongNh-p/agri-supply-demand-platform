// Contract document rendering (9 mandatory sections, SRD04-F04), default dates (D09) and SLA checks (D06).
import { codeLabel, dataLabel, language, LOCALE, t as tr } from "@/i18n";
import { RULES } from "@/lib/site";
import { COST_BEARER_LABEL, DELIVERY_METHOD_LABEL, formatIsoDate, kg, perKg, vnd } from "./labels";
import type { AdditionalTerms, Contract, SlaAlert, TermSheet, TermSheetVersion } from "./types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Default effective_date and expiry_date when Contract Draft is generated (SRD04-D09, B4-VAL14). */
export function computeDefaultContractDates(terms: AdditionalTerms, now = Date.now()): { effectiveDate: string; expiryDate: string } {
  const effectiveDate = new Date(now).toISOString().slice(0, 10);
  const deliveryEndMs = terms.transportation.deliveryTo ? Date.parse(`${terms.transportation.deliveryTo}T00:00:00Z`) : now + 7 * DAY;
  const maxDueDays = terms.settlement.instalments.reduce((max, item) => Math.max(max, item.dueDays || 0), 0);
  const bufferDays = 30;
  const expiryMs = Math.max(now, deliveryEndMs + (maxDueDays + bufferDays) * DAY);
  const expiryDate = new Date(expiryMs).toISOString().slice(0, 10);
  return { effectiveDate, expiryDate };
}

/** SLA tracking for Term Sheet review and Contract confirmation (SRD04-D06, FR-33). */
export function computeSlaAlert(termSheet: TermSheet, contract: Contract | undefined, now = Date.now()): SlaAlert | null {
  if (termSheet.status === "PENDING_SUPPLIER_INPUT" || termSheet.status === "REVISION_REQUESTED") {
    const base = termSheet.reviews[termSheet.reviews.length - 1]?.reviewedAt ?? termSheet.generatedAt;
    const dueAt = base + RULES.termSheetReviewHours * HOUR;
    return {
      stage: "TERM_SHEET",
      dueAt,
      overdue: now > dueAt,
      waitingFor: "SUPPLIER",
      label: tr("contract.supplierCompletionSlaH", { hours: RULES.termSheetReviewHours }),
    };
  }
  if (termSheet.status === "PENDING_BUYER_REVIEW") {
    const base = termSheet.submittedAt ?? termSheet.generatedAt;
    const dueAt = base + RULES.termSheetReviewHours * HOUR;
    return {
      stage: "TERM_SHEET",
      dueAt,
      overdue: now > dueAt,
      waitingFor: "BUYER",
      label: tr("contract.buyerReviewSlaH", { hours: RULES.termSheetReviewHours }),
    };
  }
  if (contract && (contract.status === "PENDING_REVIEW" || contract.status === "PARTIALLY_SIGNED")) {
    const dueAt = contract.createdAt + RULES.contractSigningDays * DAY;
    const buyerSigned = contract.signings.BUYER.status === "SIGNED";
    const supplierSigned = contract.signings.SUPPLIER.status === "SIGNED";
    const waitingFor = buyerSigned && !supplierSigned ? "SUPPLIER" : !buyerSigned && supplierSigned ? "BUYER" : "BOTH";
    return {
      stage: "CONTRACT",
      dueAt,
      overdue: now > dueAt,
      waitingFor,
      label: tr("contract.contractConfirmationSlaDays", { days: RULES.contractSigningDays }),
    };
  }
  return null;
}

const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Generate a printable/downloadable HTML document with all 9 mandatory contract sections (FR-18). */
export function buildContractHtml(contract: Contract, version: TermSheetVersion): string {
  const s = version.transactionSnapshot;
  const t = version.additionalTerms;
  const approvedAmendments = contract.amendments.filter((a) => a.status === "APPROVED");

  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8" />
<title>${tr("contract.farmoraContract", { code: esc(contract.contractCode) })}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #1f2937; max-width: 820px; margin: 32px auto; padding: 0 20px; line-height: 1.55; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  h2 { margin: 22px 0 8px; font-size: 15px; border-bottom: 1px solid #d1d5db; padding-bottom: 4px; }
  .meta { color: #4b5563; font-size: 13px; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 14px; }
  th, td { text-align: left; padding: 6px 10px; border: 1px solid #e5e7eb; vertical-align: top; }
  th { width: 32%; background: #f9fafb; font-weight: 600; }
  ul { margin: 6px 0; padding-left: 20px; }
  .notice { margin-top: 24px; padding: 10px 14px; background: #f3f4f6; border-radius: 6px; font-size: 12px; color: #4b5563; }
</style>
</head>
<body>
  <h1>${tr("contract.agriculturalSupplyContract")} · ${esc(contract.contractCode)}</h1>
  <div class="meta">
    ${tr("common.transaction")}: ${esc(contract.transactionCode)} · ${tr("common.termSheet")}: ${esc(contract.termSheetCode)} (v${version.versionNumber}) · ${tr("common.status")}: ${esc(codeLabel(contract.status))} · ${tr("contract.effective")}: ${esc(formatIsoDate(contract.effectiveDate))} → ${esc(formatIsoDate(contract.expiryDate))}
  </div>

  <h2>${tr("contract.part1Parties")}</h2>
  <table>
    <tr><th>${tr("contract.supplierSeller")}</th><td>${esc(s.supplierName)}</td></tr>
    <tr><th>${tr("common.buyer")}</th><td>${esc(s.buyerName)}</td></tr>
  </table>

  <h2>${tr("contract.part2ProductOrigin")}</h2>
  <table>
    <tr><th>${tr("contract.productVariety")}</th><td>${esc(dataLabel(s.crop))} · ${esc(dataLabel(s.variety))}</td></tr>
    <tr><th>${tr("contract.supplyLot")}</th><td>${esc(s.lotCode)}</td></tr>
    <tr><th>${tr("contract.qualityDeclarationHeading")}</th><td>${esc(s.qualitySummary)} (${tr("contract.selfDeclaredSupplier")})</td></tr>
  </table>

  <h2>${tr("contract.part3LockedQuantityPriceTotalValue")}</h2>
  <table>
    <tr><th>${tr("contract.confirmedQuantity")}</th><td>${esc(kg(s.quantity))}</td></tr>
    <tr><th>${tr("contract.agreedUnitPrice")}</th><td>${esc(perKg(s.agreedPrice))} (${esc(s.currency)})</td></tr>
    <tr><th>${tr("contract.totalContractValue")}</th><td><strong>${esc(vnd(s.totalAmount))}</strong></td></tr>
  </table>

  <h2>${tr("contract.part4QualityInspectionAcceptanceRejection")}</h2>
  <table>
    <tr><th>${tr("common.inspection")}</th><td>${esc(t.inspection.method)} — ${esc(t.inspection.timingAndLocation)}${t.inspection.evaluationNotes ? ` (${esc(t.inspection.evaluationNotes)})` : ""}</td></tr>
    <tr><th>${tr("contract.acceptanceCriteria")}</th><td><ul>${t.acceptance.criteria.filter(Boolean).map((c) => `<li>${esc(c)}</li>`).join("")}</ul></td></tr>
    <tr><th>${tr("contract.quantityTolerance")}</th><td>${t.acceptance.tolerancePercent}% · ${tr("common.window")}: ${esc(t.acceptance.acceptanceWindow)}</td></tr>
    <tr><th>${tr("contract.rejectionTerms")}</th><td>${esc(t.rejection.conditions)} — ${esc(t.rejection.handlingProcedure)}</td></tr>
  </table>

  <h2>${tr("contract.part5PackagingStorageTransportation")}</h2>
  <table>
    <tr><th>${tr("common.packaging")}</th><td>${esc(t.packaging.specification)} · ${tr("common.material")}: ${esc(t.packaging.material)}${t.packaging.unitWeight ? ` · ${tr("common.unitWeight")}: ${esc(t.packaging.unitWeight)}` : ""}${t.packaging.labelling ? ` · ${tr("common.labelling")}: ${esc(t.packaging.labelling)}` : ""}</td></tr>
    <tr><th>${tr("common.storage")}</th><td>${tr("common.temperature")}: ${esc(t.storage.temperature)}${t.storage.humidityAndVentilation ? ` · ${tr("common.humidityVentilation")}: ${esc(t.storage.humidityAndVentilation)}` : ""} · ${tr("common.preHandover")}: ${esc(t.storage.preHandoverRequirement)}</td></tr>
    <tr><th>${tr("common.delivery")}</th><td>${esc(t.transportation.deliveryLocation)} (${esc(formatIsoDate(t.transportation.deliveryFrom))} → ${esc(formatIsoDate(t.transportation.deliveryTo))})</td></tr>
    <tr><th>${tr("contract.methodAndCostHeading")}</th><td>${esc(DELIVERY_METHOD_LABEL[t.transportation.deliveryMethod])} · ${tr("contract.paidBy")} ${esc(COST_BEARER_LABEL[t.transportation.transportCostBy])}${t.transportation.vehicleAndLoading ? ` · ${esc(t.transportation.vehicleAndLoading)}` : ""}</td></tr>
  </table>

  <h2>${tr("contract.part6SettlementPaymentSchedule")}</h2>
  <table>
    <tr><th>${tr("contract.paymentMethod")}</th><td>${esc(t.settlement.paymentMethod)}</td></tr>
    <tr><th>${tr("common.instalments")}</th><td><ul>${t.settlement.instalments.map((i) => `<li>${esc(i.label)}: ${i.percent}% — ${tr("contract.dueDaysAfterSettlement", { days: i.dueDays })}</li>`).join("")}</ul></td></tr>
    <tr><th>${tr("contract.requiredDocuments")}</th><td>${esc(t.settlement.requiredDocuments || tr("contract.deliveryNoteAcceptanceRecordBankTransfer"))}</td></tr>
  </table>

  <h2>${tr("contract.part7RightsObligations")}</h2>
  <p>${tr("contract.supplierShallDeliverProduceMatchingConfirmed")}</p>

  <h2>${tr("contract.part8BreachPenaltiesDisputeResolution")}</h2>
  <table>
    <tr><th>${tr("common.penalties")}</th><td>${esc(t.otherTerms.penalties || tr("contract.agreedBothPartiesUnderVietnameseCommercial"))}</td></tr>
    <tr><th>${tr("contract.disputeResolution")}</th><td>${esc(t.otherTerms.disputeResolution || tr("common.negotiationFirstFarmoraCoordinatorSupportCompetent"))}</td></tr>
    ${t.otherTerms.notes ? `<tr><th>${tr("contract.additionalTerms")}</th><td>${esc(t.otherTerms.notes)}</td></tr>` : ""}
  </table>

  <h2>${tr("contract.part9ValidityPlatformConfirmations")}</h2>
  <table>
    <tr><th>${tr("contract.effectivePeriod")}</th><td>${esc(formatIsoDate(contract.effectiveDate))} → ${esc(formatIsoDate(contract.expiryDate))}</td></tr>
    <tr><th>${tr("contract.supplierConfirmation")}</th><td>${esc(codeLabel(contract.signings.SUPPLIER.status))}${contract.signings.SUPPLIER.confirmedAt ? ` (${new Date(contract.signings.SUPPLIER.confirmedAt).toLocaleString(LOCALE)})` : ""}</td></tr>
    <tr><th>${tr("contract.buyerConfirmation")}</th><td>${esc(codeLabel(contract.signings.BUYER.status))}${contract.signings.BUYER.confirmedAt ? ` (${new Date(contract.signings.BUYER.confirmedAt).toLocaleString(LOCALE)})` : ""}</td></tr>
  </table>

  ${approvedAmendments.length > 0 ? `<h2>${tr("contract.approvedAmendments")}</h2><ul>${approvedAmendments.map((a) => `<li><strong>${esc(a.amendmentCode)}</strong> (${esc(codeLabel(a.proposedBy))}): ${esc(a.description)}</li>`).join("")}</ul>` : ""}

  <div class="notice">
    ${tr("contract.generatedFarmoraPlatformConfirmationWorkflowFarmora")}
  </div>
</body>
</html>`;
}

export function downloadContractDocument(contract: Contract, version: TermSheetVersion) {
  const html = buildContractHtml(contract, version);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${contract.contractCode}-v${contract.displayVersion}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

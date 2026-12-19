// Contract document rendering (9 mandatory sections, SRD04-F04), default dates (D09) and SLA checks (D06).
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
      label: `Supplier completion SLA (${RULES.termSheetReviewHours}h)`,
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
      label: `Buyer review SLA (${RULES.termSheetReviewHours}h)`,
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
      label: `Contract confirmation SLA (${RULES.contractSigningDays} days)`,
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
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Farmora Contract ${esc(contract.contractCode)}</title>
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
  <h1>AGRICULTURAL SUPPLY CONTRACT · ${esc(contract.contractCode)}</h1>
  <div class="meta">
    Transaction: ${esc(contract.transactionCode)} · Term Sheet: ${esc(contract.termSheetCode)} (v${version.versionNumber}) · Status: ${esc(contract.status)} · Effective: ${esc(formatIsoDate(contract.effectiveDate))} → ${esc(formatIsoDate(contract.expiryDate))}
  </div>

  <h2>1. Parties</h2>
  <table>
    <tr><th>Supplier (Seller)</th><td>${esc(s.supplierName)}</td></tr>
    <tr><th>Buyer</th><td>${esc(s.buyerName)}</td></tr>
  </table>

  <h2>2. Product &amp; Origin</h2>
  <table>
    <tr><th>Product &amp; Variety</th><td>${esc(s.crop)} · ${esc(s.variety)}</td></tr>
    <tr><th>Supply Lot</th><td>${esc(s.lotCode)}</td></tr>
    <tr><th>Quality Declaration</th><td>${esc(s.qualitySummary)} (Self-declared by Supplier)</td></tr>
  </table>

  <h2>3. Locked Quantity, Price &amp; Total Value</h2>
  <table>
    <tr><th>Confirmed Quantity</th><td>${esc(kg(s.quantity))}</td></tr>
    <tr><th>Agreed Unit Price</th><td>${esc(perKg(s.agreedPrice))} (${esc(s.currency)})</td></tr>
    <tr><th>Total Contract Value</th><td><strong>${esc(vnd(s.totalAmount))}</strong></td></tr>
  </table>

  <h2>4. Quality, Inspection, Acceptance &amp; Rejection</h2>
  <table>
    <tr><th>Inspection</th><td>${esc(t.inspection.method)} — ${esc(t.inspection.timingAndLocation)}${t.inspection.evaluationNotes ? ` (${esc(t.inspection.evaluationNotes)})` : ""}</td></tr>
    <tr><th>Acceptance Criteria</th><td><ul>${t.acceptance.criteria.filter(Boolean).map((c) => `<li>${esc(c)}</li>`).join("")}</ul></td></tr>
    <tr><th>Quantity Tolerance</th><td>${t.acceptance.tolerancePercent}% · Window: ${esc(t.acceptance.acceptanceWindow)}</td></tr>
    <tr><th>Rejection Terms</th><td>${esc(t.rejection.conditions)} — ${esc(t.rejection.handlingProcedure)}</td></tr>
  </table>

  <h2>5. Packaging, Storage &amp; Transportation</h2>
  <table>
    <tr><th>Packaging</th><td>${esc(t.packaging.specification)} · Material: ${esc(t.packaging.material)}${t.packaging.unitWeight ? ` · Unit weight: ${esc(t.packaging.unitWeight)}` : ""}${t.packaging.labelling ? ` · Labelling: ${esc(t.packaging.labelling)}` : ""}</td></tr>
    <tr><th>Storage</th><td>Temp: ${esc(t.storage.temperature)}${t.storage.humidityAndVentilation ? ` · Humidity/Ventilation: ${esc(t.storage.humidityAndVentilation)}` : ""} · Pre-handover: ${esc(t.storage.preHandoverRequirement)}</td></tr>
    <tr><th>Delivery</th><td>${esc(t.transportation.deliveryLocation)} (${esc(formatIsoDate(t.transportation.deliveryFrom))} → ${esc(formatIsoDate(t.transportation.deliveryTo))})</td></tr>
    <tr><th>Method &amp; Cost</th><td>${esc(DELIVERY_METHOD_LABEL[t.transportation.deliveryMethod])} · Paid by ${esc(COST_BEARER_LABEL[t.transportation.transportCostBy])}${t.transportation.vehicleAndLoading ? ` · ${esc(t.transportation.vehicleAndLoading)}` : ""}</td></tr>
  </table>

  <h2>6. Settlement &amp; Payment Schedule</h2>
  <table>
    <tr><th>Payment Method</th><td>${esc(t.settlement.paymentMethod)}</td></tr>
    <tr><th>Instalments</th><td><ul>${t.settlement.instalments.map((i) => `<li>${esc(i.label)}: ${i.percent}% — due ${i.dueDays} days after settlement</li>`).join("")}</ul></td></tr>
    <tr><th>Required Documents</th><td>${esc(t.settlement.requiredDocuments || "Delivery note, acceptance record, and bank transfer slip")}</td></tr>
  </table>

  <h2>7. Rights &amp; Obligations</h2>
  <p>The Supplier shall deliver produce matching the confirmed Supply Lot, quality declaration, packaging, storage, and delivery window. The Buyer shall inspect, record acceptance against the criteria above, and settle payment obligations outside Farmora within the agreed due dates.</p>

  <h2>8. Breach Penalties &amp; Dispute Resolution</h2>
  <table>
    <tr><th>Penalties</th><td>${esc(t.otherTerms.penalties || "As agreed by both parties under Vietnamese commercial law.")}</td></tr>
    <tr><th>Dispute Resolution</th><td>${esc(t.otherTerms.disputeResolution || "Negotiation first with Farmora Coordinator support; then the competent court.")}</td></tr>
    ${t.otherTerms.notes ? `<tr><th>Additional Terms</th><td>${esc(t.otherTerms.notes)}</td></tr>` : ""}
  </table>

  <h2>9. Validity &amp; Platform Confirmations</h2>
  <table>
    <tr><th>Effective Period</th><td>${esc(formatIsoDate(contract.effectiveDate))} → ${esc(formatIsoDate(contract.expiryDate))}</td></tr>
    <tr><th>Supplier Confirmation</th><td>${esc(contract.signings.SUPPLIER.status)}${contract.signings.SUPPLIER.confirmedAt ? ` (${new Date(contract.signings.SUPPLIER.confirmedAt).toLocaleString("en-GB")})` : ""}</td></tr>
    <tr><th>Buyer Confirmation</th><td>${esc(contract.signings.BUYER.status)}${contract.signings.BUYER.confirmedAt ? ` (${new Date(contract.signings.BUYER.confirmedAt).toLocaleString("en-GB")})` : ""}</td></tr>
  </table>

  ${approvedAmendments.length > 0 ? `<h2>Approved Amendments</h2><ul>${approvedAmendments.map((a) => `<li><strong>${esc(a.amendmentCode)}</strong> (${esc(a.proposedBy)}): ${esc(a.description)}</li>`).join("")}</ul>` : ""}

  <div class="notice">
    Generated by Farmora Platform Confirmation workflow. Farmora standardizes and records contractual terms and mutual confirmations; Farmora does not provide legal certification or process payment funds.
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

// Compact B4 summary cards embedded in TransactionLifecycle, linking to dedicated Term Sheet & Contract screens.
import { Link } from "react-router-dom";
import { ArrowRight, Clock, FileSignature, FileText } from "lucide-react";
import { Pill } from "@/components/screens/Buyer/ui/parts";
import { formatDateTime } from "@/components/screens/Buyer/model/time";
import { computeSlaAlert } from "@/lib/contract/document";
import {
  CONTRACT_STATUS_LABEL,
  CONTRACT_STATUS_TONE,
  formatIsoDate,
  SIGNING_STATUS_LABEL,
  TERM_SHEET_STATUS_LABEL,
  TERM_SHEET_STATUS_TONE,
} from "@/lib/contract/labels";
import type { Fulfilment, Side } from "@/lib/fulfilmentStore";
import "./contract.css";
import { t } from "@/i18n";

const areaOf = (side: Side) => (side === "BUYER" ? "buyer" : "supplier");

export function TermSheetSummaryCard({ record, side }: { record: Fulfilment; side: Side }) {
  const ts = record.termSheet;
  const sla = computeSlaAlert(ts, record.contract);
  const myTurn =
    (side === "SUPPLIER" && (ts.status === "PENDING_SUPPLIER_INPUT" || ts.status === "REVISION_REQUESTED")) ||
    (side === "BUYER" && ts.status === "PENDING_BUYER_REVIEW");

  const ctaLabel =
    side === "SUPPLIER" && ts.status === "PENDING_SUPPLIER_INPUT"
      ? t("contract.completeTermSheet")
      : side === "SUPPLIER" && ts.status === "REVISION_REQUESTED"
        ? t("contract.reviseTermSheet")
        : side === "BUYER" && ts.status === "PENDING_BUYER_REVIEW"
          ? t("contract.reviewTermSheet")
          : t("contract.viewTermSheet");

  return (
    <section className="ph-card bf-section lc-panel">
      <header className="lc-head">
        <h2>
          <FileSignature size={18} aria-hidden="true" /> {t("contract.termSheetTermSheetCode", { termSheetCode: ts.termSheetCode })} <small>B4</small>
        </h2>
        <Pill tone={TERM_SHEET_STATUS_TONE[ts.status]}>{TERM_SHEET_STATUS_LABEL[ts.status]}</Pill>
      </header>

      <div className="ct-summary-meta">
        <span>{t("contract.version", { version: ts.versionNumber === 0 ? t("contract.draftNotSubmitted") : t("common.vVersionNumber", { versionNumber: ts.versionNumber }) })}</span>
        <span>{t("contract.revisionsRevisionCount", { revisionCount: ts.revisionCount })}</span>
        {ts.confirmedAt && <span>{t("contract.confirmedAtLabel", { confirmedAt: formatDateTime(ts.confirmedAt) })}</span>}
      </div>

      {ts.status === "REVISION_REQUESTED" && ts.latestReviewComment && (
        <p className="bf-callout bf-callout--warn">{t("contract.buyerRequestedRevision", { latestReviewComment: ts.latestReviewComment })}</p>
      )}

      {sla?.stage === "TERM_SHEET" && (
        <div className={`ct-sla ${sla.overdue ? "ct-sla--overdue" : ""}`} role="status">
          <span>
            <Clock size={14} aria-hidden="true" />
            {t("contract.labelDueDueAt", { label: sla.overdue ? t("common.overdue") : sla.label, dueAt: formatDateTime(sla.dueAt) })}
          </span>
        </div>
      )}

      <div className="bf-actions" style={{ marginTop: 12 }}>
        <Link to={`/${areaOf(side)}/term-sheets/${record.tx.code}`} className={myTurn ? "ph-btn ph-btn--primary" : "ph-btn"}>
          {ctaLabel} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

export function ContractSummaryCard({ record, side }: { record: Fulfilment; side: Side }) {
  const c = record.contract;
  if (!c) return null;

  const sla = computeSlaAlert(record.termSheet, c);
  const mySigning = c.signings[side];
  const anyRejected = c.signings.BUYER.status === "REJECTED" || c.signings.SUPPLIER.status === "REJECTED";
  const pendingAmendment = c.amendments.find((a) => a.status === "PENDING_APPROVAL");
  const myTurn =
    ((c.status === "PENDING_REVIEW" || c.status === "PARTIALLY_SIGNED") && mySigning.status === "PENDING" && !anyRejected) ||
    (!!pendingAmendment && pendingAmendment.proposedBy !== side);

  const ctaLabel =
    (c.status === "PENDING_REVIEW" || c.status === "PARTIALLY_SIGNED") && mySigning.status === "PENDING" && !anyRejected
      ? t("contract.reviewConfirmContract")
      : pendingAmendment && pendingAmendment.proposedBy !== side
        ? t("contract.reviewAmendment")
        : t("contract.openContract");

  return (
    <section className="ph-card bf-section lc-panel">
      <header className="lc-head">
        <h2>
          <FileText size={18} aria-hidden="true" /> {t("contract.contractV", { contractCode: c.contractCode, displayVersion: c.displayVersion })} <small>B4</small>
        </h2>
        <Pill tone={CONTRACT_STATUS_TONE[c.status]}>{CONTRACT_STATUS_LABEL[c.status]}</Pill>
      </header>

      <div className="ct-summary-meta">
        <span>{t("contract.fromTermSheetV", { termSheetVersionNumber: c.termSheetVersionNumber })}</span>
        <span>
          {t("contract.validityEffectiveDateExpiryDate", { effectiveDate: formatIsoDate(c.effectiveDate), expiryDate: formatIsoDate(c.expiryDate) })}
        </span>
        <span>{t("contract.supplierSigningStatus", { signingStatus: SIGNING_STATUS_LABEL[c.signings.SUPPLIER.status] })}</span>
        <span>{t("contract.buyerSigningStatus", { signingStatus: SIGNING_STATUS_LABEL[c.signings.BUYER.status] })}</span>
        {c.amendments.length > 0 && <span>{t("contract.amendmentsList", { amendments: c.amendments.length })}</span>}
      </div>

      {anyRejected && (
        <p className="bf-callout bf-callout--warn">{t("contract.contractConfirmationRejectedOpenContractWorkspace")}</p>
      )}

      {sla?.stage === "CONTRACT" && (
        <div className={`ct-sla ${sla.overdue ? "ct-sla--overdue" : ""}`} role="status">
          <span>
            <Clock size={14} aria-hidden="true" />
            {t("contract.labelDueDueAt", { label: sla.overdue ? t("common.overdue") : sla.label, dueAt: formatDateTime(sla.dueAt) })}
          </span>
        </div>
      )}

      <div className="bf-actions" style={{ marginTop: 12 }}>
        <Link to={`/${areaOf(side)}/contracts/${record.tx.code}`} className={myTurn ? "ph-btn ph-btn--primary" : "ph-btn"}>
          {ctaLabel} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

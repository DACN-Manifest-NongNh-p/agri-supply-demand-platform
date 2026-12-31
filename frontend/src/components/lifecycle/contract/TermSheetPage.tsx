// Clean step-based Term Sheet workspace (SRD04-F01 → F03, F07, F08).
// Save Draft & Submit live top-right; Report & Version History open in focused popups.
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock, Flag, History, RotateCcw, Save, Send } from "lucide-react";
import { Pill, ReasonDialog } from "@/components/screens/Buyer/ui/parts";
import { formatDateTime } from "@/components/screens/Buyer/model/time";
import { SELF as BUYER_SELF, useBuyerData } from "@/components/screens/Buyer/model/store";
import { SELF as SUPPLIER_SELF, useSupplierData } from "@/components/screens/Supplier/model/store";
import { computeSlaAlert } from "@/lib/contract/document";
import {
  REVISION_WARNING_THRESHOLD,
  TERM_SHEET_STATUS_LABEL,
  TERM_SHEET_STATUS_TONE,
  VERSION_STATUS_LABEL,
  VERSION_STATUS_TONE,
} from "@/lib/contract/labels";
import type { AdditionalTerms } from "@/lib/contract/types";
import {
  ensureFulfilment,
  presetFor,
  raiseContractIssue,
  reviewTermSheet,
  saveTermSheetDraft,
  submitTermSheet,
  useFulfilment,
  type Fulfilment,
  type Side,
} from "@/lib/fulfilmentStore";
import { ModalPopup, TermSummaryGrid, TradeKpiBar, type TermStep } from "./ContractParts";
import { TermSheetForm } from "./TermSheetForm";
import { TermSheetReadView } from "./TermSheetReadView";
import { TransactionHeader } from "./TransactionHeader";
import "./contract.css";
import { t } from "@/i18n";

type DialogState = { title: string; text: string; label: string; danger?: boolean; run: (note: string) => string | null };

const EDIT_TABS: { id: TermStep; label: string }[] = [
  { id: "logistics", label: t("termSheet.part1Logistics") },
  { id: "quality", label: t("termSheet.part2Quality") },
  { id: "payment", label: t("termSheet.part3Payment") },
  { id: "summary", label: t("termSheet.part4Summary") },
];

const VIEW_TABS: { id: "summary" | "logistics" | "quality" | "payment"; label: string }[] = [
  { id: "summary", label: t("termSheet.summary") },
  { id: "logistics", label: t("common.logistics") },
  { id: "quality", label: t("common.quality") },
  { id: "payment", label: t("common.payment") },
];

function stepForError(key: string): TermStep {
  if (key.startsWith("packaging") || key.startsWith("storage") || key.startsWith("transportation")) return "logistics";
  if (key.startsWith("inspection") || key.startsWith("acceptance") || key.startsWith("rejection")) return "quality";
  if (key.startsWith("settlement") || key.startsWith("otherTerms")) return "payment";
  return "summary";
}

export function TermSheetPage({ side }: { side: Side }) {
  const { code = "" } = useParams();
  const buyerData = useBuyerData();
  const supplierData = useSupplierData();
  const record = useFulfilment(code);

  useEffect(() => {
    if (record || !code) return;
    if (side === "BUYER") {
      const tx = buyerData.transactions.find((item) => item.code === code);
      if (tx) {
        ensureFulfilment(
          {
            code: tx.code,
            mechanism: tx.mechanism,
            buyer: BUYER_SELF,
            supplier: tx.supplier,
            lotCode: tx.lotCode,
            crop: tx.crop,
            variety: tx.variety,
            quantity: tx.quantity,
            price: tx.price,
            deliveryTerms: tx.deliveryTerms,
            createdAt: tx.createdAt,
            sourceRef: tx.sourceRef,
            qualityTerms: tx.qualityTerms,
          },
          "BUYER",
          presetFor(tx.status)
        );
      }
    } else {
      const tx = supplierData.transactions.find((item) => item.code === code);
      if (tx) {
        ensureFulfilment(
          {
            code: tx.code,
            mechanism: tx.mechanism,
            buyer: tx.buyer,
            supplier: SUPPLIER_SELF,
            lotCode: tx.lotCode,
            crop: tx.crop,
            variety: tx.variety,
            quantity: tx.quantity,
            price: tx.price,
            deliveryTerms: tx.deliveryTerms,
            createdAt: tx.createdAt,
            sourceRef: tx.sourceRef,
          },
          "SUPPLIER",
          presetFor(tx.status)
        );
      }
    }
  }, [buyerData.transactions, code, record, side, supplierData.transactions]);

  const area = side === "BUYER" ? "buyer" : "supplier";
  const txBase = `/${area}/transactions/${code}`;

  if (!record) {
    return (
      <main className="ph-main bf-page">
        <Link to={txBase} className="ph-back">
          <ArrowLeft size={16} /> {t("common.transactionCode", { code })}
        </Link>
        <p className="ph-empty">{t("termSheet.termSheetTransactionNotFound", { code })}</p>
      </main>
    );
  }

  return <TermSheetWorkspace key={`${record.termSheet.status}-${record.termSheet.versionNumber}`} code={code} side={side} record={record} sla={computeSlaAlert(record.termSheet, record.contract)} />;
}

function TermSheetWorkspace({
  code,
  side,
  record,
  sla,
}: {
  code: string;
  side: Side;
  record: Fulfilment;
  sla: ReturnType<typeof computeSlaAlert>;
}) {
  const ts = record.termSheet;
  const navigate = useNavigate();
  const area = side === "BUYER" ? "buyer" : "supplier";
  const canEdit = side === "SUPPLIER" && (ts.status === "PENDING_SUPPLIER_INPUT" || ts.status === "REVISION_REQUESTED");
  const latestVersion = ts.versions[ts.versions.length - 1];
  const canReview = side === "BUYER" && ts.status === "PENDING_BUYER_REVIEW" && !!latestVersion;

  const [terms, setTerms] = useState<AdditionalTerms>(ts.additionalTerms);
  const [step, setStep] = useState<TermStep>(canEdit ? "logistics" : "summary");
  const [changeReason, setChangeReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedMsg, setSavedMsg] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [dialog, setDialog] = useState<DialogState | null>(null);

  const errorSteps = new Set(Object.keys(errors).map(stepForError));

  const handleSaveDraft = () => {
    const err = saveTermSheetDraft(code, terms);
    if (err) {
      setProblem(err);
    } else {
      setProblem(null);
      setErrors({});
      setSavedMsg(t("termSheet.draftSaved"));
    }
  };

  const handleSubmit = () => {
    const result = submitTermSheet(code, terms, changeReason);
    if (result) {
      setErrors(result);
      setSavedMsg("");
      const firstKey = Object.keys(result)[0];
      if (firstKey && firstKey !== "form") setStep(stepForError(firstKey));
      setProblem(result.form ?? t("termSheet.pleaseCompleteHighlightedRequiredFields"));
    } else {
      setErrors({});
      setProblem(null);
      setSavedMsg("");
    }
  };

  const displayTerms = latestVersion && !canEdit ? latestVersion.additionalTerms : terms;

  return (
    <main className="ph-main bf-page">
      <TransactionHeader
        record={record}
        side={side}
        active="term-sheet"
        actions={
          <>
            <Pill tone={TERM_SHEET_STATUS_TONE[ts.status]}>{TERM_SHEET_STATUS_LABEL[ts.status]}</Pill>
            {ts.versions.length > 0 && (
              <button type="button" className="ph-btn" onClick={() => setShowHistory(true)}>
                <History size={14} aria-hidden="true" /> {t("termSheet.historyVersions", { versions: ts.versions.length })}
              </button>
            )}
            <button
              type="button"
              className="ph-btn"
              onClick={() =>
                setDialog({
                  title: t("common.reportAnIssue"),
                  text: t("termSheet.describeIssueEGSnapshotDiscrepancy"),
                  label: t("common.sendReport"),
                  run: (detail) => raiseContractIssue(code, side, detail),
                })
              }
            >
              <Flag size={14} aria-hidden="true" /> {t("common.report")}
            </button>
            {canEdit && (
              <>
                <button type="button" className="ph-btn" onClick={handleSaveDraft}>
                  <Save size={14} aria-hidden="true" /> {savedMsg || t("common.saveDraft")}
                </button>
                <button type="button" className="ph-btn ph-btn--primary" onClick={handleSubmit}>
                  <Send size={14} aria-hidden="true" /> {ts.status === "REVISION_REQUESTED" ? t("termSheet.submitV", { versionNumber: ts.versionNumber + 1 }) : t("common.submit")}
                </button>
              </>
            )}
            {canReview && latestVersion && (
              <>
                <button
                  type="button"
                  className="ph-btn"
                  onClick={() =>
                    setDialog({
                      title: t("termSheet.requestRevisionV", { versionNumber: latestVersion.versionNumber }),
                      text: t("termSheet.stateClearlyNeedsChangeSupplierRevise"),
                      label: t("common.sendRequest"),
                      run: (comment) => reviewTermSheet(code, latestVersion.versionId, "REVISION_REQUESTED", comment),
                    })
                  }
                >
                  <RotateCcw size={14} aria-hidden="true" /> {t("termSheet.requestRevision")}
                </button>
                <button
                  type="button"
                  className="ph-btn ph-btn--primary"
                  onClick={() => {
                    const err = reviewTermSheet(code, latestVersion.versionId, "CONFIRMED");
                    if (err) setProblem(err);
                    else navigate(`/${area}/contracts/${code}`);
                  }}
                >
                  <CheckCircle2 size={14} aria-hidden="true" /> {t("common.confirm")}
                </button>
              </>
            )}
          </>
        }
      />

      <div className="ct-stack">
        <TradeKpiBar snapshot={ts.transactionSnapshot} />

        {sla?.stage === "TERM_SHEET" && (
          <div className={`ct-sla ${sla.overdue ? "ct-sla--overdue" : ""}`} role="status">
            <Clock size={14} aria-hidden="true" />
            <span>
              <strong>{sla.overdue ? t("common.overdue") : t("common.due")}:</strong> {formatDateTime(sla.dueAt)}
            </span>
          </div>
        )}

        {ts.status === "REVISION_REQUESTED" && ts.latestReviewComment && (
          <p className="bf-callout bf-callout--warn">
            <strong>{t("termSheet.buyerNote")}</strong> “{ts.latestReviewComment}”
          </p>
        )}

        {ts.revisionCount >= REVISION_WARNING_THRESHOLD && ts.status !== "CONFIRMED" && ts.status !== "CANCELLED" && (
          <p className="bf-callout bf-callout--warn">
            {t("termSheet.revisionRoundsFarUse", { revisionCount: ts.revisionCount })} <strong>{t("common.report")}</strong> {t("termSheet.aboveNeedCoordinatorAssistance")}
          </p>
        )}

        {problem && (
          <p className="bf-form-error" role="alert">
            <AlertTriangle size={15} aria-hidden="true" /> <span>{problem}</span>
          </p>
        )}

        <section className="ph-card bf-section">
          <div className="ct-tabs" role="tablist" aria-label={t("termSheet.termSheetSections")}>
            {(canEdit ? EDIT_TABS : VIEW_TABS).map((tab) => {
              const active = step === tab.id;
              const hasErr = canEdit && errorSteps.has(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`ct-tab ${active ? "ct-tab--active" : ""} ${hasErr ? "ct-tab--error" : ""}`}
                  onClick={() => setStep(tab.id)}
                >
                  {tab.label}
                  {hasErr && <span className="ct-tab__dot" aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          {canEdit ? (
            <TermSheetForm
              termSheet={ts}
              terms={terms}
              step={step}
              errors={errors}
              changeReason={changeReason}
              onChangeTerms={(next) => {
                setTerms(next);
                setSavedMsg("");
              }}
              onChangeReason={setChangeReason}
              onStepChange={setStep}
            />
          ) : step === "summary" ? (
            <TermSummaryGrid snapshot={ts.transactionSnapshot} terms={displayTerms} />
          ) : (
            <TermSheetReadView terms={displayTerms} section={step} />
          )}
        </section>
      </div>

      {/* Version & Review History Popup */}
      <ModalPopup open={showHistory} title={t("termSheet.versionHistory", { versions: ts.versions.length })} onClose={() => setShowHistory(false)}>
        <ul className="ct-history-list">
          {[...ts.versions].reverse().map((v) => {
            const review = ts.reviews.find((r) => r.versionId === v.versionId);
            return (
              <li key={v.versionId}>
                <div className="ct-history-list__head">
                  <strong>{t("termSheet.versionVersionNumber", { versionNumber: v.versionNumber })}</strong>
                  <Pill tone={VERSION_STATUS_TONE[v.status]}>{VERSION_STATUS_LABEL[v.status]}</Pill>
                </div>
                <time>{t("termSheet.createdAtSupplier", { createdAt: formatDateTime(v.createdAt) })}</time>
                <p className="ph-muted">{v.changeReason}</p>
                {review && (
                  <div className="lc-inset">
                    <div className="ct-history-list__head">
                      <strong>{t("common.buyer")}</strong>
                      <Pill tone={review.result === "CONFIRMED" ? "good" : "bad"}>
                        {review.result === "CONFIRMED" ? t("common.confirmed") : t("common.revisionRequested")}
                      </Pill>
                    </div>
                    <time>{formatDateTime(review.reviewedAt)}</time>
                    {review.comment && <p>{review.comment}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </ModalPopup>

      <ReasonDialog
        open={!!dialog}
        title={dialog?.title ?? ""}
        text={dialog?.text ?? ""}
        confirmLabel={dialog?.label ?? t("common.confirm")}
        danger={dialog?.danger}
        onClose={() => setDialog(null)}
        onConfirm={(reason) => {
          const error = dialog?.run(reason);
          return error ? { reason: error, form: "" } : null;
        }}
      />
    </main>
  );
}

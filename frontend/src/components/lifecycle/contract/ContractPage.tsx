// Clean tabbed Contract workspace (SRD04-F04 → F08).
// Primary actions (Download, Reject, Confirm) & Report popup sit top-right; clauses split cleanly into tabs.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock, Download, Flag, XCircle } from "lucide-react";
import { Pill, ReasonDialog } from "@/components/screens/Buyer/ui/parts";
import { formatDateTime } from "@/components/screens/Buyer/model/time";
import { SELF as BUYER_SELF, useBuyerData } from "@/components/screens/Buyer/model/store";
import { SELF as SUPPLIER_SELF, useSupplierData } from "@/components/screens/Supplier/model/store";
import { computeSlaAlert, downloadContractDocument } from "@/lib/contract/document";
import {
  CONTRACT_STATUS_LABEL,
  CONTRACT_STATUS_TONE,
  formatIsoDate,
  SIGNING_STATUS_LABEL,
  SIGNING_STATUS_TONE,
} from "@/lib/contract/labels";
import {
  answerAmendment,
  confirmContract,
  ensureFulfilment,
  presetFor,
  raiseContractIssue,
  rejectContract,
  useFulfilment,
  type Side,
} from "@/lib/fulfilmentStore";
import { ContractAmendmentsPanel } from "./ContractAmendmentsPanel";
import { ContractDocumentView } from "./ContractDocumentView";
import { TermSummaryGrid, TradeKpiBar } from "./ContractParts";
import { TransactionHeader } from "./TransactionHeader";
import "./contract.css";
import { t as tr } from "@/i18n";

type ContractTab = "overview" | "commercial" | "quality" | "legal" | "amendments";
type DialogState = { title: string; text: string; label: string; danger?: boolean; run: (note: string) => string | null };

export function ContractPage({ side }: { side: Side }) {
  const { code = "" } = useParams();
  const buyerData = useBuyerData();
  const supplierData = useSupplierData();
  const record = useFulfilment(code);
  const [tab, setTab] = useState<ContractTab>("overview");
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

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
          <ArrowLeft size={16} /> {tr("common.transactionCode", { code })}
        </Link>
        <p className="ph-empty">{tr("contract.transactionWasNotFound", { code })}</p>
      </main>
    );
  }

  if (!record.contract) {
    return (
      <main className="ph-main bf-page">
        <TransactionHeader record={record} side={side} active="contract" />
        <section className="ph-card bf-section">
          <p className="ph-empty">
            {tr("contract.noContractDraftExistsYetComplete")} <Link to={`/${area}/term-sheets/${code}`}>{tr("contract.termSheet")}</Link> {tr("contract.firstGenerateContractAutomatically")}
          </p>
        </section>
      </main>
    );
  }

  const contract = record.contract;
  const confirmedVersion =
    record.termSheet.versions.find((v) => v.versionId === contract.termSheetVersionId) ??
    record.termSheet.versions[record.termSheet.versions.length - 1];
  const sla = computeSlaAlert(record.termSheet, contract);
  const mySigning = contract.signings[side];
  const anyRejected = contract.signings.BUYER.status === "REJECTED" || contract.signings.SUPPLIER.status === "REJECTED";
  const canSign = (contract.status === "PENDING_REVIEW" || contract.status === "PARTIALLY_SIGNED") && mySigning.status === "PENDING" && !anyRejected;

  const tabs: { id: ContractTab; label: string }[] = [
    { id: "overview", label: tr("common.overview") },
    { id: "commercial", label: tr("contract.commercialLogistics") },
    { id: "quality", label: tr("contract.qualityPayment") },
    { id: "legal", label: tr("contract.legalValidity") },
    { id: "amendments", label: tr("contract.amendmentsCount", { amendments: contract.amendments.length }) },
  ];

  return (
    <main className="ph-main bf-page">
      <TransactionHeader
        record={record}
        side={side}
        active="contract"
        summary={tr("contract.vValid", { contractCode: contract.contractCode, displayVersion: contract.displayVersion, effectiveDate: formatIsoDate(contract.effectiveDate), expiryDate: formatIsoDate(contract.expiryDate) })}
        actions={
          <>
            <Pill tone={CONTRACT_STATUS_TONE[contract.status]}>{CONTRACT_STATUS_LABEL[contract.status]}</Pill>
            {confirmedVersion && (
              <button type="button" className="ph-btn" onClick={() => downloadContractDocument(contract, confirmedVersion)}>
                <Download size={14} aria-hidden="true" /> {tr("contract.download")}
              </button>
            )}
            <button
              type="button"
              className="ph-btn"
              onClick={() =>
                setDialog({
                  title: tr("common.reportAnIssue"),
                  text: tr("contract.describeContractIssueFarmoraCoordinatorReview"),
                  label: tr("common.sendReport"),
                  run: (detail) => raiseContractIssue(code, side, detail),
                })
              }
            >
              <Flag size={14} aria-hidden="true" /> {tr("common.report")}
            </button>
            {canSign && (
              <>
                <button
                  type="button"
                  className="ph-btn"
                  onClick={() =>
                    setDialog({
                      title: tr("contract.rejectContractCode", { contractCode: contract.contractCode }),
                      text: tr("contract.stateWhyRejectingContractOtherParty"),
                      label: tr("contract.rejectContract"),
                      danger: true,
                      run: (reason) => rejectContract(code, side, reason),
                    })
                  }
                >
                  <XCircle size={14} aria-hidden="true" /> {tr("common.reject")}
                </button>
                <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(confirmContract(code, side))}>
                  <CheckCircle2 size={14} aria-hidden="true" /> {tr("contract.confirmContract")}
                </button>
              </>
            )}
          </>
        }
      />

      <div className="ct-stack">
        <TradeKpiBar
          snapshot={record.termSheet.transactionSnapshot}
          extra={{ label: tr("common.termSheet"), value: `${contract.termSheetCode} · v${contract.termSheetVersionNumber}` }}
        />

        {sla?.stage === "CONTRACT" && (
          <div className={`ct-sla ${sla.overdue ? "ct-sla--overdue" : ""}`} role="status">
            <Clock size={14} aria-hidden="true" />
            <span>
              <strong>{sla.overdue ? tr("contract.confirmationOverdue") : tr("common.confirmBy")}:</strong> {formatDateTime(sla.dueAt)}
            </span>
          </div>
        )}

        {anyRejected && (
          <p className="bf-callout bf-callout--warn">
            {tr("contract.contractConfirmationRejectedUse")} <strong>{tr("common.report")}</strong> {tr("contract.coordinateResolutionCancellation")}
          </p>
        )}

        {problem && (
          <p className="bf-form-error" role="alert">
            <AlertTriangle size={15} aria-hidden="true" /> <span>{problem}</span>
          </p>
        )}

        <section className="ph-card bf-section">
          <div className="ct-tabs" role="tablist" aria-label={tr("contract.contractSections")}>
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`ct-tab ${tab === t.id ? "ct-tab--active" : ""}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "overview" && (
            <div className="ct-section-stack">
              <div className="ct-signing-grid" style={{ marginTop: 0 }}>
                {(["SUPPLIER", "BUYER"] as Side[]).map((role) => {
                  const s = contract.signings[role];
                  return (
                    <div key={role} className="ct-signing-box">
                      <div className="ct-signing-box__head">
                        <strong>
                          {role === "SUPPLIER" ? tr("common.supplier") : tr("common.buyer")}
                          {role === side ? tr("contract.you") : ""}
                        </strong>
                        <Pill tone={SIGNING_STATUS_TONE[s.status]}>{SIGNING_STATUS_LABEL[s.status]}</Pill>
                      </div>
                      <div className="ct-signing-box__meta">
                        {s.confirmedAt ? tr("contract.confirmedAt", { confirmedAt: formatDateTime(s.confirmedAt) }) : tr("contract.platformConfirmation")}
                      </div>
                      {s.rejectionReason && <p className="bf-form-error">{tr("contract.reasonRejectionReason", { rejectionReason: s.rejectionReason })}</p>}
                    </div>
                  );
                })}
              </div>

              {confirmedVersion && <TermSummaryGrid snapshot={confirmedVersion.transactionSnapshot} terms={confirmedVersion.additionalTerms} />}
            </div>
          )}

          {tab === "commercial" && confirmedVersion && <ContractDocumentView contract={contract} version={confirmedVersion} group="commercial" />}
          {tab === "quality" && confirmedVersion && <ContractDocumentView contract={contract} version={confirmedVersion} group="quality" />}
          {tab === "legal" && confirmedVersion && <ContractDocumentView contract={contract} version={confirmedVersion} group="legal" />}
          {tab === "amendments" && (
            <ContractAmendmentsPanel
              code={code}
              contract={contract}
              side={side}
              onAskReject={(amendmentId, description) =>
                setDialog({
                  title: tr("contract.rejectAmendment"),
                  text: description,
                  label: tr("common.reject"),
                  danger: true,
                  run: (reason) => answerAmendment(code, amendmentId, side, false, reason),
                })
              }
            />
          )}
        </section>
      </div>

      <ReasonDialog
        open={!!dialog}
        title={dialog?.title ?? ""}
        text={dialog?.text ?? ""}
        confirmLabel={dialog?.label ?? tr("common.confirm")}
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

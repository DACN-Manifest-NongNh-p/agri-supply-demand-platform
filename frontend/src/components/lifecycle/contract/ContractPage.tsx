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
          <ArrowLeft size={16} /> Transaction {code}
        </Link>
        <p className="ph-empty">Transaction {code} was not found.</p>
      </main>
    );
  }

  if (!record.contract) {
    return (
      <main className="ph-main bf-page">
        <TransactionHeader record={record} side={side} active="contract" />
        <section className="ph-card bf-section">
          <p className="ph-empty">
            No contract draft exists yet. Complete and confirm the <Link to={`/${area}/term-sheets/${code}`}>Term Sheet</Link> first to generate the contract automatically.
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
    { id: "overview", label: "Overview" },
    { id: "commercial", label: "Commercial & Logistics" },
    { id: "quality", label: "Quality & Payment" },
    { id: "legal", label: "Legal & Validity" },
    { id: "amendments", label: `Amendments (${contract.amendments.length})` },
  ];

  return (
    <main className="ph-main bf-page">
      <TransactionHeader
        record={record}
        side={side}
        active="contract"
        summary={`${contract.contractCode} · v${contract.displayVersion} · Valid ${formatIsoDate(contract.effectiveDate)} → ${formatIsoDate(contract.expiryDate)}`}
        actions={
          <>
            <Pill tone={CONTRACT_STATUS_TONE[contract.status]}>{CONTRACT_STATUS_LABEL[contract.status]}</Pill>
            {confirmedVersion && (
              <button type="button" className="ph-btn" onClick={() => downloadContractDocument(contract, confirmedVersion)}>
                <Download size={14} aria-hidden="true" /> Download
              </button>
            )}
            <button
              type="button"
              className="ph-btn"
              onClick={() =>
                setDialog({
                  title: "Report an issue",
                  text: "Describe the contract issue. A Farmora Coordinator will review and respond to both sides.",
                  label: "Send report",
                  run: (detail) => raiseContractIssue(code, side, detail),
                })
              }
            >
              <Flag size={14} aria-hidden="true" /> Report
            </button>
            {canSign && (
              <>
                <button
                  type="button"
                  className="ph-btn"
                  onClick={() =>
                    setDialog({
                      title: `Reject ${contract.contractCode}`,
                      text: "State why you are rejecting this contract. The other party and a Coordinator will be notified.",
                      label: "Reject contract",
                      danger: true,
                      run: (reason) => rejectContract(code, side, reason),
                    })
                  }
                >
                  <XCircle size={14} aria-hidden="true" /> Reject
                </button>
                <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(confirmContract(code, side))}>
                  <CheckCircle2 size={14} aria-hidden="true" /> Confirm contract
                </button>
              </>
            )}
          </>
        }
      />

      <div className="ct-stack">
        <TradeKpiBar
          snapshot={record.termSheet.transactionSnapshot}
          extra={{ label: "Term sheet", value: `${contract.termSheetCode} · v${contract.termSheetVersionNumber}` }}
        />

        {sla?.stage === "CONTRACT" && (
          <div className={`ct-sla ${sla.overdue ? "ct-sla--overdue" : ""}`} role="status">
            <Clock size={14} aria-hidden="true" />
            <span>
              <strong>{sla.overdue ? "Confirmation overdue" : "Confirm by"}:</strong> {formatDateTime(sla.dueAt)}
            </span>
          </div>
        )}

        {anyRejected && (
          <p className="bf-callout bf-callout--warn">
            Contract confirmation was rejected. Use <strong>Report</strong> to coordinate resolution or cancellation.
          </p>
        )}

        {problem && (
          <p className="bf-form-error" role="alert">
            <AlertTriangle size={15} aria-hidden="true" /> <span>{problem}</span>
          </p>
        )}

        <section className="ph-card bf-section">
          <div className="ct-tabs" role="tablist" aria-label="Contract sections">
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
                          {role === "SUPPLIER" ? "Supplier" : "Buyer"}
                          {role === side ? " (You)" : ""}
                        </strong>
                        <Pill tone={SIGNING_STATUS_TONE[s.status]}>{SIGNING_STATUS_LABEL[s.status]}</Pill>
                      </div>
                      <div className="ct-signing-box__meta">
                        {s.confirmedAt ? `Confirmed ${formatDateTime(s.confirmedAt)}` : "Platform confirmation"}
                      </div>
                      {s.rejectionReason && <p className="bf-form-error">Reason: {s.rejectionReason}</p>}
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
                  title: "Reject amendment",
                  text: description,
                  label: "Reject",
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
        confirmLabel={dialog?.label ?? "Confirm"}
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

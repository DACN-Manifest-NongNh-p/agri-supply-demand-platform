// Dedicated list page for Contracts under the Transactions top-level section (SRD04-F04 → F06).
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Clock, FileText } from "lucide-react";
import { PageHead, Pill, Tabs } from "@/components/screens/Buyer/ui/parts";
import { SELF as BUYER_SELF, useBuyerData } from "@/components/screens/Buyer/model/store";
import { SELF as SUPPLIER_SELF, useSupplierData } from "@/components/screens/Supplier/model/store";
import { computeSlaAlert } from "@/lib/contract/document";
import {
  CONTRACT_STATUS_LABEL,
  CONTRACT_STATUS_TONE,
  formatIsoDate,
  kg,
  SIGNING_STATUS_LABEL,
  vnd,
} from "@/lib/contract/labels";
import type { Contract, ContractStatus } from "@/lib/contract/types";
import { ensureFulfilment, presetFor, useFulfilmentState, type Side } from "@/lib/fulfilmentStore";
import "./contract.css";

type Filter = "all" | "action" | ContractStatus;

export function ContractsListPage({ side }: { side: Side }) {
  const buyerData = useBuyerData();
  const supplierData = useSupplierData();
  const { records } = useFulfilmentState();
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    if (side === "BUYER") {
      buyerData.transactions.forEach((tx) =>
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
        )
      );
    } else {
      supplierData.transactions.forEach((tx) =>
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
        )
      );
    }
  }, [buyerData.transactions, side, supplierData.transactions]);

  const txCodes = new Set(side === "BUYER" ? buyerData.transactions.map((t) => t.code) : supplierData.transactions.map((t) => t.code));
  const withContracts = Object.values(records)
    .filter((r) => txCodes.has(r.tx.code) && !!r.contract)
    .sort((a, b) => b.contract!.createdAt - a.contract!.createdAt);

  const needsMe = (c: Contract) => {
    const anyRejected = c.signings.BUYER.status === "REJECTED" || c.signings.SUPPLIER.status === "REJECTED";
    const canSign = (c.status === "PENDING_REVIEW" || c.status === "PARTIALLY_SIGNED") && c.signings[side].status === "PENDING" && !anyRejected;
    const pendingAmendment = c.amendments.some((a) => a.status === "PENDING_APPROVAL" && a.proposedBy !== side);
    return canSign || pendingAmendment;
  };

  const rows = withContracts.filter((r) =>
    filter === "all" ? true : filter === "action" ? needsMe(r.contract!) : r.contract!.status === filter
  );

  const area = side === "BUYER" ? "buyer" : "supplier";
  const actionCount = withContracts.filter((r) => needsMe(r.contract!)).length;

  return (
    <main className="ph-main bf-page">
      <PageHead
        icon={FileText}
        title="Contracts"
        summary={`${actionCount} waiting for your confirmation · ${withContracts.length} total`}
      />

      <section className="ph-card bo-panel">
        <Tabs
          panel
          label="Contract status"
          value={filter}
          onChange={(id) => setFilter(id as Filter)}
          tabs={[
            { id: "all", label: "All", count: withContracts.length },
            { id: "action", label: "Needs your action", count: actionCount, alert: actionCount > 0 },
            { id: "ACTIVE", label: "Active", count: withContracts.filter((r) => r.contract!.status === "ACTIVE").length },
            { id: "PARTIALLY_SIGNED", label: "Partially confirmed", count: withContracts.filter((r) => r.contract!.status === "PARTIALLY_SIGNED").length },
          ]}
        />

        {rows.length === 0 ? (
          <p className="ph-empty">No contracts yet. Contracts are generated automatically once a term sheet is confirmed.</p>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>Contract</th>
                  <th>{side === "BUYER" ? "Supplier" : "Buyer"}</th>
                  <th className="at-num">Value</th>
                  <th>Confirmations</th>
                  <th>Status</th>
                  <th aria-label="Action" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const c = r.contract!;
                  const sla = computeSlaAlert(r.termSheet, c);
                  const mine = needsMe(c);
                  return (
                    <tr key={c.contractCode}>
                      <td>
                        <Link to={`/${area}/contracts/${r.tx.code}`} className="at-product">
                          <strong>
                            {c.contractCode} · {kg(r.tx.quantity)} {r.tx.crop.toLowerCase()}
                          </strong>
                          <span>
                            {r.tx.code} · Valid {formatIsoDate(c.effectiveDate)} → {formatIsoDate(c.expiryDate)}
                            {sla?.stage === "CONTRACT" && sla.overdue && (
                              <>
                                {" "}
                                · <Clock size={11} style={{ display: "inline", verticalAlign: "-1px" }} /> Overdue
                              </>
                            )}
                          </span>
                        </Link>
                      </td>
                      <td className="at-plain">{side === "BUYER" ? r.tx.supplier : r.tx.buyer}</td>
                      <td className="at-num">
                        <strong>{vnd(r.tx.quantity * r.tx.price)}</strong>
                      </td>
                      <td className="at-plain">
                        S: {SIGNING_STATUS_LABEL[c.signings.SUPPLIER.status]} · B: {SIGNING_STATUS_LABEL[c.signings.BUYER.status]}
                      </td>
                      <td>
                        <Pill tone={CONTRACT_STATUS_TONE[c.status]}>{CONTRACT_STATUS_LABEL[c.status]}</Pill>
                      </td>
                      <td className="at-action">
                        <Link to={`/${area}/contracts/${r.tx.code}`} className={mine ? "ph-btn ph-btn--primary" : "ph-btn"}>
                          {mine ? "Confirm" : "Open"}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

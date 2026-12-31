// Dedicated list page for Term Sheets under the Transactions top-level section (SRD04-F01 → F03).
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Clock, FileSignature } from "lucide-react";
import { PageHead, Pill, Tabs } from "@/components/screens/Buyer/ui/parts";
import { SELF as BUYER_SELF, useBuyerData } from "@/components/screens/Buyer/model/store";
import { SELF as SUPPLIER_SELF, useSupplierData } from "@/components/screens/Supplier/model/store";
import { computeSlaAlert } from "@/lib/contract/document";
import { kg, TERM_SHEET_STATUS_LABEL, TERM_SHEET_STATUS_TONE, vnd } from "@/lib/contract/labels";
import type { TermSheetStatus } from "@/lib/contract/types";
import { ensureFulfilment, presetFor, useFulfilmentState, type Side } from "@/lib/fulfilmentStore";
import "./contract.css";
import { dataLabel, t as tr } from "@/i18n";

type Filter = "all" | "action" | TermSheetStatus;

export function TermSheetsListPage({ side }: { side: Side }) {
  const buyerData = useBuyerData();
  const supplierData = useSupplierData();
  const { records } = useFulfilmentState();
  const [filter, setFilter] = useState<Filter>("all");

  // Seed fulfilment records from Buyer / Supplier transactions so the list is always populated.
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
  const all = Object.values(records)
    .filter((r) => txCodes.has(r.tx.code))
    .sort((a, b) => b.tx.createdAt - a.tx.createdAt);

  const needsMe = (status: TermSheetStatus) =>
    side === "SUPPLIER" ? status === "PENDING_SUPPLIER_INPUT" || status === "REVISION_REQUESTED" : status === "PENDING_BUYER_REVIEW";

  const rows = all.filter((r) =>
    filter === "all" ? true : filter === "action" ? needsMe(r.termSheet.status) : r.termSheet.status === filter
  );

  const area = side === "BUYER" ? "buyer" : "supplier";
  const actionCount = all.filter((r) => needsMe(r.termSheet.status)).length;

  return (
    <main className="ph-main bf-page">
      <PageHead
        icon={FileSignature}
        title={tr("common.termSheets")}
        summary={tr("termSheet.waitingForYouTotal", { actionCount, all: all.length })}
      />

      <section className="ph-card bo-panel">
        <Tabs
          panel
          label={tr("termSheet.termSheetStatus")}
          value={filter}
          onChange={(id) => setFilter(id as Filter)}
          tabs={[
            { id: "all", label: tr("common.all"), count: all.length },
            { id: "action", label: tr("common.needsYourAction"), count: actionCount, alert: actionCount > 0 },
            { id: "PENDING_BUYER_REVIEW", label: tr("common.inReview"), count: all.filter((r) => r.termSheet.status === "PENDING_BUYER_REVIEW").length },
            { id: "CONFIRMED", label: tr("common.confirmed"), count: all.filter((r) => r.termSheet.status === "CONFIRMED").length },
          ]}
        />

        {rows.length === 0 ? (
          <p className="ph-empty">{tr("termSheet.noTermSheetsMatchFilter")}</p>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>{tr("common.termSheet")}</th>
                  <th>{side === "BUYER" ? tr("common.supplier") : tr("common.buyer")}</th>
                  <th className="at-num">{tr("common.value")}</th>
                  <th>{tr("common.version")}</th>
                  <th>{tr("common.status")}</th>
                  <th aria-label={tr("common.action")} />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const ts = r.termSheet;
                  const sla = computeSlaAlert(ts, r.contract);
                  const mine = needsMe(ts.status);
                  return (
                    <tr key={r.tx.code}>
                      <td>
                        <Link to={`/${area}/term-sheets/${r.tx.code}`} className="at-product">
                          <strong>
                            {ts.termSheetCode} · {kg(r.tx.quantity)} {dataLabel(r.tx.crop).toLowerCase()}
                          </strong>
                          <span>
                            {r.tx.code} · {dataLabel(r.tx.variety)}
                            {sla?.stage === "TERM_SHEET" && sla.overdue && (
                              <>
                                {" "}
                                · <Clock size={11} style={{ display: "inline", verticalAlign: "-1px" }} /> {tr("common.overdue")}
                              </>
                            )}
                          </span>
                        </Link>
                      </td>
                      <td className="at-plain">{side === "BUYER" ? r.tx.supplier : r.tx.buyer}</td>
                      <td className="at-num">
                        <strong>{vnd(r.tx.quantity * r.tx.price)}</strong>
                      </td>
                      <td className="at-plain">{ts.versionNumber > 0 ? tr("common.vVersionNumber", { versionNumber: ts.versionNumber }) : tr("common.draft")}</td>
                      <td>
                        <Pill tone={TERM_SHEET_STATUS_TONE[ts.status]}>{TERM_SHEET_STATUS_LABEL[ts.status]}</Pill>
                      </td>
                      <td className="at-action">
                        <Link to={`/${area}/term-sheets/${r.tx.code}`} className={mine ? "ph-btn ph-btn--primary" : "ph-btn"}>
                          {mine ? (side === "SUPPLIER" ? tr("termSheet.complete") : tr("common.review")) : tr("common.view")}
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

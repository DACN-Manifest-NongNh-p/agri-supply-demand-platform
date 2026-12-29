// Sectioned Contract clause viewer (9 mandatory sections split cleanly across tabs, SRD04-F04).
import { Facts } from "@/components/screens/Buyer/ui/parts";
import { COST_BEARER_LABEL, DELIVERY_METHOD_LABEL, formatIsoDate, kg, perKg, vnd } from "@/lib/contract/labels";
import type { Contract, TermSheetVersion } from "@/lib/contract/types";

export type ContractClauseGroup = "commercial" | "quality" | "legal";

export function ContractDocumentView({
  contract,
  version,
  group,
}: {
  contract: Contract;
  version: TermSheetVersion;
  group: ContractClauseGroup;
}) {
  const s = version.transactionSnapshot;
  const t = version.additionalTerms;

  return (
    <div className="ct-section-stack">
      {group === "commercial" && (
        <>
          <div className="ct-group">
            <div className="ct-group__head">
              <h3>1. Parties &amp; 2. Product</h3>
            </div>
            <Facts
              items={[
                ["Supplier", s.supplierName],
                ["Buyer", s.buyerName],
                ["Product", `${s.crop} · ${s.variety}`],
                ["Supply lot", s.lotCode],
                ["Quality declaration", `${s.qualitySummary} (Self-declared)`],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>3. Quantity, Price &amp; Value (Locked)</h3>
            </div>
            <Facts
              items={[
                ["Quantity", kg(s.quantity)],
                ["Unit price", `${perKg(s.agreedPrice)} (${s.currency})`],
                ["Total value", <strong>{vnd(s.totalAmount)}</strong>],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>5. Packaging, Storage &amp; Delivery</h3>
            </div>
            <Facts
              items={[
                ["Packaging", `${t.packaging.specification} (${t.packaging.material}${t.packaging.unitWeight ? `, ${t.packaging.unitWeight}` : ""})`],
                ["Storage", `${t.storage.temperature} · ${t.storage.preHandoverRequirement}`],
                ["Delivery", `${t.transportation.deliveryLocation} (${formatIsoDate(t.transportation.deliveryFrom)} → ${formatIsoDate(t.transportation.deliveryTo)})`],
                ["Method & cost", `${DELIVERY_METHOD_LABEL[t.transportation.deliveryMethod]} · Paid by ${COST_BEARER_LABEL[t.transportation.transportCostBy]}`],
              ]}
            />
          </div>
        </>
      )}

      {group === "quality" && (
        <>
          <div className="ct-group">
            <div className="ct-group__head">
              <h3>4. Inspection, Acceptance &amp; Rejection</h3>
            </div>
            <Facts
              items={[
                ["Inspection", `${t.inspection.method} · ${t.inspection.timingAndLocation}`],
                [
                  "Acceptance criteria",
                  <ul key="ac" className="lc-list">
                    {t.acceptance.criteria.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>,
                ],
                ["Tolerance & window", `${t.acceptance.tolerancePercent}% · ${t.acceptance.acceptanceWindow}`],
                ["Rejection", `${t.rejection.conditions} — ${t.rejection.handlingProcedure}`],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>6. Settlement &amp; Payment Schedule</h3>
            </div>
            <Facts
              items={[
                ["Method", t.settlement.paymentMethod],
                [
                  "Instalments",
                  <ul key="in" className="lc-list">
                    {t.settlement.instalments.map((item, idx) => (
                      <li key={idx}>
                        {item.label}: <strong>{item.percent}%</strong> (due {item.dueDays}d after settlement)
                      </li>
                    ))}
                  </ul>,
                ],
                ["Documents", t.settlement.requiredDocuments || "Delivery note, acceptance record, transfer slip"],
              ]}
            />
          </div>
        </>
      )}

      {group === "legal" && (
        <>
          <div className="ct-group">
            <div className="ct-group__head">
              <h3>7. Rights &amp; Obligations</h3>
            </div>
            <p className="ph-muted" style={{ margin: 0 }}>
              Supplier delivers produce conforming to the confirmed Supply Lot, packaging, storage and delivery window. Buyer inspects, records acceptance against the agreed criteria, and settles payment outside Farmora by the due dates.
            </p>
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>8. Penalties &amp; Disputes</h3>
            </div>
            <Facts
              items={[
                ["Penalties", t.otherTerms.penalties || "Per Vietnamese commercial law."],
                ["Dispute resolution", t.otherTerms.disputeResolution || "Negotiation with Farmora Coordinator; then competent court."],
                ["Notes", t.otherTerms.notes || undefined],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>9. Validity</h3>
            </div>
            <Facts
              items={[
                ["Effective date", formatIsoDate(contract.effectiveDate)],
                ["Expiry date", formatIsoDate(contract.expiryDate)],
                ["Source term sheet", `${contract.termSheetCode} (v${contract.termSheetVersionNumber})`],
              ]}
            />
          </div>

          <p className="ct-doc-disclaimer">
            Farmora standardizes templates and records bilateral platform confirmations. Farmora does not provide legal certification or process payment funds.
          </p>
        </>
      )}
    </div>
  );
}

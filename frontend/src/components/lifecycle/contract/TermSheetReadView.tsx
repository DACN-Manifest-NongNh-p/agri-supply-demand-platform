// Sectioned read-only display of Additional Commercial Terms (SRD04-D01, F03).
import { Facts } from "@/components/screens/Buyer/ui/parts";
import { COST_BEARER_LABEL, DELIVERY_METHOD_LABEL, formatIsoDate } from "@/lib/contract/labels";
import type { AdditionalTerms } from "@/lib/contract/types";

export function TermSheetReadView({ terms, section }: { terms: AdditionalTerms; section?: "logistics" | "quality" | "payment" }) {
  const show = (s: "logistics" | "quality" | "payment") => !section || section === s;

  return (
    <div className="ct-section-stack">
      {show("logistics") && (
        <>
          <div className="ct-group">
            <div className="ct-group__head">
              <h3>Packaging</h3>
            </div>
            <Facts
              items={[
                ["Specification", terms.packaging.specification || "—"],
                ["Material", terms.packaging.material || "—"],
                ["Unit weight", terms.packaging.unitWeight || "—"],
                ["Labelling", terms.packaging.labelling || "—"],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>Storage</h3>
            </div>
            <Facts
              items={[
                ["Temperature", terms.storage.temperature || "—"],
                ["Humidity & ventilation", terms.storage.humidityAndVentilation || "—"],
                ["Pre-handover", terms.storage.preHandoverRequirement || "—"],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>Transportation</h3>
            </div>
            <Facts
              items={[
                ["Delivery location", terms.transportation.deliveryLocation || "—"],
                ["Window", `${formatIsoDate(terms.transportation.deliveryFrom)} → ${formatIsoDate(terms.transportation.deliveryTo)}`],
                ["Method", DELIVERY_METHOD_LABEL[terms.transportation.deliveryMethod]],
                ["Transport paid by", COST_BEARER_LABEL[terms.transportation.transportCostBy]],
                ["Vehicle & loading", terms.transportation.vehicleAndLoading || "—"],
              ]}
            />
          </div>
        </>
      )}

      {show("quality") && (
        <>
          <div className="ct-group">
            <div className="ct-group__head">
              <h3>Inspection</h3>
            </div>
            <Facts
              items={[
                ["Method", terms.inspection.method || "—"],
                ["Timing & location", terms.inspection.timingAndLocation || "—"],
                ["Notes", terms.inspection.evaluationNotes || undefined],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>Acceptance</h3>
            </div>
            <Facts
              items={[
                [
                  "Criteria",
                  terms.acceptance.criteria.length > 0 ? (
                    <ul className="lc-list">
                      {terms.acceptance.criteria.map((c, idx) => (
                        <li key={idx}>{c}</li>
                      ))}
                    </ul>
                  ) : (
                    "—"
                  ),
                ],
                ["Tolerance", `${terms.acceptance.tolerancePercent}%`],
                ["Window", terms.acceptance.acceptanceWindow || "—"],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>Rejection</h3>
            </div>
            <Facts
              items={[
                ["Conditions", terms.rejection.conditions || "—"],
                ["Handling", terms.rejection.handlingProcedure || "—"],
              ]}
            />
          </div>
        </>
      )}

      {show("payment") && (
        <>
          <div className="ct-group">
            <div className="ct-group__head">
              <h3>Settlement &amp; Payment</h3>
            </div>
            <Facts
              items={[
                ["Method", terms.settlement.paymentMethod || "—"],
                [
                  "Instalments",
                  <ul key="inst" className="lc-list">
                    {terms.settlement.instalments.map((item, idx) => (
                      <li key={idx}>
                        {item.label}: <strong>{item.percent}%</strong> · {item.dueDays}d after settlement
                      </li>
                    ))}
                  </ul>,
                ],
                ["Documents", terms.settlement.requiredDocuments || "—"],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>Other terms</h3>
            </div>
            <Facts
              items={[
                ["Penalties", terms.otherTerms.penalties || "—"],
                ["Dispute resolution", terms.otherTerms.disputeResolution || "—"],
                ["Notes", terms.otherTerms.notes || undefined],
              ]}
            />
          </div>
        </>
      )}
    </div>
  );
}

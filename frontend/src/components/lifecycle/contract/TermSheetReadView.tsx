// Sectioned read-only display of Additional Commercial Terms (SRD04-D01, F03).
import { Facts } from "@/components/screens/Buyer/ui/parts";
import { COST_BEARER_LABEL, DELIVERY_METHOD_LABEL, formatIsoDate } from "@/lib/contract/labels";
import type { AdditionalTerms } from "@/lib/contract/types";
import { t } from "@/i18n";

export function TermSheetReadView({ terms, section }: { terms: AdditionalTerms; section?: "logistics" | "quality" | "payment" }) {
  const show = (s: "logistics" | "quality" | "payment") => !section || section === s;

  return (
    <div className="ct-section-stack">
      {show("logistics") && (
        <>
          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("common.packaging")}</h3>
            </div>
            <Facts
              items={[
                [t("common.specification"), terms.packaging.specification || "—"],
                [t("common.material"), terms.packaging.material || "—"],
                [t("common.unitWeight"), terms.packaging.unitWeight || "—"],
                [t("common.labelling"), terms.packaging.labelling || "—"],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("common.storage")}</h3>
            </div>
            <Facts
              items={[
                [t("common.temperature"), terms.storage.temperature || "—"],
                [t("common.humidityVentilation"), terms.storage.humidityAndVentilation || "—"],
                [t("common.preHandover"), terms.storage.preHandoverRequirement || "—"],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("common.transportation")}</h3>
            </div>
            <Facts
              items={[
                [t("common.deliveryLocation"), terms.transportation.deliveryLocation || "—"],
                [t("common.window"), `${formatIsoDate(terms.transportation.deliveryFrom)} → ${formatIsoDate(terms.transportation.deliveryTo)}`],
                [t("common.method"), DELIVERY_METHOD_LABEL[terms.transportation.deliveryMethod]],
                [t("termSheet.transportPaidBy"), COST_BEARER_LABEL[terms.transportation.transportCostBy]],
                [t("termSheet.vehicleLoading"), terms.transportation.vehicleAndLoading || "—"],
              ]}
            />
          </div>
        </>
      )}

      {show("quality") && (
        <>
          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("common.inspection")}</h3>
            </div>
            <Facts
              items={[
                [t("common.method"), terms.inspection.method || "—"],
                [t("termSheet.timingLocation"), terms.inspection.timingAndLocation || "—"],
                [t("common.notes"), terms.inspection.evaluationNotes || undefined],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("common.acceptance")}</h3>
            </div>
            <Facts
              items={[
                [
                  t("common.criteria"),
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
                [t("common.tolerance"), `${terms.acceptance.tolerancePercent}%`],
                [t("common.window"), terms.acceptance.acceptanceWindow || "—"],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("common.rejection")}</h3>
            </div>
            <Facts
              items={[
                [t("common.conditions"), terms.rejection.conditions || "—"],
                [t("termSheet.handling"), terms.rejection.handlingProcedure || "—"],
              ]}
            />
          </div>
        </>
      )}

      {show("payment") && (
        <>
          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("termSheet.settlementPayment")}</h3>
            </div>
            <Facts
              items={[
                [t("common.method"), terms.settlement.paymentMethod || "—"],
                [
                  t("common.instalments"),
                  <ul key="inst" className="lc-list">
                    {terms.settlement.instalments.map((item, idx) => (
                      <li key={idx}>
                        {item.label}: <strong>{item.percent}%</strong> {t("termSheet.dAfterSettlement", { dueDays: item.dueDays })}
                      </li>
                    ))}
                  </ul>,
                ],
                [t("common.documents"), terms.settlement.requiredDocuments || "—"],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("common.otherTerms")}</h3>
            </div>
            <Facts
              items={[
                [t("common.penalties"), terms.otherTerms.penalties || "—"],
                [t("common.disputeResolution"), terms.otherTerms.disputeResolution || "—"],
                [t("common.notes"), terms.otherTerms.notes || undefined],
              ]}
            />
          </div>
        </>
      )}
    </div>
  );
}

// Sectioned Contract clause viewer (9 mandatory sections split cleanly across tabs, SRD04-F04).
import { Facts } from "@/components/screens/Buyer/ui/parts";
import { COST_BEARER_LABEL, DELIVERY_METHOD_LABEL, formatIsoDate, kg, perKg, vnd } from "@/lib/contract/labels";
import type { Contract, TermSheetVersion } from "@/lib/contract/types";
import { dataLabel, t as tr } from "@/i18n";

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
              <h3>{tr("contract.part1Parties2Product")}</h3>
            </div>
            <Facts
              items={[
                [tr("common.supplier"), s.supplierName],
                [tr("common.buyer"), s.buyerName],
                [tr("common.product"), `${dataLabel(s.crop)} · ${dataLabel(s.variety)}`],
                [tr("common.supplyLot"), s.lotCode],
                [tr("contract.qualityDeclaration"), tr("contract.selfDeclared", { qualitySummary: s.qualitySummary })],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{tr("contract.part3QuantityPriceValueLocked")}</h3>
            </div>
            <Facts
              items={[
                [tr("common.quantity"), kg(s.quantity)],
                [tr("contract.unitPrice"), `${perKg(s.agreedPrice)} (${s.currency})`],
                [tr("common.totalValue"), <strong>{vnd(s.totalAmount)}</strong>],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{tr("contract.part5PackagingStorageDelivery")}</h3>
            </div>
            <Facts
              items={[
                [tr("common.packaging"), `${t.packaging.specification} (${t.packaging.material}${t.packaging.unitWeight ? `, ${t.packaging.unitWeight}` : ""})`],
                [tr("common.storage"), `${t.storage.temperature} · ${t.storage.preHandoverRequirement}`],
                [tr("common.delivery"), `${t.transportation.deliveryLocation} (${formatIsoDate(t.transportation.deliveryFrom)} → ${formatIsoDate(t.transportation.deliveryTo)})`],
                [tr("contract.methodCost"), tr("contract.deliveryMethodPaidByCostBearer", { deliveryMethod: DELIVERY_METHOD_LABEL[t.transportation.deliveryMethod], costBearer: COST_BEARER_LABEL[t.transportation.transportCostBy] })],
              ]}
            />
          </div>
        </>
      )}

      {group === "quality" && (
        <>
          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{tr("contract.part4InspectionAcceptanceRejection")}</h3>
            </div>
            <Facts
              items={[
                [tr("common.inspection"), `${t.inspection.method} · ${t.inspection.timingAndLocation}`],
                [
                  tr("common.acceptanceCriteria"),
                  <ul key="ac" className="lc-list">
                    {t.acceptance.criteria.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>,
                ],
                [tr("contract.toleranceWindow"), `${t.acceptance.tolerancePercent}% · ${t.acceptance.acceptanceWindow}`],
                [tr("common.rejection"), `${t.rejection.conditions} — ${t.rejection.handlingProcedure}`],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{tr("contract.part6SettlementPaymentSchedule")}</h3>
            </div>
            <Facts
              items={[
                [tr("common.method"), t.settlement.paymentMethod],
                [
                  tr("common.instalments"),
                  <ul key="in" className="lc-list">
                    {t.settlement.instalments.map((item, idx) => (
                      <li key={idx}>
                        {item.label}: <strong>{item.percent}%</strong> {tr("contract.dueDAfterSettlement", { dueDays: item.dueDays })}
                      </li>
                    ))}
                  </ul>,
                ],
                [tr("common.documents"), t.settlement.requiredDocuments || tr("common.deliveryNoteAcceptanceRecordTransferSlip")],
              ]}
            />
          </div>
        </>
      )}

      {group === "legal" && (
        <>
          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{tr("contract.part7RightsObligations")}</h3>
            </div>
            <p className="ph-muted" style={{ margin: 0 }}>
              {tr("contract.supplierDeliversProduceConformingConfirmedSupply")}
            </p>
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{tr("contract.part8PenaltiesDisputes")}</h3>
            </div>
            <Facts
              items={[
                [tr("common.penalties"), t.otherTerms.penalties || tr("contract.perVietnameseCommercialLaw")],
                [tr("common.disputeResolution"), t.otherTerms.disputeResolution || tr("contract.negotiationFarmoraCoordinatorCompetentCourt")],
                [tr("common.notes"), t.otherTerms.notes || undefined],
              ]}
            />
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{tr("contract.part9Validity")}</h3>
            </div>
            <Facts
              items={[
                [tr("contract.effectiveDate"), formatIsoDate(contract.effectiveDate)],
                [tr("contract.expiryDate"), formatIsoDate(contract.expiryDate)],
                [tr("contract.sourceTermSheet"), `${contract.termSheetCode} (v${contract.termSheetVersionNumber})`],
              ]}
            />
          </div>

          <p className="ct-doc-disclaimer">
            {tr("contract.farmoraStandardizesTemplatesRecordsBilateralPlatform")}
          </p>
        </>
      )}
    </div>
  );
}

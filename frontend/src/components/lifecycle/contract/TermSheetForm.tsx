// Step-based Supplier editor for Additional Commercial Terms (SRD04-F02).
// Save Draft and Submit live in the top-right PageHead bar for fast access without scrolling.
import { ArrowLeft, ArrowRight, Plus, Trash2 } from "lucide-react";
import { Field } from "@/components/screens/Buyer/ui/parts";
import { COST_BEARER_LABEL, DELIVERY_METHOD_LABEL } from "@/lib/contract/labels";
import type { AdditionalTerms, DeliveryMethod, TermSheet, TransportCostBearer } from "@/lib/contract/types";
import { RULES } from "@/lib/site";
import { TermSummaryGrid, type TermStep } from "./ContractParts";
import { t } from "@/i18n";

type Props = {
  termSheet: TermSheet;
  terms: AdditionalTerms;
  step: TermStep;
  errors: Record<string, string>;
  changeReason: string;
  onChangeTerms: (next: AdditionalTerms) => void;
  onChangeReason: (value: string) => void;
  onStepChange: (step: TermStep) => void;
};

const STEP_ORDER: TermStep[] = ["logistics", "quality", "payment", "summary"];

export function TermSheetForm({
  termSheet,
  terms,
  step,
  errors,
  changeReason,
  onChangeTerms,
  onChangeReason,
  onStepChange,
}: Props) {
  const isRevision = termSheet.status === "REVISION_REQUESTED";

  const updateGroup = <K extends keyof AdditionalTerms>(group: K, patch: Partial<AdditionalTerms[K]>) => {
    onChangeTerms({ ...terms, [group]: { ...terms[group], ...patch } });
  };

  const instalments = terms.settlement.instalments;
  const totalPercent = instalments.reduce((sum, item) => sum + (Number(item.percent) || 0), 0);
  const idx = STEP_ORDER.indexOf(step);

  return (
    <div className="ct-section-stack">
      {step === "logistics" && (
        <>
          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("common.packaging")}</h3>
            </div>
            <div className="bf-grid">
              <Field label={t("common.specification")} required error={errors["packaging.specification"]} wide>
                <input
                  value={terms.packaging.specification}
                  placeholder={t("termSheet.eG20KgLinedCrates")}
                  onChange={(e) => updateGroup("packaging", { specification: e.target.value })}
                />
              </Field>
              <Field label={t("common.material")} required error={errors["packaging.material"]}>
                <input
                  value={terms.packaging.material}
                  placeholder={t("termSheet.eGVentilatedPlasticCrates")}
                  onChange={(e) => updateGroup("packaging", { material: e.target.value })}
                />
              </Field>
              <Field label={t("common.unitWeight")}>
                <input
                  value={terms.packaging.unitWeight}
                  placeholder={t("common.crateOf20Kg")}
                  onChange={(e) => updateGroup("packaging", { unitWeight: e.target.value })}
                />
              </Field>
              <Field label={t("common.labelling")} wide>
                <input
                  value={terms.packaging.labelling}
                  placeholder={t("termSheet.lotCodeHarvestDateNetWeight")}
                  onChange={(e) => updateGroup("packaging", { labelling: e.target.value })}
                />
              </Field>
            </div>
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("common.storage")}</h3>
            </div>
            <div className="bf-grid">
              <Field label={t("common.temperature")} required error={errors["storage.temperature"]}>
                <input
                  value={terms.storage.temperature}
                  placeholder="e.g. 8–12 °C"
                  onChange={(e) => updateGroup("storage", { temperature: e.target.value })}
                />
              </Field>
              <Field label={t("common.humidityVentilation")}>
                <input
                  value={terms.storage.humidityAndVentilation}
                  placeholder={t("common.humidity85To90Ventilated")}
                  onChange={(e) => updateGroup("storage", { humidityAndVentilation: e.target.value })}
                />
              </Field>
              <Field label={t("termSheet.preHandoverStorage")} required error={errors["storage.preHandoverRequirement"]} wide>
                <input
                  value={terms.storage.preHandoverRequirement}
                  placeholder={t("termSheet.eGPreCooledPackhouseWithin")}
                  onChange={(e) => updateGroup("storage", { preHandoverRequirement: e.target.value })}
                />
              </Field>
            </div>
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("common.transportation")}</h3>
            </div>
            <div className="bf-grid">
              <Field label={t("common.deliveryLocation")} required error={errors["transportation.deliveryLocation"]} wide>
                <input
                  value={terms.transportation.deliveryLocation}
                  onChange={(e) => updateGroup("transportation", { deliveryLocation: e.target.value })}
                />
              </Field>
              <Field label={t("termSheet.deliveryFrom")} required error={errors["transportation.deliveryWindow"]}>
                <input
                  type="date"
                  value={terms.transportation.deliveryFrom}
                  onChange={(e) => updateGroup("transportation", { deliveryFrom: e.target.value })}
                />
              </Field>
              <Field label={t("termSheet.deliveryTo")} required>
                <input
                  type="date"
                  value={terms.transportation.deliveryTo}
                  onChange={(e) => updateGroup("transportation", { deliveryTo: e.target.value })}
                />
              </Field>
              <Field label={t("common.deliveryMethod")} required>
                <select
                  value={terms.transportation.deliveryMethod}
                  onChange={(e) => updateGroup("transportation", { deliveryMethod: e.target.value as DeliveryMethod })}
                >
                  {(Object.entries(DELIVERY_METHOD_LABEL) as [DeliveryMethod, string][]).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("termSheet.transportPaidBy")} required>
                <select
                  value={terms.transportation.transportCostBy}
                  onChange={(e) => updateGroup("transportation", { transportCostBy: e.target.value as TransportCostBearer })}
                >
                  {(Object.entries(COST_BEARER_LABEL) as [TransportCostBearer, string][]).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("termSheet.vehicleLoading")} wide>
                <input
                  value={terms.transportation.vehicleAndLoading}
                  placeholder={t("termSheet.eGRefrigeratedTruckSupplierLoads")}
                  onChange={(e) => updateGroup("transportation", { vehicleAndLoading: e.target.value })}
                />
              </Field>
            </div>
          </div>
        </>
      )}

      {step === "quality" && (
        <>
          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("common.inspection")}</h3>
            </div>
            <div className="bf-grid">
              <Field label={t("common.method")} required error={errors["inspection.method"]} wide>
                <input
                  value={terms.inspection.method}
                  placeholder={t("termSheet.eGVisualCheck5Random")}
                  onChange={(e) => updateGroup("inspection", { method: e.target.value })}
                />
              </Field>
              <Field label={t("termSheet.timingLocation")} required error={errors["inspection.timingAndLocation"]} wide>
                <input
                  value={terms.inspection.timingAndLocation}
                  placeholder={t("termSheet.eGUponArrivalBuyersReceiving")}
                  onChange={(e) => updateGroup("inspection", { timingAndLocation: e.target.value })}
                />
              </Field>
            </div>
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("common.acceptance")}</h3>
            </div>
            <div className="bf-grid">
              <Field label={t("termSheet.criteriaOnePerLine")} required error={errors["acceptance.criteria"]} wide>
                <textarea
                  rows={4}
                  value={terms.acceptance.criteria.join("\n")}
                  onChange={(e) => updateGroup("acceptance", { criteria: e.target.value.split("\n") })}
                />
              </Field>
              <Field
                label={t("termSheet.quantityTolerance")}
                required
                error={errors["acceptance.tolerancePercent"]}
                hint={t("termSheet.toleranceRange", { quantityTolerancePercent: RULES.quantityTolerancePercent })}
              >
                <input
                  type="number"
                  min={0}
                  max={20}
                  step={0.5}
                  value={terms.acceptance.tolerancePercent}
                  onChange={(e) => updateGroup("acceptance", { tolerancePercent: Number(e.target.value) })}
                />
              </Field>
              <Field label={t("common.acceptanceWindow")} required error={errors["acceptance.acceptanceWindow"]}>
                <input
                  value={terms.acceptance.acceptanceWindow}
                  placeholder={t("termSheet.within24hOfArrival")}
                  onChange={(e) => updateGroup("acceptance", { acceptanceWindow: e.target.value })}
                />
              </Field>
            </div>
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("common.rejection")}</h3>
            </div>
            <div className="bf-grid">
              <Field label={t("common.conditions")} required error={errors["rejection.conditions"]} wide>
                <textarea
                  rows={2}
                  value={terms.rejection.conditions}
                  placeholder={t("termSheet.whenPartialFullRejectionApplies")}
                  onChange={(e) => updateGroup("rejection", { conditions: e.target.value })}
                />
              </Field>
              <Field label={t("termSheet.handlingProcedure")} required error={errors["rejection.handlingProcedure"]} wide>
                <textarea
                  rows={2}
                  value={terms.rejection.handlingProcedure}
                  placeholder={t("termSheet.discrepancyRecordReturnResponsibility")}
                  onChange={(e) => updateGroup("rejection", { handlingProcedure: e.target.value })}
                />
              </Field>
            </div>
          </div>
        </>
      )}

      {step === "payment" && (
        <>
          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("termSheet.settlementPayment")}</h3>
              <small className="ph-muted">{t("termSheet.totalTotalPercent", { totalPercent })}</small>
            </div>
            <div className="bf-grid">
              <Field label={t("termSheet.paymentMethod")} required error={errors["settlement.paymentMethod"]}>
                <input
                  value={terms.settlement.paymentMethod}
                  placeholder={t("common.bankTransfer")}
                  onChange={(e) => updateGroup("settlement", { paymentMethod: e.target.value })}
                />
              </Field>
              <Field label={t("termSheet.requiredDocuments")}>
                <input
                  value={terms.settlement.requiredDocuments}
                  placeholder={t("common.deliveryNoteAcceptanceRecordTransferSlip")}
                  onChange={(e) => updateGroup("settlement", { requiredDocuments: e.target.value })}
                />
              </Field>
              <Field label={t("termSheet.instalmentsMustTotal100")} required error={errors["settlement.instalments"]} wide group>
                <div className="lc-rows">
                  {instalments.map((item, i) => (
                    <div key={i} className="lc-row">
                      <input
                        aria-label={t("termSheet.instalmentName")}
                        value={item.label}
                        onChange={(e) =>
                          updateGroup("settlement", {
                            instalments: instalments.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)),
                          })
                        }
                      />
                      <input
                        aria-label={t("termSheet.share")}
                        type="number"
                        min={1}
                        max={100}
                        value={item.percent}
                        onChange={(e) =>
                          updateGroup("settlement", {
                            instalments: instalments.map((x, j) => (j === i ? { ...x, percent: Number(e.target.value) } : x)),
                          })
                        }
                      />
                      <span>%</span>
                      <input
                        aria-label={t("termSheet.dueDays")}
                        type="number"
                        min={0}
                        value={item.dueDays}
                        onChange={(e) =>
                          updateGroup("settlement", {
                            instalments: instalments.map((x, j) => (j === i ? { ...x, dueDays: Number(e.target.value) } : x)),
                          })
                        }
                      />
                      <span>{t("common.days")}</span>
                      {instalments.length > 1 && (
                        <button
                          type="button"
                          className="ph-btn ph-btn--icon"
                          aria-label={t("termSheet.removeInstalment")}
                          onClick={() => updateGroup("settlement", { instalments: instalments.filter((_, j) => j !== i) })}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    className="ph-link-btn"
                    onClick={() =>
                      updateGroup("settlement", {
                        instalments: [...instalments, { label: t("termSheet.instalmentInstalments", { instalments: instalments.length + 1 }), percent: 0, dueDays: 14 }],
                      })
                    }
                  >
                    <Plus size={14} /> {t("termSheet.addInstalment")}
                  </button>
                </div>
              </Field>
            </div>
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>{t("termSheet.otherTermsOptional")}</h3>
            </div>
            <div className="bf-grid">
              <Field label={t("common.penalties")} wide>
                <input
                  value={terms.otherTerms.penalties}
                  placeholder={t("termSheet.eG01PerDay")}
                  onChange={(e) => updateGroup("otherTerms", { penalties: e.target.value })}
                />
              </Field>
              <Field label={t("common.disputeResolution")} wide>
                <input
                  value={terms.otherTerms.disputeResolution}
                  onChange={(e) => updateGroup("otherTerms", { disputeResolution: e.target.value })}
                />
              </Field>
              <Field label={t("termSheet.additionalNotes")} wide>
                <textarea rows={2} value={terms.otherTerms.notes} onChange={(e) => updateGroup("otherTerms", { notes: e.target.value })} />
              </Field>
            </div>
          </div>
        </>
      )}

      {step === "summary" && (
        <>
          <TermSummaryGrid snapshot={termSheet.transactionSnapshot} terms={terms} onEditStep={onStepChange} />
          {isRevision && (
            <div className="ct-group">
              <div className="ct-group__head">
                <h3>{t("termSheet.revisionNoteVersion", { versionNumber: termSheet.versionNumber + 1 })}</h3>
              </div>
              <Field label={t("termSheet.summaryOfChanges")} required error={errors.changeReason} wide>
                <textarea
                  rows={2}
                  value={changeReason}
                  placeholder={t("termSheet.brieflyStateUpdated")}
                  onChange={(e) => onChangeReason(e.target.value)}
                />
              </Field>
            </div>
          )}
        </>
      )}

      <div className="ct-step-foot">
        <div>
          {idx > 0 && (
            <button type="button" className="ph-btn" onClick={() => onStepChange(STEP_ORDER[idx - 1])}>
              <ArrowLeft size={14} aria-hidden="true" /> {t("common.previous")}
            </button>
          )}
        </div>
        <div>
          {idx < STEP_ORDER.length - 1 && (
            <button type="button" className="ph-btn ph-btn--primary" onClick={() => onStepChange(STEP_ORDER[idx + 1])}>
              {t("common.next")} <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Step-based Supplier editor for Additional Commercial Terms (SRD04-F02).
// Save Draft and Submit live in the top-right PageHead bar for fast access without scrolling.
import { ArrowLeft, ArrowRight, Plus, Trash2 } from "lucide-react";
import { Field } from "@/components/screens/Buyer/ui/parts";
import { COST_BEARER_LABEL, DELIVERY_METHOD_LABEL } from "@/lib/contract/labels";
import type { AdditionalTerms, DeliveryMethod, TermSheet, TransportCostBearer } from "@/lib/contract/types";
import { RULES } from "@/lib/site";
import { TermSummaryGrid, type TermStep } from "./ContractParts";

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
              <h3>Packaging</h3>
            </div>
            <div className="bf-grid">
              <Field label="Specification" required error={errors["packaging.specification"]} wide>
                <input
                  value={terms.packaging.specification}
                  placeholder="e.g. 20 kg lined crates, stacked max 5 high"
                  onChange={(e) => updateGroup("packaging", { specification: e.target.value })}
                />
              </Field>
              <Field label="Material" required error={errors["packaging.material"]}>
                <input
                  value={terms.packaging.material}
                  placeholder="e.g. Ventilated plastic crates"
                  onChange={(e) => updateGroup("packaging", { material: e.target.value })}
                />
              </Field>
              <Field label="Unit weight">
                <input
                  value={terms.packaging.unitWeight}
                  placeholder="20 kg / crate"
                  onChange={(e) => updateGroup("packaging", { unitWeight: e.target.value })}
                />
              </Field>
              <Field label="Labelling" wide>
                <input
                  value={terms.packaging.labelling}
                  placeholder="Lot code, harvest date, net weight"
                  onChange={(e) => updateGroup("packaging", { labelling: e.target.value })}
                />
              </Field>
            </div>
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>Storage</h3>
            </div>
            <div className="bf-grid">
              <Field label="Temperature" required error={errors["storage.temperature"]}>
                <input
                  value={terms.storage.temperature}
                  placeholder="e.g. 8–12 °C"
                  onChange={(e) => updateGroup("storage", { temperature: e.target.value })}
                />
              </Field>
              <Field label="Humidity & ventilation">
                <input
                  value={terms.storage.humidityAndVentilation}
                  placeholder="85–90% RH, ventilated"
                  onChange={(e) => updateGroup("storage", { humidityAndVentilation: e.target.value })}
                />
              </Field>
              <Field label="Pre-handover storage" required error={errors["storage.preHandoverRequirement"]} wide>
                <input
                  value={terms.storage.preHandoverRequirement}
                  placeholder="e.g. Pre-cooled at packhouse within 4h of harvest"
                  onChange={(e) => updateGroup("storage", { preHandoverRequirement: e.target.value })}
                />
              </Field>
            </div>
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>Transportation</h3>
            </div>
            <div className="bf-grid">
              <Field label="Delivery location" required error={errors["transportation.deliveryLocation"]} wide>
                <input
                  value={terms.transportation.deliveryLocation}
                  onChange={(e) => updateGroup("transportation", { deliveryLocation: e.target.value })}
                />
              </Field>
              <Field label="Delivery from" required error={errors["transportation.deliveryWindow"]}>
                <input
                  type="date"
                  value={terms.transportation.deliveryFrom}
                  onChange={(e) => updateGroup("transportation", { deliveryFrom: e.target.value })}
                />
              </Field>
              <Field label="Delivery to" required>
                <input
                  type="date"
                  value={terms.transportation.deliveryTo}
                  onChange={(e) => updateGroup("transportation", { deliveryTo: e.target.value })}
                />
              </Field>
              <Field label="Delivery method" required>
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
              <Field label="Transport paid by" required>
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
              <Field label="Vehicle & loading" wide>
                <input
                  value={terms.transportation.vehicleAndLoading}
                  placeholder="e.g. Refrigerated truck; supplier loads, buyer unloads"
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
              <h3>Inspection</h3>
            </div>
            <div className="bf-grid">
              <Field label="Method" required error={errors["inspection.method"]} wide>
                <input
                  value={terms.inspection.method}
                  placeholder="e.g. Visual check + 5% random sampling"
                  onChange={(e) => updateGroup("inspection", { method: e.target.value })}
                />
              </Field>
              <Field label="Timing & location" required error={errors["inspection.timingAndLocation"]} wide>
                <input
                  value={terms.inspection.timingAndLocation}
                  placeholder="e.g. Upon arrival at buyer's receiving dock"
                  onChange={(e) => updateGroup("inspection", { timingAndLocation: e.target.value })}
                />
              </Field>
            </div>
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>Acceptance</h3>
            </div>
            <div className="bf-grid">
              <Field label="Criteria (one per line)" required error={errors["acceptance.criteria"]} wide>
                <textarea
                  rows={4}
                  value={terms.acceptance.criteria.join("\n")}
                  onChange={(e) => updateGroup("acceptance", { criteria: e.target.value.split("\n") })}
                />
              </Field>
              <Field
                label="Quantity tolerance (%)"
                required
                error={errors["acceptance.tolerancePercent"]}
                hint={`0–20% · Default ${RULES.quantityTolerancePercent}%`}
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
              <Field label="Acceptance window" required error={errors["acceptance.acceptanceWindow"]}>
                <input
                  value={terms.acceptance.acceptanceWindow}
                  placeholder="Within 24h of arrival"
                  onChange={(e) => updateGroup("acceptance", { acceptanceWindow: e.target.value })}
                />
              </Field>
            </div>
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>Rejection</h3>
            </div>
            <div className="bf-grid">
              <Field label="Conditions" required error={errors["rejection.conditions"]} wide>
                <textarea
                  rows={2}
                  value={terms.rejection.conditions}
                  placeholder="When partial or full rejection applies"
                  onChange={(e) => updateGroup("rejection", { conditions: e.target.value })}
                />
              </Field>
              <Field label="Handling procedure" required error={errors["rejection.handlingProcedure"]} wide>
                <textarea
                  rows={2}
                  value={terms.rejection.handlingProcedure}
                  placeholder="Discrepancy record & return responsibility"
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
              <h3>Settlement &amp; Payment</h3>
              <small className="ph-muted">Total: {totalPercent}%</small>
            </div>
            <div className="bf-grid">
              <Field label="Payment method" required error={errors["settlement.paymentMethod"]}>
                <input
                  value={terms.settlement.paymentMethod}
                  placeholder="Bank transfer"
                  onChange={(e) => updateGroup("settlement", { paymentMethod: e.target.value })}
                />
              </Field>
              <Field label="Required documents">
                <input
                  value={terms.settlement.requiredDocuments}
                  placeholder="Delivery note, acceptance record, transfer slip"
                  onChange={(e) => updateGroup("settlement", { requiredDocuments: e.target.value })}
                />
              </Field>
              <Field label="Instalments (must total 100%)" required error={errors["settlement.instalments"]} wide group>
                <div className="lc-rows">
                  {instalments.map((item, i) => (
                    <div key={i} className="lc-row">
                      <input
                        aria-label="Instalment name"
                        value={item.label}
                        onChange={(e) =>
                          updateGroup("settlement", {
                            instalments: instalments.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)),
                          })
                        }
                      />
                      <input
                        aria-label="Share (%)"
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
                        aria-label="Due days"
                        type="number"
                        min={0}
                        value={item.dueDays}
                        onChange={(e) =>
                          updateGroup("settlement", {
                            instalments: instalments.map((x, j) => (j === i ? { ...x, dueDays: Number(e.target.value) } : x)),
                          })
                        }
                      />
                      <span>days</span>
                      {instalments.length > 1 && (
                        <button
                          type="button"
                          className="ph-btn ph-btn--icon"
                          aria-label="Remove instalment"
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
                        instalments: [...instalments, { label: `Instalment ${instalments.length + 1}`, percent: 0, dueDays: 14 }],
                      })
                    }
                  >
                    <Plus size={14} /> Add instalment
                  </button>
                </div>
              </Field>
            </div>
          </div>

          <div className="ct-group">
            <div className="ct-group__head">
              <h3>Other terms (Optional)</h3>
            </div>
            <div className="bf-grid">
              <Field label="Penalties" wide>
                <input
                  value={terms.otherTerms.penalties}
                  placeholder="e.g. 0.1% per day of late delivery"
                  onChange={(e) => updateGroup("otherTerms", { penalties: e.target.value })}
                />
              </Field>
              <Field label="Dispute resolution" wide>
                <input
                  value={terms.otherTerms.disputeResolution}
                  onChange={(e) => updateGroup("otherTerms", { disputeResolution: e.target.value })}
                />
              </Field>
              <Field label="Additional notes" wide>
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
                <h3>Revision note (Version {termSheet.versionNumber + 1})</h3>
              </div>
              <Field label="Summary of changes" required error={errors.changeReason} wide>
                <textarea
                  rows={2}
                  value={changeReason}
                  placeholder="Briefly state what was updated"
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
              <ArrowLeft size={14} aria-hidden="true" /> Previous
            </button>
          )}
        </div>
        <div>
          {idx < STEP_ORDER.length - 1 && (
            <button type="button" className="ph-btn ph-btn--primary" onClick={() => onStepChange(STEP_ORDER[idx + 1])}>
              Next <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Write a supply lot (SRD02-F03 → F07), in steps: basics, quality and evidence, supply terms, then the publication
// check. A draft saves step by step; a published lot opens only the field groups its state allows (SRD-02 §5.7)
// and saves as one change with a reason, as a new version.
import { useMemo, useState, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Camera, CircleCheck, ExternalLink, Lock, Trash2, Upload } from "lucide-react";
import { Field, PageHead, Pill } from "../../Buyer/ui/parts";
import { AddressSearch, LoadFailed, Loading, ProvinceInput, ServerProblem } from "@/components/verification/VerificationKit";
import { lotApi, planApi, useCatalog } from "@/lib/supply/api";
import { cropName, day, DELIVERY_LABEL, EVIDENCE_LABEL, options, PACKAGING_LABEL, qty, SEASON_LABEL, todayIso, when } from "@/lib/supply/labels";
import type { EditGroup, EvidenceType, Lot, LotBasics, LotQuality, LotTerms, Plan, PublishCheck } from "@/lib/supply/types";
import { useAction, useResource, type Problem } from "@/lib/verification/api";
import { fieldError } from "@/lib/supply/errors";

type Step = "basics" | "quality" | "terms" | "review";
const STEPS: { id: Step; label: string }[] = [
  { id: "basics", label: "Basics" },
  { id: "quality", label: "Quality & evidence" },
  { id: "terms", label: "Supply terms" },
  { id: "review", label: "Check & publish" },
];

const num = (value: string) => (value === "" ? null : Number(value));

const emptyBasics = (unit = "KG"): LotBasics => ({
  lotName: "",
  description: "",
  additionalInfo: "",
  additionalSupply: "",
  totalQuantity: null,
  quantityUnit: unit,
  harvestDate: "",
  expectedHarvestDate: "",
  availableFrom: "",
  availableUntil: "",
});

const basicsOf = (lot: Lot): LotBasics => ({
  lotName: lot.lotName ?? "",
  description: lot.description ?? "",
  additionalInfo: lot.additionalInfo ?? "",
  additionalSupply: lot.additionalSupply ?? "",
  totalQuantity: lot.totalQuantity,
  quantityUnit: lot.quantityUnit,
  harvestDate: lot.harvestDate ?? "",
  expectedHarvestDate: lot.expectedHarvestDate ?? "",
  availableFrom: lot.availableFrom ?? "",
  availableUntil: lot.availableUntil ?? "",
});

const qualityOf = (lot: Lot): LotQuality => ({
  gradeCode: lot.grade?.code ?? "",
  attributes: Object.fromEntries(lot.quality.filter((item) => item.value !== null).map((item) => [item.attribute, item.value as string])),
  standards: lot.standards.map((item) => ({ standardCode: item.standardCode, otherName: item.otherName, certificateEvidenceId: item.certificateEvidenceId })),
  packagingType: lot.packagingType ?? "",
  packagingSpec: lot.packagingSpec ?? "",
  storageCondition: lot.storageCondition ?? "",
  storageTemperature: lot.storageTemperature ?? "",
});

const termsOf = (lot: Lot): LotTerms => ({
  askingPrice: lot.terms?.askingPrice ?? null,
  currency: lot.terms?.currency ?? "VND",
  priceUnit: lot.terms?.priceUnit ?? "VND_PER_KG",
  priceNote: lot.terms?.priceNote ?? "",
  deliveryProvince: lot.terms?.deliveryProvince ?? "",
  deliveryWard: lot.terms?.deliveryWard ?? "",
  deliveryAddress: lot.terms?.deliveryAddress ?? "",
  deliveryLocationSource: lot.terms?.deliveryLocationSource ?? "",
  deliveryPlaceRef: lot.terms?.deliveryPlaceRef ?? "",
  deliveryLatitude: lot.terms?.deliveryLatitude ?? null,
  deliveryLongitude: lot.terms?.deliveryLongitude ?? null,
  deliveryMethod: lot.terms?.deliveryMethod ?? "",
  transportConditions: lot.terms?.transportConditions ?? "",
  transitStorageConditions: lot.terms?.transitStorageConditions ?? "",
  partialSupplyAllowed: lot.terms?.partialSupplyAllowed ?? true,
  minimumOrderQuantity: lot.minimumOrderQuantity,
  offerValidUntil: lot.terms?.offerValidUntil ?? "",
  termsDescription: lot.terms?.termsDescription ?? "",
});

/** Which error keys belong to which step, to send the supplier where a problem is. */
const stepOf = (key: string): Step => (key.startsWith("quality") || key === "evidence" || key === "accuracy" ? "quality" : key.startsWith("terms") ? "terms" : "basics");

export default function LotEditorPage() {
  const { id } = useParams();
  const lot = useResource(() => (id ? lotApi.get(id) : Promise.resolve(null)), [id]);
  if (id && lot.loading && !lot.data) return <main className="ph-main"><Loading label="Loading the lot…" /></main>;
  if (id && (lot.error || !lot.data)) return <main className="ph-main"><LoadFailed problem={lot.error ?? { message: "Not found", fields: {} }} onRetry={() => void lot.reload()} /></main>;
  if (!lot.data) return <NewLot />;
  return <LotEditor key={lot.data.id} initial={lot.data} />;
}

// ── A new lot: choose the plan, write the basics ────────────────────────────────

function NewLot() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const plans = useResource(() => planApi.list({ usable: true }), []);
  const [chosenPlan, setPlanId] = useState(params.get("plan") ?? "");
  // The supplier's only usable plan is chosen for them.
  const planId = chosenPlan || (plans.data?.length === 1 ? plans.data[0].id : "");
  const plan = (plans.data ?? []).find((item) => item.id === planId);
  // An empty unit means "the plan's unit" until the supplier picks one.
  const [draftBasics, setBasics] = useState<LotBasics>(emptyBasics(""));
  const basics = draftBasics.quantityUnit ? draftBasics : { ...draftBasics, quantityUnit: plan?.quantityUnit ?? "KG" };
  const action = useAction();

  const create = async () => {
    if (!planId) {
      action.setProblem({ message: "Choose a production plan", fields: { productionPlanId: "Choose a production plan" } });
      return;
    }
    const created = await action.run("create", () => lotApi.create(planId, basics));
    if (created) navigate(`/supplier/lots/${created.id}/edit?step=quality`, { replace: true });
  };

  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/lots" className="ph-back">
        <ArrowLeft size={16} /> Supply lots
      </Link>
      <PageHead eyebrow="New supply lot" title={plan ? `${cropName(plan.productName, plan.productNameVi)} · ${plan.varietyName}` : "Which plan is this lot from?"} summary="Start with the basics; quality, evidence and terms come next. Nothing is shown to buyers until you publish." />
      <StepBar current="basics" disabled />
      {plans.loading && !plans.data ? (
        <Loading label="Loading your plans…" />
      ) : (plans.data ?? []).length === 0 ? (
        <p className="bf-gate">
          A lot comes from an active production plan on a verified area. <Link to="/supplier/plans/new">Create a plan</Link>
        </p>
      ) : (
        <form
          className="lc-form"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <section className="ph-card bf-form-section">
            <h2>Production plan</h2>
            <div className="bf-grid">
              <Field label="Plan" required wide error={fieldError(action.problem, "productionPlanId")}>
                <select value={planId} onChange={(event) => setPlanId(event.target.value)}>
                  <option value="">Choose…</option>
                  {(plans.data ?? []).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.planCode} · {cropName(item.productName, item.productNameVi)} {item.varietyName} · {item.area.areaName} · {SEASON_LABEL[item.season]} {item.productionYear}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {plan && <PlanOrigin plan={plan} />}
          </section>
          <BasicsSection basics={basics} onChange={setBasics} problem={action.problem} plan={plan} can={() => true} />
          <ServerProblem problem={action.problem} />
          <div className="bf-actions">
            <Link to="/supplier/lots" className="ph-btn">
              Cancel
            </Link>
            <button type="submit" className="ph-btn ph-btn--primary" disabled={action.busy !== null}>
              {action.busy ? "Saving…" : "Save draft and continue"}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}

function PlanOrigin({ plan }: { plan: Plan }) {
  return (
    <p className="sm-callout">
      From <strong>{plan.area.areaCode}</strong> · {plan.area.areaName} · production {day(plan.productionStart)} – {day(plan.productionEnd)} · expected {qty(plan.expectedQuantity, plan.quantityUnit)}, {qty(plan.declaredQuantity, plan.quantityUnit)} already in lots. Area, crop and variety come from the plan.
    </p>
  );
}

// ── Editing a draft or changing a published lot ────────────────────────────────

function LotEditor({ initial }: { initial: Lot }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [lot, setLot] = useState(initial);
  const draft = lot.status === "DRAFT";
  const step = (params.get("step") as Step) ?? "basics";
  const go = (next: Step) => setParams({ step: next }, { replace: true });
  const [basics, setBasics] = useState(() => basicsOf(initial));
  const [quality, setQuality] = useState(() => qualityOf(initial));
  const [terms, setTerms] = useState(() => termsOf(initial));
  const [reason, setReason] = useState("");
  const [confirmAccuracy, setConfirmAccuracy] = useState(false);
  const [overPlanReason, setOverPlanReason] = useState("");
  const action = useAction();
  const open = useMemo(() => new Set<EditGroup>(lot.editable), [lot.editable]);
  const can = (group: EditGroup) => open.has(group);

  const accept = (next: Lot) => {
    setLot(next);
    setBasics(basicsOf(next));
    setQuality(qualityOf(next));
    setTerms(termsOf(next));
  };

  const saveStep = async (section: "basics" | "quality" | "terms", then?: Step) => {
    const saved = await action.run("save", () => lotApi.saveDraft(lot.id, { [section]: section === "basics" ? basics : section === "quality" ? quality : terms }));
    if (saved) {
      accept(saved);
      if (then) go(then);
    }
  };

  const saveChange = async () => {
    const saved = await action.run("revise", () =>
      lotApi.revise(lot.id, { basics, quality: can("QUALITY") ? quality : undefined, terms, reason, confirmAccuracy, overPlanReason: overPlanReason || undefined }),
    );
    if (saved) navigate(`/supplier/lots/${saved.id}`);
  };

  const steps = draft ? STEPS : STEPS.filter((item) => item.id !== "review");
  const current = steps.some((item) => item.id === step) ? step : "basics";

  return (
    <main className="ph-main bf-page">
      <Link to={draft ? "/supplier/lots?tab=drafts" : `/supplier/lots/${lot.id}`} className="ph-back">
        <ArrowLeft size={16} /> {draft ? "Supply lots" : lot.lotCode}
      </Link>
      <PageHead
        eyebrow={draft ? `Draft ${lot.lotCode}` : `Change ${lot.lotCode} · version ${lot.currentVersion}`}
        title={`${cropName(lot.productName, lot.productNameVi)} · ${lot.varietyName}`}
        summary={`${lot.origin.planCode} · ${lot.origin.areaCode} ${lot.origin.areaName}`}
        actions={!draft ? <Pill tone="info">Saved as version {lot.currentVersion + 1}</Pill> : undefined}
      />
      {!draft && (lot.reservedQuantity > 0 || lot.inTransactionQuantity > 0) && (
        <p className="sm-callout is-warn">
          <Lock size={14} /> Part of this lot is held or sold. Quality, packaging, dates and handover terms stay as buyers saw them; you can change the description, total, price, add files, record the actual harvest date and move the deadline later.
        </p>
      )}
      <StepBar current={current} steps={steps} onStep={go} />

      <form
        className="lc-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (draft && current !== "review") void saveStep(current, steps[steps.findIndex((item) => item.id === current) + 1]?.id);
        }}
      >
        {current === "basics" && <BasicsSection basics={basics} onChange={setBasics} problem={action.problem} can={can} lot={lot} />}
        {current === "quality" && <QualitySection lot={lot} quality={quality} onChange={setQuality} problem={action.problem} can={can} onLot={accept} draft={draft} />}
        {current === "terms" && <TermsSection terms={terms} onChange={setTerms} problem={action.problem} can={can} unit={basics.quantityUnit} />}
        {current === "review" && draft && <ReviewSection lot={lot} onStep={go} />}

        {!draft && (
          <section className="ph-card bf-form-section">
            <h2>Why this change</h2>
            <div className="bf-grid">
              <Field label="Reason" required wide error={fieldError(action.problem, "reason", "form")} hint="Kept with the new version; buyers do not see it.">
                <textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
              </Field>
              {can("QUALITY") && (
                <Field label="Accuracy" group wide error={fieldError(action.problem, "accuracy")}>
                  <label className="bf-checks">
                    <input type="checkbox" checked={confirmAccuracy} onChange={(event) => setConfirmAccuracy(event.target.checked)} /> If I changed quality information, it is accurate.
                  </label>
                </Field>
              )}
              {fieldError(action.problem, "overPlanReason") && (
                <Field label="Why more than the plan expects" required wide error={fieldError(action.problem, "overPlanReason")}>
                  <textarea rows={2} value={overPlanReason} onChange={(event) => setOverPlanReason(event.target.value)} />
                </Field>
              )}
            </div>
          </section>
        )}

        <ServerProblem problem={action.problem} />
        {action.problem && Object.keys(action.problem.fields).some((key) => stepOf(key) !== current && key !== "reason" && key !== "form" && key !== "overPlanReason") && (
          <p className="bf-hint">
            Other steps have problems too:{" "}
            {Array.from(new Set(Object.keys(action.problem.fields).map(stepOf)))
              .filter((item) => item !== current)
              .map((item) => (
                <button key={item} type="button" className="ph-link" onClick={() => go(item)}>
                  {STEPS.find((s) => s.id === item)?.label}
                </button>
              ))}
          </p>
        )}

        <div className="bf-actions">
          {draft ? (
            current !== "review" && (
              <>
                <button type="button" className="ph-btn" disabled={action.busy !== null} onClick={() => void saveStep(current)}>
                  Save draft
                </button>
                <button type="submit" className="ph-btn ph-btn--primary" disabled={action.busy !== null}>
                  {action.busy ? "Saving…" : "Save and continue"}
                </button>
              </>
            )
          ) : (
            <>
              <Link to={`/supplier/lots/${lot.id}`} className="ph-btn">
                Cancel
              </Link>
              <button type="button" className="ph-btn ph-btn--primary" disabled={action.busy !== null} onClick={() => void saveChange()}>
                {action.busy ? "Saving…" : "Save change"}
              </button>
            </>
          )}
        </div>
      </form>
    </main>
  );
}

function StepBar({ current, steps = STEPS, onStep, disabled }: { current: Step; steps?: typeof STEPS; onStep?: (step: Step) => void; disabled?: boolean }) {
  return (
    <ol className="sm-steps" aria-label="Steps">
      {steps.map((item, index) => (
        <li key={item.id}>
          <button type="button" aria-current={item.id === current ? "step" : undefined} disabled={disabled && item.id !== current} onClick={() => onStep?.(item.id)}>
            <b>{index + 1}</b>
            {item.label}
          </button>
        </li>
      ))}
    </ol>
  );
}

// ── Sections ─────────────────────────────────────────────────────────────────

function BasicsSection({ basics, onChange, problem, can, lot, plan }: { basics: LotBasics; onChange: (next: LotBasics) => void; problem: Problem | null; can: (group: EditGroup) => boolean; lot?: Lot; plan?: Plan }) {
  const catalog = useCatalog();
  const set = <K extends keyof LotBasics>(key: K, value: LotBasics[K]) => onChange({ ...basics, [key]: value });
  const err = (key: string) => fieldError(problem, `basics.${key}`, key === "totalQuantity" ? "basics" : "");
  const units = catalog.units.filter((unit) => unit.category === "QUANTITY_WEIGHT");
  const period = lot ? `${day(lot.origin.productionStart)} – ${day(lot.origin.productionEnd)}` : plan ? `${day(plan.productionStart)} – ${day(plan.productionEnd)}` : null;
  const committed = lot ? lot.reservedQuantity + lot.inTransactionQuantity : 0;
  return (
    <section className="ph-card bf-form-section">
      <h2>What and how much</h2>
      <div className="bf-grid">
        <Field label="Lot name" hint="Your own name for it (optional)" error={err("lotName")}>
          <input value={basics.lotName} disabled={!can("DESCRIPTION")} onChange={(event) => set("lotName", event.target.value)} />
        </Field>
        <Field label="Description" required wide error={err("description")} hint="Variety, size, ripeness: what a buyer needs to know.">
          <textarea rows={2} value={basics.description} disabled={!can("DESCRIPTION")} onChange={(event) => set("description", event.target.value)} />
        </Field>
        <Field label="Total quantity" required error={err("totalQuantity")} hint={committed > 0 ? `At least ${qty(committed, basics.quantityUnit)} is held or sold` : undefined}>
          <input type="number" min={0} step="0.001" value={basics.totalQuantity ?? ""} disabled={!can("TOTAL_QUANTITY")} onChange={(event) => set("totalQuantity", num(event.target.value))} />
        </Field>
        <Field label="Unit" required error={err("quantityUnit")}>
          <select value={basics.quantityUnit} disabled={!can("QUANTITY_UNIT")} onChange={(event) => set("quantityUnit", event.target.value)}>
            {(units.length ? units : [{ code: basics.quantityUnit, name: basics.quantityUnit }]).map((unit) => (
              <option key={unit.code} value={unit.code}>
                {unit.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Extra supply possible" wide error={err("additionalSupply")} hint="If you can supply more later (optional)">
          <input value={basics.additionalSupply} disabled={!can("DESCRIPTION")} onChange={(event) => set("additionalSupply", event.target.value)} />
        </Field>
      </div>
      <h2>When</h2>
      <div className="bf-grid">
        <Field label="Expected harvest" error={err("expectedHarvestDate")} hint={period ? `Within the plan's production period ${period}` : undefined}>
          <input type="date" value={basics.expectedHarvestDate} disabled={!can("HARVEST_DATE")} onChange={(event) => set("expectedHarvestDate", event.target.value)} />
        </Field>
        <Field label="Harvested on" error={err("harvestDate")} hint="The actual date, once harvested">
          <input type="date" value={basics.harvestDate} max={todayIso()} disabled={!can("HARVEST_DATE") && !can("ACTUAL_HARVEST_DATE")} onChange={(event) => set("harvestDate", event.target.value)} />
        </Field>
        <Field label="Ready from" required error={err("availableFrom")}>
          <input type="date" value={basics.availableFrom} disabled={!can("AVAILABLE_FROM")} onChange={(event) => set("availableFrom", event.target.value)} />
        </Field>
        <Field label="Supply deadline" required error={err("availableUntil")} hint={can("EXTEND_ONLY") && !can("AVAILABLE_UNTIL") ? "Can only move later" : "After it the lot is no longer offered"}>
          <input type="date" value={basics.availableUntil} min={todayIso()} disabled={!can("AVAILABLE_UNTIL") && !can("EXTEND_ONLY")} onChange={(event) => set("availableUntil", event.target.value)} />
        </Field>
        <Field label="Other information" wide error={err("additionalInfo")}>
          <input value={basics.additionalInfo} disabled={!can("DESCRIPTION")} onChange={(event) => set("additionalInfo", event.target.value)} />
        </Field>
      </div>
    </section>
  );
}

function QualitySection({ lot, quality, onChange, problem, can, onLot, draft }: { lot: Lot; quality: LotQuality; onChange: (next: LotQuality) => void; problem: Problem | null; can: (group: EditGroup) => boolean; onLot: (lot: Lot) => void; draft: boolean }) {
  const catalog = useCatalog();
  const files = useAction();
  const [type, setType] = useState<EvidenceType>("PRODUCT_IMAGE");
  const editable = can("QUALITY");
  const set = <K extends keyof LotQuality>(key: K, value: LotQuality[K]) => onChange({ ...quality, [key]: value });
  const err = (key: string) => fieldError(problem, `quality.${key}`);
  const standards = catalog.standards.filter((standard) => standard.scope !== "PRODUCTION_AREA" || standard.crops.includes(lot.productName));
  const certificates = lot.evidence.filter((item) => item.evidenceType === "STANDARD_CERTIFICATE");

  const upload = async (file: File | undefined) => {
    if (!file) return;
    const next = await files.run("upload", () => lotApi.addEvidence(lot.id, type, file));
    if (next) onLot(next);
  };

  return (
    <>
      <section className="ph-card bf-form-section">
        <h2>Quality</h2>
        <p className="bf-hint">Declared by you and shown to buyers as self-declared; Farmora does not certify quality.</p>
        <div className="bf-grid">
          {lot.quality.map((attribute) => (
            <Field key={attribute.attribute} label={`${attribute.attribute}${attribute.unit ? ` (${attribute.unit})` : ""}`} required={attribute.required} error={err(`attributes.${attribute.attribute}`)}>
              {attribute.valueType === "BOOLEAN" ? (
                <select value={quality.attributes[attribute.attribute] ?? ""} disabled={!editable} onChange={(event) => set("attributes", { ...quality.attributes, [attribute.attribute]: event.target.value })}>
                  <option value="">—</option>
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </select>
              ) : (
                <input
                  value={quality.attributes[attribute.attribute] ?? ""}
                  inputMode={attribute.valueType === "TEXT" ? undefined : "decimal"}
                  placeholder={attribute.valueType === "RANGE" ? "low–high" : undefined}
                  disabled={!editable}
                  onChange={(event) => set("attributes", { ...quality.attributes, [attribute.attribute]: event.target.value })}
                />
              )}
            </Field>
          ))}
        </div>
      </section>

      <section className="ph-card bf-form-section">
        <h2>Packaging and storage</h2>
        <div className="bf-grid">
          <Field label="Packaging" required error={err("packagingType")}>
            <select value={quality.packagingType} disabled={!editable} onChange={(event) => set("packagingType", event.target.value as LotQuality["packagingType"])}>
              <option value="">Choose…</option>
              {options(PACKAGING_LABEL).map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Pack size" required error={err("packagingSpec")}>
            <input value={quality.packagingSpec} placeholder="Carton 10 kg" disabled={!editable} onChange={(event) => set("packagingSpec", event.target.value)} />
          </Field>
          <Field label="Storage" required error={err("storageCondition")}>
            <input value={quality.storageCondition} placeholder="Cool room, shaded…" disabled={!editable} onChange={(event) => set("storageCondition", event.target.value)} />
          </Field>
          <Field label="Storage temperature" error={err("storageTemperature")}>
            <input value={quality.storageTemperature} placeholder="10–12 °C" disabled={!editable} onChange={(event) => set("storageTemperature", event.target.value)} />
          </Field>
        </div>
      </section>

      <section className="ph-card bf-form-section">
        <h2>Evidence</h2>
        <p className="bf-hint">At least one photo of the produce. Each declared standard needs its certificate. Files of a published version stay with the lot.</p>
        <div className="sm-files">
          {lot.evidence.length === 0 && <p className="bf-hint">No files yet.</p>}
          {lot.evidence.map((item) => (
            <div key={item.id} className="sm-file">
              <Pill tone={item.evidenceType === "PRODUCT_IMAGE" ? "good" : "neutral"}>{EVIDENCE_LABEL[item.evidenceType]}</Pill>
              <span title={item.fileName}>{item.fileName}</span>
              <small className="bf-hint">{when(item.uploadedAt)}</small>
              <button type="button" className="ph-btn ph-btn--icon" aria-label={`Open ${item.fileName}`} onClick={() => void lotApi.openEvidence(lot.id, item.id)}>
                <ExternalLink size={14} />
              </button>
              {item.removable && can("EVIDENCE_REMOVE") && (
                <button
                  type="button"
                  className="ph-btn ph-btn--icon"
                  aria-label={`Remove ${item.fileName}`}
                  onClick={async () => {
                    const next = await files.run("remove", () => lotApi.removeEvidence(lot.id, item.id));
                    if (next) onLot(next);
                  }}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
        {can("EVIDENCE_ADD") && (
          <div className="sm-actions" style={{ marginTop: 12 }}>
            <select aria-label="Kind of file" value={type} onChange={(event) => setType(event.target.value as EvidenceType)}>
              {options(EVIDENCE_LABEL).map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <label className="ph-btn">
              <Upload size={14} /> {files.busy === "upload" ? "Uploading…" : "Upload file"}
              <input type="file" hidden accept="image/jpeg,image/png,application/pdf" onChange={(event) => void upload(event.target.files?.[0])} />
            </label>
            <label className="ph-btn">
              <Camera size={14} /> Take photo
              <input type="file" hidden accept="image/*" capture="environment" onChange={(event) => void upload(event.target.files?.[0])} />
            </label>
            {!draft && <small className="bf-hint">Adding a file saves a new version at once.</small>}
          </div>
        )}
        <ServerProblem problem={files.problem} />
        {fieldError(problem, "evidence") && <small className="bf-error">{fieldError(problem, "evidence")}</small>}
      </section>

      <section className="ph-card bf-form-section">
        <h2>Standards</h2>
        <div className="sm-files">
          {quality.standards.map((standard, index) => (
            <div key={index} className="sm-file">
              <select
                aria-label="Standard"
                value={standard.standardCode ?? (standard.otherName !== null ? "__other" : "")}
                disabled={!editable}
                onChange={(event) => {
                  const value = event.target.value;
                  const next = [...quality.standards];
                  next[index] = { ...standard, standardCode: value === "__other" || value === "" ? null : value, otherName: value === "__other" ? standard.otherName ?? "" : null };
                  set("standards", next);
                }}
              >
                <option value="">Choose…</option>
                {standards.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name}
                  </option>
                ))}
                <option value="__other">Another standard…</option>
              </select>
              {standard.standardCode === null && standard.otherName !== null && (
                <input aria-label="Standard name" value={standard.otherName} disabled={!editable} onChange={(event) => { const next = [...quality.standards]; next[index] = { ...standard, otherName: event.target.value }; set("standards", next); }} />
              )}
              <select
                aria-label="Certificate"
                value={standard.certificateEvidenceId ?? ""}
                disabled={!editable}
                onChange={(event) => {
                  const next = [...quality.standards];
                  next[index] = { ...standard, certificateEvidenceId: event.target.value || null };
                  set("standards", next);
                }}
              >
                <option value="">Certificate file…</option>
                {certificates.map((file) => (
                  <option key={file.id} value={file.id}>
                    {file.fileName}
                  </option>
                ))}
              </select>
              {editable && (
                <button type="button" className="ph-btn ph-btn--icon" aria-label="Remove standard" onClick={() => set("standards", quality.standards.filter((_, i) => i !== index))}>
                  <Trash2 size={14} />
                </button>
              )}
              {err(`standards[${index}]`) && <small className="bf-error">{err(`standards[${index}]`)}</small>}
            </div>
          ))}
        </div>
        {editable && (
          <button type="button" className="ph-btn" style={{ marginTop: 10 }} onClick={() => set("standards", [...quality.standards, { standardCode: null, otherName: null, certificateEvidenceId: null }])}>
            Add a standard
          </button>
        )}
        {certificates.length === 0 && quality.standards.length > 0 && <p className="bf-hint">Upload the certificate as a file of kind “Certificate” above, then pick it here.</p>}
      </section>

      {draft && <AccuracyBox lot={lot} onLot={onLot} problem={problem} />}
    </>
  );
}

function AccuracyBox({ lot, onLot, problem }: { lot: Lot; onLot: (lot: Lot) => void; problem: Problem | null }) {
  const action = useAction();
  return (
    <section className="ph-card bf-form-section">
      <h2>Accuracy</h2>
      {lot.accuracyConfirmedAt ? (
        <p className="sm-callout is-good">
          <CircleCheck size={14} /> You confirmed the quality information and evidence on {when(lot.accuracyConfirmedAt)}. Changing them asks you again.
        </p>
      ) : (
        <>
          <p className="bf-hint">Save the quality first, then confirm. Buyers rely on what you declare; it is compared at delivery.</p>
          <button
            type="button"
            className="ph-btn"
            disabled={action.busy !== null}
            onClick={async () => {
              const next = await action.run("confirm", () => lotApi.confirmAccuracy(lot.id));
              if (next) onLot(next);
            }}
          >
            <CircleCheck size={14} /> I confirm this information is accurate
          </button>
        </>
      )}
      {fieldError(problem, "accuracy") && <small className="bf-error">{fieldError(problem, "accuracy")}</small>}
      <ServerProblem problem={action.problem} />
    </section>
  );
}

function TermsSection({ terms, onChange, problem, can, unit }: { terms: LotTerms; onChange: (next: LotTerms) => void; problem: Problem | null; can: (group: EditGroup) => boolean; unit: string }) {
  const set = <K extends keyof LotTerms>(key: K, value: LotTerms[K]) => onChange({ ...terms, [key]: value });
  const err = (key: string) => fieldError(problem, `terms.${key}`);
  const price = can("PRICE");
  const delivery = can("DELIVERY_TERMS");
  return (
    <>
      <section className="ph-card bf-form-section">
        <h2>Price</h2>
        <p className="bf-hint">Optional. Without it, the price is set when you trade (demands, auctions, matching).</p>
        <div className="bf-grid">
          <Field label="Asking price (₫/kg)" error={err("askingPrice")}>
            <input type="number" min={0} value={terms.askingPrice ?? ""} disabled={!price} onChange={(event) => set("askingPrice", num(event.target.value))} />
          </Field>
          <Field label="Offer valid until" error={err("offerValidUntil")} hint="On or before the supply deadline">
            <input type="date" value={terms.offerValidUntil} disabled={!price} onChange={(event) => set("offerValidUntil", event.target.value)} />
          </Field>
          <Field label="How the price is worked out" wide error={err("priceNote")}>
            <input value={terms.priceNote} disabled={!price} onChange={(event) => set("priceNote", event.target.value)} />
          </Field>
        </div>
      </section>

      <section className="ph-card bf-form-section">
        <h2>Handover</h2>
        <div className="bf-grid">
          <div className="bf-field bf-field--wide">
            <span>Handover place</span>
            <p className="sm-callout" style={{ margin: "6px 0" }}>
              {terms.deliveryAddress ? [terms.deliveryAddress, terms.deliveryWard, terms.deliveryProvince].filter(Boolean).join(", ") : "Not set yet"}
            </p>
            {delivery && (
              <AddressSearch
                placeholder="Search another address"
                onPick={(place) =>
                  onChange({
                    ...terms,
                    deliveryAddress: place.formattedAddress,
                    deliveryProvince: place.province ?? terms.deliveryProvince,
                    deliveryWard: place.ward ?? "",
                    deliveryLatitude: place.latitude,
                    deliveryLongitude: place.longitude,
                    deliveryPlaceRef: place.placeRef,
                    deliveryLocationSource: "SUGGESTION",
                  })
                }
              />
            )}
            {(err("deliveryAddress") || err("deliveryProvince")) && <small className="bf-error">{err("deliveryAddress") ?? err("deliveryProvince")}</small>}
          </div>
          <Field label="Province" required error={err("deliveryProvince")}>
            <ProvinceInput value={terms.deliveryProvince} disabled={!delivery} onChange={(value) => onChange({ ...terms, deliveryProvince: value, deliveryLocationSource: "MANUAL", deliveryLatitude: null, deliveryLongitude: null })} />
          </Field>
          <Field label="Ward / commune" error={err("deliveryWard")}>
            <input value={terms.deliveryWard} disabled={!delivery} onChange={(event) => onChange({ ...terms, deliveryWard: event.target.value, deliveryLocationSource: "MANUAL" })} />
          </Field>
          <Field label="Address" required wide error={err("deliveryAddress")}>
            <input value={terms.deliveryAddress} disabled={!delivery} onChange={(event) => onChange({ ...terms, deliveryAddress: event.target.value, deliveryLocationSource: "MANUAL", deliveryLatitude: null, deliveryLongitude: null })} />
          </Field>
          <Field label="Delivery" required group wide error={err("deliveryMethod")}>
            <div className="bf-checks">
              {options(DELIVERY_LABEL).map((item) => (
                <label key={item.value}>
                  <input type="radio" name="delivery" checked={terms.deliveryMethod === item.value} disabled={!delivery} onChange={() => set("deliveryMethod", item.value)} /> {item.label}
                </label>
              ))}
            </div>
          </Field>
          <Field label="Transport support, vehicle needs" wide error={err("transportConditions")}>
            <input value={terms.transportConditions} disabled={!delivery} onChange={(event) => set("transportConditions", event.target.value)} />
          </Field>
          <Field label="Storage during transport" wide error={err("transitStorageConditions")}>
            <input value={terms.transitStorageConditions} disabled={!delivery} onChange={(event) => set("transitStorageConditions", event.target.value)} />
          </Field>
        </div>
      </section>

      <section className="ph-card bf-form-section">
        <h2>Order conditions</h2>
        <div className="bf-grid">
          <Field label={`Minimum order (${unit.toLowerCase()})`} error={err("minimumOrderQuantity")}>
            <input type="number" min={0} step="0.001" value={terms.minimumOrderQuantity ?? ""} disabled={!delivery} onChange={(event) => set("minimumOrderQuantity", num(event.target.value))} />
          </Field>
          <Field label="Partial orders" group error={err("partialSupplyAllowed")}>
            <label className="bf-checks">
              <input type="checkbox" checked={terms.partialSupplyAllowed} disabled={!delivery} onChange={(event) => set("partialSupplyAllowed", event.target.checked)} /> Buyers may take part of the lot
            </label>
          </Field>
          <Field label="Other conditions" wide error={err("termsDescription")}>
            <input value={terms.termsDescription} disabled={!delivery} onChange={(event) => set("termsDescription", event.target.value)} />
          </Field>
        </div>
      </section>
    </>
  );
}

const CHECK_LABEL: Record<string, string> = {
  lot: "Verification",
  evidence: "Evidence",
  accuracy: "Accuracy",
  basics: "Basics",
  quality: "Quality",
  terms: "Supply terms",
};

function ReviewSection({ lot, onStep }: { lot: Lot; onStep: (step: Step) => void }) {
  const navigate = useNavigate();
  const check = useResource<PublishCheck>(() => lotApi.publishCheck(lot.id), [lot.id, lot.updatedAt]);
  const action = useAction();
  const [reason, setReason] = useState("");

  if (check.loading && !check.data) return <Loading label="Checking the lot…" />;
  if (check.error || !check.data) return <LoadFailed problem={check.error ?? { message: "Check failed", fields: {} }} onRetry={() => void check.reload()} />;
  const errors = Object.entries(check.data.errors);
  const over = check.data.overPlan;

  const publish = async () => {
    const published = await action.run("publish", () => lotApi.publish(lot.id, reason));
    if (published) navigate(`/supplier/lots/${published.id}`, { replace: true });
  };

  return (
    <section className="ph-card bf-form-section">
      <h2>Ready to publish?</h2>
      {errors.length === 0 ? (
        <p className="sm-callout is-good">
          <CircleCheck size={14} /> Everything is in place. Once published, buyers can find the lot and trade from it.
        </p>
      ) : (
        <div className="sm-callout is-bad">
          <strong>{errors.length} thing(s) to fix first:</strong>
          <ul>
            {errors.map(([key, message]) => (
              <li key={key}>
                <button type="button" className="ph-link" onClick={() => onStep(stepOf(key))}>
                  {CHECK_LABEL[key.split(/[.[]/)[0]] ?? key}
                </button>
                : {message}
              </li>
            ))}
          </ul>
        </div>
      )}
      {over && (
        <>
          <p className="sm-callout is-warn">
            The plan's lots would total {qty(over.declaredQuantity, over.quantityUnit)}, {qty(over.excessQuantity, over.quantityUnit)} more than the {qty(over.expectedQuantity, over.quantityUnit)} it expects. Say why to publish.
          </p>
          <Field label="Why more than the plan expects" required wide error={fieldError(action.problem, "overPlanReason")}>
            <textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
        </>
      )}
      <ServerProblem problem={action.problem} />
      <ReviewSummary lot={lot} />
      <div className="bf-actions">
        <button type="button" className="ph-btn" onClick={() => void check.reload()}>
          Check again
        </button>
        <button type="button" className="ph-btn ph-btn--primary" disabled={errors.length > 0 || (!!over && !reason.trim()) || action.busy !== null} onClick={() => void publish()}>
          {action.busy ? "Publishing…" : "Publish lot"}
        </button>
      </div>
    </section>
  );
}

function ReviewSummary({ lot }: { lot: Lot }): ReactNode {
  return (
    <dl className="bf-facts">
      <div>
        <dt>Quantity</dt>
        <dd>{qty(lot.totalQuantity, lot.quantityUnit)}</dd>
      </div>
      <div>
        <dt>On offer</dt>
        <dd>
          {day(lot.availableFrom)} – {day(lot.availableUntil)}
        </dd>
      </div>
      <div>
        <dt>Files</dt>
        <dd>{lot.evidence.length}</dd>
      </div>
    </dl>
  );
}

const LOT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lots of the trading demo have codes, not ids: they open on their demo page. */
export function LotEditRoute() {
  const { id = "" } = useParams();
  return LOT_ID.test(id) ? <LotEditorPage /> : <Navigate to={`/supplier/lots/${encodeURIComponent(id)}`} replace />;
}

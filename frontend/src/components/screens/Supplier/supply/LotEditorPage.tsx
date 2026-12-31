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
import { dataLabel, serverText, t } from "@/i18n";

type Step = "basics" | "quality" | "terms" | "review";
const STEPS: { id: Step; label: string }[] = [
  { id: "basics", label: t("supplier.lotEditor.basics") },
  { id: "quality", label: t("supplier.lotEditor.qualityEvidence") },
  { id: "terms", label: t("common.supplyTerms") },
  { id: "review", label: t("supplier.common.checkPublish") },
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
  if (id && lot.loading && !lot.data) return <main className="ph-main"><Loading label={t("common.loadingTheLot")} /></main>;
  if (id && (lot.error || !lot.data)) return <main className="ph-main"><LoadFailed problem={lot.error ?? { message: t("supplier.common.notFound"), fields: {} }} onRetry={() => void lot.reload()} /></main>;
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
      action.setProblem({ message: t("supplier.common.chooseAProductionPlan"), fields: { productionPlanId: t("supplier.common.chooseAProductionPlan") } });
      return;
    }
    const created = await action.run("create", () => lotApi.create(planId, basics));
    if (created) navigate(`/supplier/lots/${created.id}/edit?step=quality`, { replace: true });
  };

  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/lots" className="ph-back">
        <ArrowLeft size={16} /> {t("common.supplyLots")}
      </Link>
      <PageHead eyebrow={t("common.newSupplyLot")} title={plan ? `${cropName(plan.productName, plan.productNameVi)} · ${dataLabel(plan.varietyName)}` : t("supplier.lotEditor.planLot")} summary={t("supplier.lotEditor.startBasicsQualityEvidenceTermsCome")} />
      <StepBar current="basics" disabled />
      {plans.loading && !plans.data ? (
        <Loading label={t("supplier.lotEditor.loadingYourPlans")} />
      ) : (plans.data ?? []).length === 0 ? (
        <p className="bf-gate">
          {t("supplier.lotEditor.lotComesActiveProductionPlanVerified")} <Link to="/supplier/plans/new">{t("supplier.lotEditor.createAPlan")}</Link>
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
            <h2>{t("common.productionPlan")}</h2>
            <div className="bf-grid">
              <Field label={t("supplier.common.plan")} required wide error={fieldError(action.problem, "productionPlanId")}>
                <select value={planId} onChange={(event) => setPlanId(event.target.value)}>
                  <option value="">{t("common.choose")}</option>
                  {(plans.data ?? []).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.planCode} · {cropName(item.productName, item.productNameVi)} {dataLabel(item.varietyName)} · {item.area.areaName} · {SEASON_LABEL[item.season]} {item.productionYear}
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
              {t("common.cancel")}
            </Link>
            <button type="submit" className="ph-btn ph-btn--primary" disabled={action.busy !== null}>
              {action.busy ? t("common.saving") : t("supplier.lotEditor.saveDraftAndContinue")}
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
      {t("common.from")} <strong>{plan.area.areaCode}</strong> {t("supplier.lotEditor.productionExpectedAlreadyLotsAreaCrop", { areaName: plan.area.areaName, productionStart: day(plan.productionStart), productionEnd: day(plan.productionEnd), expectedQuantity: qty(plan.expectedQuantity, plan.quantityUnit), declaredQuantity: qty(plan.declaredQuantity, plan.quantityUnit) })}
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
        <ArrowLeft size={16} /> {draft ? t("common.supplyLots") : lot.lotCode}
      </Link>
      <PageHead
        eyebrow={draft ? t("supplier.lotEditor.draftLotCode", { lotCode: lot.lotCode }) : t("supplier.lotEditor.changeVersion", { lotCode: lot.lotCode, currentVersion: lot.currentVersion })}
        title={`${cropName(lot.productName, lot.productNameVi)} · ${dataLabel(lot.varietyName)}`}
        summary={`${lot.origin.planCode} · ${lot.origin.areaCode} ${lot.origin.areaName}`}
        actions={!draft ? <Pill tone="info">{t("supplier.lotEditor.savedAsVersion", { currentVersion: lot.currentVersion + 1 })}</Pill> : undefined}
      />
      {!draft && (lot.reservedQuantity > 0 || lot.inTransactionQuantity > 0) && (
        <p className="sm-callout is-warn">
          <Lock size={14} /> {t("supplier.lotEditor.partLotHeldSoldQualityPackaging")}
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
            <h2>{t("supplier.lotEditor.whyThisChange")}</h2>
            <div className="bf-grid">
              <Field label={t("common.reason")} required wide error={fieldError(action.problem, "reason", "form")} hint={t("supplier.lotEditor.keptNewVersionBuyersDoNot")}>
                <textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
              </Field>
              {can("QUALITY") && (
                <Field label={t("supplier.common.accuracy")} group wide error={fieldError(action.problem, "accuracy")}>
                  <label className="bf-checks">
                    <input type="checkbox" checked={confirmAccuracy} onChange={(event) => setConfirmAccuracy(event.target.checked)} /> {t("supplier.lotEditor.iChangedQualityInformationAccurate")}
                  </label>
                </Field>
              )}
              {fieldError(action.problem, "overPlanReason") && (
                <Field label={t("supplier.lotEditor.whyMorePlanExpects")} required wide error={fieldError(action.problem, "overPlanReason")}>
                  <textarea rows={2} value={overPlanReason} onChange={(event) => setOverPlanReason(event.target.value)} />
                </Field>
              )}
            </div>
          </section>
        )}

        <ServerProblem problem={action.problem} />
        {action.problem && Object.keys(action.problem.fields).some((key) => stepOf(key) !== current && key !== "reason" && key !== "form" && key !== "overPlanReason") && (
          <p className="bf-hint">
            {t("supplier.lotEditor.otherStepsProblemsToo")}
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
                  {t("common.saveDraft")}
                </button>
                <button type="submit" className="ph-btn ph-btn--primary" disabled={action.busy !== null}>
                  {action.busy ? t("common.saving") : t("supplier.lotEditor.saveAndContinue")}
                </button>
              </>
            )
          ) : (
            <>
              <Link to={`/supplier/lots/${lot.id}`} className="ph-btn">
                {t("common.cancel")}
              </Link>
              <button type="button" className="ph-btn ph-btn--primary" disabled={action.busy !== null} onClick={() => void saveChange()}>
                {action.busy ? t("common.saving") : t("supplier.lotEditor.saveChange")}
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
    <ol className="sm-steps" aria-label={t("common.steps")}>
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
      <h2>{t("supplier.lotEditor.whatAndHowMuch")}</h2>
      <div className="bf-grid">
        <Field label={t("supplier.common.lotName")} hint={t("supplier.lotEditor.ownNameOptional")} error={err("lotName")}>
          <input value={basics.lotName} disabled={!can("DESCRIPTION")} onChange={(event) => set("lotName", event.target.value)} />
        </Field>
        <Field label={t("common.description")} required wide error={err("description")} hint={t("supplier.lotEditor.varietySizeRipenessBuyerNeedsKnow")}>
          <textarea rows={2} value={basics.description} disabled={!can("DESCRIPTION")} onChange={(event) => set("description", event.target.value)} />
        </Field>
        <Field label={t("supplier.lotEditor.totalQuantity")} required error={err("totalQuantity")} hint={committed > 0 ? t("supplier.lotEditor.leastHeldSold", { committed: qty(committed, basics.quantityUnit) }) : undefined}>
          <input type="number" min={0} step="0.001" value={basics.totalQuantity ?? ""} disabled={!can("TOTAL_QUANTITY")} onChange={(event) => set("totalQuantity", num(event.target.value))} />
        </Field>
        <Field label={t("supplier.common.unit")} required error={err("quantityUnit")}>
          <select value={basics.quantityUnit} disabled={!can("QUANTITY_UNIT")} onChange={(event) => set("quantityUnit", event.target.value)}>
            {(units.length ? units : [{ code: basics.quantityUnit, name: basics.quantityUnit }]).map((unit) => (
              <option key={unit.code} value={unit.code}>
                {unit.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("supplier.lotEditor.extraSupplyPossible")} wide error={err("additionalSupply")} hint={t("supplier.lotEditor.supplyMoreLaterOptional")}>
          <input value={basics.additionalSupply} disabled={!can("DESCRIPTION")} onChange={(event) => set("additionalSupply", event.target.value)} />
        </Field>
      </div>
      <h2>{t("common.when")}</h2>
      <div className="bf-grid">
        <Field label={t("supplier.common.expectedHarvest")} error={err("expectedHarvestDate")} hint={period ? t("supplier.lotEditor.withinPlansProductionPeriod", { period }) : undefined}>
          <input type="date" value={basics.expectedHarvestDate} disabled={!can("HARVEST_DATE")} onChange={(event) => set("expectedHarvestDate", event.target.value)} />
        </Field>
        <Field label={t("supplier.common.harvestedOn")} error={err("harvestDate")} hint={t("supplier.lotEditor.actualDateOnceHarvested")}>
          <input type="date" value={basics.harvestDate} max={todayIso()} disabled={!can("HARVEST_DATE") && !can("ACTUAL_HARVEST_DATE")} onChange={(event) => set("harvestDate", event.target.value)} />
        </Field>
        <Field label={t("supplier.common.readyFrom")} required error={err("availableFrom")}>
          <input type="date" value={basics.availableFrom} disabled={!can("AVAILABLE_FROM")} onChange={(event) => set("availableFrom", event.target.value)} />
        </Field>
        <Field label={t("supplier.common.supplyDeadline")} required error={err("availableUntil")} hint={can("EXTEND_ONLY") && !can("AVAILABLE_UNTIL") ? t("supplier.lotEditor.canOnlyMoveLater") : t("supplier.lotEditor.afterLotNoLongerOffered")}>
          <input type="date" value={basics.availableUntil} min={todayIso()} disabled={!can("AVAILABLE_UNTIL") && !can("EXTEND_ONLY")} onChange={(event) => set("availableUntil", event.target.value)} />
        </Field>
        <Field label={t("supplier.common.otherInformation")} wide error={err("additionalInfo")}>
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
        <h2>{t("common.quality")}</h2>
        <p className="bf-hint">{t("supplier.lotEditor.declaredShownBuyersSelfDeclaredFarmora")}</p>
        <div className="bf-grid">
          {lot.quality.map((attribute) => (
            <Field key={attribute.attribute} label={`${attribute.attribute}${attribute.unit ? ` (${attribute.unit})` : ""}`} required={attribute.required} error={err(`attributes.${attribute.attribute}`)}>
              {attribute.valueType === "BOOLEAN" ? (
                <select value={quality.attributes[attribute.attribute] ?? ""} disabled={!editable} onChange={(event) => set("attributes", { ...quality.attributes, [attribute.attribute]: event.target.value })}>
                  <option value="">—</option>
                  <option value="true">{t("supplier.common.yes")}</option>
                  <option value="false">{t("supplier.common.no")}</option>
                </select>
              ) : (
                <input
                  value={quality.attributes[attribute.attribute] ?? ""}
                  inputMode={attribute.valueType === "TEXT" ? undefined : "decimal"}
                  placeholder={attribute.valueType === "RANGE" ? t("supplier.lotEditor.lowHigh") : undefined}
                  disabled={!editable}
                  onChange={(event) => set("attributes", { ...quality.attributes, [attribute.attribute]: event.target.value })}
                />
              )}
            </Field>
          ))}
        </div>
      </section>

      <section className="ph-card bf-form-section">
        <h2>{t("supplier.lotEditor.packagingAndStorage")}</h2>
        <div className="bf-grid">
          <Field label={t("common.packaging")} required error={err("packagingType")}>
            <select value={quality.packagingType} disabled={!editable} onChange={(event) => set("packagingType", event.target.value as LotQuality["packagingType"])}>
              <option value="">{t("common.choose")}</option>
              {options(PACKAGING_LABEL).map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("supplier.common.packSize")} required error={err("packagingSpec")}>
            <input value={quality.packagingSpec} placeholder={t("supplier.lotEditor.carton10Kg")} disabled={!editable} onChange={(event) => set("packagingSpec", event.target.value)} />
          </Field>
          <Field label={t("common.storage")} required error={err("storageCondition")}>
            <input value={quality.storageCondition} placeholder={t("supplier.lotEditor.coolRoomShaded")} disabled={!editable} onChange={(event) => set("storageCondition", event.target.value)} />
          </Field>
          <Field label={t("supplier.common.storageTemperature")} error={err("storageTemperature")}>
            <input value={quality.storageTemperature} placeholder="10–12 °C" disabled={!editable} onChange={(event) => set("storageTemperature", event.target.value)} />
          </Field>
        </div>
      </section>

      <section className="ph-card bf-form-section">
        <h2>{t("common.evidence")}</h2>
        <p className="bf-hint">{t("supplier.lotEditor.leastOnePhotoProduceEachDeclared")}</p>
        <div className="sm-files">
          {lot.evidence.length === 0 && <p className="bf-hint">{t("supplier.lotEditor.noFilesYet")}</p>}
          {lot.evidence.map((item) => (
            <div key={item.id} className="sm-file">
              <Pill tone={item.evidenceType === "PRODUCT_IMAGE" ? "good" : "neutral"}>{EVIDENCE_LABEL[item.evidenceType]}</Pill>
              <span title={item.fileName}>{item.fileName}</span>
              <small className="bf-hint">{when(item.uploadedAt)}</small>
              <button type="button" className="ph-btn ph-btn--icon" aria-label={t("common.openFileName", { fileName: item.fileName })} onClick={() => void lotApi.openEvidence(lot.id, item.id)}>
                <ExternalLink size={14} />
              </button>
              {item.removable && can("EVIDENCE_REMOVE") && (
                <button
                  type="button"
                  className="ph-btn ph-btn--icon"
                  aria-label={t("supplier.lotEditor.removeFileName", { fileName: item.fileName })}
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
            <select aria-label={t("supplier.lotEditor.kindOfFile")} value={type} onChange={(event) => setType(event.target.value as EvidenceType)}>
              {options(EVIDENCE_LABEL).map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <label className="ph-btn">
              <Upload size={14} /> {files.busy === "upload" ? t("supplier.lotEditor.uploading") : t("common.uploadFile")}
              <input type="file" hidden accept="image/jpeg,image/png,application/pdf" onChange={(event) => void upload(event.target.files?.[0])} />
            </label>
            <label className="ph-btn">
              <Camera size={14} /> {t("supplier.lotEditor.takePhoto")}
              <input type="file" hidden accept="image/*" capture="environment" onChange={(event) => void upload(event.target.files?.[0])} />
            </label>
            {!draft && <small className="bf-hint">{t("supplier.lotEditor.addingFileSavesNewVersionOnce")}</small>}
          </div>
        )}
        <ServerProblem problem={files.problem} />
        {fieldError(problem, "evidence") && <small className="bf-error">{fieldError(problem, "evidence")}</small>}
      </section>

      <section className="ph-card bf-form-section">
        <h2>{t("supplier.common.standards")}</h2>
        <div className="sm-files">
          {quality.standards.map((standard, index) => (
            <div key={index} className="sm-file">
              <select
                aria-label={t("common.standard")}
                value={standard.standardCode ?? (standard.otherName !== null ? "__other" : "")}
                disabled={!editable}
                onChange={(event) => {
                  const value = event.target.value;
                  const next = [...quality.standards];
                  next[index] = { ...standard, standardCode: value === "__other" || value === "" ? null : value, otherName: value === "__other" ? standard.otherName ?? "" : null };
                  set("standards", next);
                }}
              >
                <option value="">{t("common.choose")}</option>
                {standards.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name}
                  </option>
                ))}
                <option value="__other">{t("supplier.lotEditor.anotherStandard")}</option>
              </select>
              {standard.standardCode === null && standard.otherName !== null && (
                <input aria-label={t("supplier.lotEditor.standardName")} value={standard.otherName} disabled={!editable} onChange={(event) => { const next = [...quality.standards]; next[index] = { ...standard, otherName: event.target.value }; set("standards", next); }} />
              )}
              <select
                aria-label={t("common.certificate")}
                value={standard.certificateEvidenceId ?? ""}
                disabled={!editable}
                onChange={(event) => {
                  const next = [...quality.standards];
                  next[index] = { ...standard, certificateEvidenceId: event.target.value || null };
                  set("standards", next);
                }}
              >
                <option value="">{t("supplier.lotEditor.certificateFile")}</option>
                {certificates.map((file) => (
                  <option key={file.id} value={file.id}>
                    {file.fileName}
                  </option>
                ))}
              </select>
              {editable && (
                <button type="button" className="ph-btn ph-btn--icon" aria-label={t("supplier.lotEditor.removeStandard")} onClick={() => set("standards", quality.standards.filter((_, i) => i !== index))}>
                  <Trash2 size={14} />
                </button>
              )}
              {err(`standards[${index}]`) && <small className="bf-error">{err(`standards[${index}]`)}</small>}
            </div>
          ))}
        </div>
        {editable && (
          <button type="button" className="ph-btn" style={{ marginTop: 10 }} onClick={() => set("standards", [...quality.standards, { standardCode: null, otherName: null, certificateEvidenceId: null }])}>
            {t("supplier.lotEditor.addAStandard")}
          </button>
        )}
        {certificates.length === 0 && quality.standards.length > 0 && <p className="bf-hint">{t("supplier.lotEditor.uploadCertificateFileKindCertificateAbove")}</p>}
      </section>

      {draft && <AccuracyBox lot={lot} onLot={onLot} problem={problem} />}
    </>
  );
}

function AccuracyBox({ lot, onLot, problem }: { lot: Lot; onLot: (lot: Lot) => void; problem: Problem | null }) {
  const action = useAction();
  return (
    <section className="ph-card bf-form-section">
      <h2>{t("supplier.common.accuracy")}</h2>
      {lot.accuracyConfirmedAt ? (
        <p className="sm-callout is-good">
          <CircleCheck size={14} /> {t("supplier.lotEditor.confirmedQualityInformationEvidenceChangingAsks", { accuracyConfirmedAt: when(lot.accuracyConfirmedAt) })}
        </p>
      ) : (
        <>
          <p className="bf-hint">{t("supplier.lotEditor.saveQualityFirstConfirmBuyersRely")}</p>
          <button
            type="button"
            className="ph-btn"
            disabled={action.busy !== null}
            onClick={async () => {
              const next = await action.run("confirm", () => lotApi.confirmAccuracy(lot.id));
              if (next) onLot(next);
            }}
          >
            <CircleCheck size={14} /> {t("supplier.lotEditor.iConfirmInformationAccurate")}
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
        <h2>{t("common.price")}</h2>
        <p className="bf-hint">{t("supplier.lotEditor.optionalWithoutPriceSetWhenTrade")}</p>
        <div className="bf-grid">
          <Field label={t("common.askingPricePerKg")} error={err("askingPrice")}>
            <input type="number" min={0} value={terms.askingPrice ?? ""} disabled={!price} onChange={(event) => set("askingPrice", num(event.target.value))} />
          </Field>
          <Field label={t("common.offerValidUntil")} error={err("offerValidUntil")} hint={t("supplier.lotEditor.beforeSupplyDeadline")}>
            <input type="date" value={terms.offerValidUntil} disabled={!price} onChange={(event) => set("offerValidUntil", event.target.value)} />
          </Field>
          <Field label={t("supplier.lotEditor.howPriceWorkedOut")} wide error={err("priceNote")}>
            <input value={terms.priceNote} disabled={!price} onChange={(event) => set("priceNote", event.target.value)} />
          </Field>
        </div>
      </section>

      <section className="ph-card bf-form-section">
        <h2>{t("supplier.common.handover")}</h2>
        <div className="bf-grid">
          <div className="bf-field bf-field--wide">
            <span>{t("common.handoverPlace")}</span>
            <p className="sm-callout" style={{ margin: "6px 0" }}>
              {terms.deliveryAddress ? [terms.deliveryAddress, terms.deliveryWard, terms.deliveryProvince].filter(Boolean).join(", ") : t("supplier.lotEditor.notSetYet")}
            </p>
            {delivery && (
              <AddressSearch
                placeholder={t("supplier.lotEditor.searchAnotherAddress")}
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
          <Field label={t("common.province")} required error={err("deliveryProvince")}>
            <ProvinceInput value={terms.deliveryProvince} disabled={!delivery} onChange={(value) => onChange({ ...terms, deliveryProvince: value, deliveryLocationSource: "MANUAL", deliveryLatitude: null, deliveryLongitude: null })} />
          </Field>
          <Field label={t("common.wardCommune")} error={err("deliveryWard")}>
            <input value={terms.deliveryWard} disabled={!delivery} onChange={(event) => onChange({ ...terms, deliveryWard: event.target.value, deliveryLocationSource: "MANUAL" })} />
          </Field>
          <Field label={t("common.address")} required wide error={err("deliveryAddress")}>
            <input value={terms.deliveryAddress} disabled={!delivery} onChange={(event) => onChange({ ...terms, deliveryAddress: event.target.value, deliveryLocationSource: "MANUAL", deliveryLatitude: null, deliveryLongitude: null })} />
          </Field>
          <Field label={t("common.delivery")} required group wide error={err("deliveryMethod")}>
            <div className="bf-checks">
              {options(DELIVERY_LABEL).map((item) => (
                <label key={item.value}>
                  <input type="radio" name="delivery" checked={terms.deliveryMethod === item.value} disabled={!delivery} onChange={() => set("deliveryMethod", item.value)} /> {item.label}
                </label>
              ))}
            </div>
          </Field>
          <Field label={t("supplier.lotEditor.transportSupportVehicleNeeds")} wide error={err("transportConditions")}>
            <input value={terms.transportConditions} disabled={!delivery} onChange={(event) => set("transportConditions", event.target.value)} />
          </Field>
          <Field label={t("supplier.lotEditor.storageDuringTransport")} wide error={err("transitStorageConditions")}>
            <input value={terms.transitStorageConditions} disabled={!delivery} onChange={(event) => set("transitStorageConditions", event.target.value)} />
          </Field>
        </div>
      </section>

      <section className="ph-card bf-form-section">
        <h2>{t("supplier.lotEditor.orderConditions")}</h2>
        <div className="bf-grid">
          <Field label={t("supplier.lotEditor.minimumOrder", { unit: unit.toLowerCase() })} error={err("minimumOrderQuantity")}>
            <input type="number" min={0} step="0.001" value={terms.minimumOrderQuantity ?? ""} disabled={!delivery} onChange={(event) => set("minimumOrderQuantity", num(event.target.value))} />
          </Field>
          <Field label={t("common.partialOrders")} group error={err("partialSupplyAllowed")}>
            <label className="bf-checks">
              <input type="checkbox" checked={terms.partialSupplyAllowed} disabled={!delivery} onChange={(event) => set("partialSupplyAllowed", event.target.checked)} /> {t("supplier.common.buyersMayTakePartLot")}
            </label>
          </Field>
          <Field label={t("common.otherConditions")} wide error={err("termsDescription")}>
            <input value={terms.termsDescription} disabled={!delivery} onChange={(event) => set("termsDescription", event.target.value)} />
          </Field>
        </div>
      </section>
    </>
  );
}

const CHECK_LABEL: Record<string, string> = {
  lot: t("common.verification"),
  evidence: t("common.evidence"),
  accuracy: t("supplier.common.accuracy"),
  basics: t("supplier.lotEditor.basics"),
  quality: t("common.quality"),
  terms: t("common.supplyTerms"),
};

function ReviewSection({ lot, onStep }: { lot: Lot; onStep: (step: Step) => void }) {
  const navigate = useNavigate();
  const check = useResource<PublishCheck>(() => lotApi.publishCheck(lot.id), [lot.id, lot.updatedAt]);
  const action = useAction();
  const [reason, setReason] = useState("");

  if (check.loading && !check.data) return <Loading label={t("supplier.lotEditor.checkingTheLot")} />;
  if (check.error || !check.data) return <LoadFailed problem={check.error ?? { message: t("supplier.lotEditor.checkFailed"), fields: {} }} onRetry={() => void check.reload()} />;
  const errors = Object.entries(check.data.errors).map(([key, message]) => [key, serverText(message)]);
  const over = check.data.overPlan;

  const publish = async () => {
    const published = await action.run("publish", () => lotApi.publish(lot.id, reason));
    if (published) navigate(`/supplier/lots/${published.id}`, { replace: true });
  };

  return (
    <section className="ph-card bf-form-section">
      <h2>{t("supplier.lotEditor.readyToPublish")}</h2>
      {errors.length === 0 ? (
        <p className="sm-callout is-good">
          <CircleCheck size={14} /> {t("supplier.lotEditor.everythingPlaceOncePublishedBuyersFind")}
        </p>
      ) : (
        <div className="sm-callout is-bad">
          <strong>{t("supplier.lotEditor.thingSFixFirst", { errors: errors.length })}</strong>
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
            {t("supplier.lotEditor.plansLotsWouldTotalMoreExpects", { declaredQuantity: qty(over.declaredQuantity, over.quantityUnit), excessQuantity: qty(over.excessQuantity, over.quantityUnit), expectedQuantity: qty(over.expectedQuantity, over.quantityUnit) })}
          </p>
          <Field label={t("supplier.lotEditor.whyMorePlanExpects")} required wide error={fieldError(action.problem, "overPlanReason")}>
            <textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
        </>
      )}
      <ServerProblem problem={action.problem} />
      <ReviewSummary lot={lot} />
      <div className="bf-actions">
        <button type="button" className="ph-btn" onClick={() => void check.reload()}>
          {t("supplier.lotEditor.checkAgain")}
        </button>
        <button type="button" className="ph-btn ph-btn--primary" disabled={errors.length > 0 || (!!over && !reason.trim()) || action.busy !== null} onClick={() => void publish()}>
          {action.busy ? t("supplier.lotEditor.publishing") : t("common.publishLot")}
        </button>
      </div>
    </section>
  );
}

function ReviewSummary({ lot }: { lot: Lot }): ReactNode {
  return (
    <dl className="bf-facts">
      <div>
        <dt>{t("common.quantity")}</dt>
        <dd>{qty(lot.totalQuantity, lot.quantityUnit)}</dd>
      </div>
      <div>
        <dt>{t("common.onOffer")}</dt>
        <dd>
          {day(lot.availableFrom)} – {day(lot.availableUntil)}
        </dd>
      </div>
      <div>
        <dt>{t("supplier.lotEditor.files")}</dt>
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

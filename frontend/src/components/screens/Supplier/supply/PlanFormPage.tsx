// Create or change a production plan (SRD02-F01, F02). Areas are the supplier's verified ones; the crop is one the
// area declares (D04) and the variety comes from the catalog; the free area over the period is asked from the
// server (D05). Once the plan has lots, its area, variety and unit stay as they are (D02).
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Field, PageHead } from "../../Buyer/ui/parts";
import { LoadFailed, Loading, ServerProblem } from "@/components/verification/VerificationKit";
import { planApi, useCatalog } from "@/lib/supply/api";
import { cropName, ha, METHOD_LABEL, options, PRODUCTION_TYPE_LABEL, SEASON_LABEL } from "@/lib/supply/labels";
import type { Capacity, Plan, PlanInput } from "@/lib/supply/types";
import { supplierApi, useAction, useResource } from "@/lib/verification/api";
import { fieldError } from "@/lib/supply/errors";

const blank = (year: number): PlanInput => ({
  productionAreaId: "",
  varietyId: null,
  productionYear: year,
  season: "",
  productionStart: "",
  productionEnd: "",
  sowingDate: "",
  growthDays: null,
  harvestStart: "",
  harvestEnd: "",
  cultivationAreaHa: null,
  cultivationMethod: "",
  productionType: "",
  expectedQuantity: null,
  quantityUnit: "KG",
  technicalInfo: "",
  notes: "",
  yieldFactors: "",
});

const fromPlan = (plan: Plan): PlanInput => ({
  productionAreaId: plan.area.id,
  varietyId: plan.varietyId,
  productionYear: plan.productionYear,
  season: plan.season,
  productionStart: plan.productionStart,
  productionEnd: plan.productionEnd,
  sowingDate: plan.sowingDate,
  growthDays: plan.growthDays,
  harvestStart: plan.harvestStart,
  harvestEnd: plan.harvestEnd,
  cultivationAreaHa: plan.cultivationAreaHa,
  cultivationMethod: plan.cultivationMethod,
  productionType: plan.productionType,
  expectedQuantity: plan.expectedQuantity,
  quantityUnit: plan.quantityUnit,
  technicalInfo: plan.technicalInfo ?? "",
  notes: plan.notes ?? "",
  yieldFactors: plan.yieldFactors ?? "",
});

const num = (value: string) => (value === "" ? null : Number(value));

export default function PlanFormPage() {
  const { id } = useParams();
  const existing = useResource(() => (id ? planApi.get(id) : Promise.resolve(null)), [id]);
  if (id && existing.loading && !existing.data) return <main className="ph-main"><Loading label="Loading the plan…" /></main>;
  if (id && existing.error) return <main className="ph-main"><LoadFailed problem={existing.error} onRetry={() => void existing.reload()} /></main>;
  return <PlanForm key={existing.data?.id ?? "new"} plan={existing.data ?? null} />;
}

function PlanForm({ plan }: { plan: Plan | null }) {
  const navigate = useNavigate();
  const catalog = useCatalog();
  const areas = useResource(() => supplierApi.areas(), []);
  const [input, setInput] = useState<PlanInput>(() => (plan ? fromPlan(plan) : blank(new Date().getFullYear())));
  const [crop, setCrop] = useState(plan?.productName ?? "");
  const [loadedCapacity, setCapacity] = useState<{ key: string; value: Capacity } | null>(null);
  const action = useAction();
  const locked = new Set(plan?.lockedFields ?? []);
  const set = <K extends keyof PlanInput>(key: K, value: PlanInput[K]) => setInput((current) => ({ ...current, [key]: value }));
  const err = (key: string) => fieldError(action.problem, key);

  const verified = useMemo(() => (areas.data ?? []).filter((area) => area.review.status === "VERIFIED" || area.id === plan?.area.id), [areas.data, plan]);
  // A new plan on the supplier's only verified area starts on it.
  const areaId = input.productionAreaId || (!plan && verified.length === 1 ? verified[0].id : "");
  const area = verified.find((item) => item.id === areaId);
  const crops = useMemo(() => {
    const byName = new Map<string, string | null>();
    area?.crops.forEach((item) => byName.set(item.productName, item.productNameVi));
    return Array.from(byName.entries());
  }, [area]);
  const varieties = catalog.varieties.filter((item) => item.crop === crop);
  const weightUnits = catalog.units.filter((unit) => unit.category === "QUANTITY_WEIGHT");

  // Area free over the period (D05), asked again when the area or the period changes.
  const periodReady = !!areaId && !!input.productionStart && !!input.productionEnd && input.productionEnd >= input.productionStart;
  const capacityKey = `${areaId}|${input.productionStart}|${input.productionEnd}`;
  useEffect(() => {
    if (!periodReady) return;
    let live = true;
    planApi
      .capacity(areaId, input.productionStart, input.productionEnd, plan?.id)
      .then((value) => live && setCapacity({ key: capacityKey, value }))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [periodReady, areaId, input.productionStart, input.productionEnd, plan?.id, capacityKey]);
  const capacity = periodReady && loadedCapacity?.key === capacityKey ? loadedCapacity.value : null;

  const save = async () => {
    const body = { ...input, productionAreaId: areaId };
    const saved = await action.run("save", () => (plan ? planApi.update(plan.id, body) : planApi.create(body)));
    if (saved) navigate(`/supplier/plans/${saved.id}`);
  };

  const back = plan ? `/supplier/plans/${plan.id}` : "/supplier/plans";
  return (
    <main className="ph-main bf-page">
      <Link to={back} className="ph-back">
        <ArrowLeft size={16} /> {plan ? plan.planCode : "Production plans"}
      </Link>
      <PageHead
        eyebrow={plan ? `Change plan ${plan.planCode}` : "New production plan"}
        title={crop ? `${cropName(crop, crops.find(([name]) => name === crop)?.[1])}${area ? ` on ${area.areaName}` : ""}` : "What will you grow?"}
        summary="Every field is checked when you save; errors show next to the field."
      />

      {areas.loading && !areas.data ? (
        <Loading label="Loading your production areas…" />
      ) : verified.length === 0 ? (
        <p className="bf-gate">
          Plans are made on a verified production area. <Link to="/supplier/areas">Production areas</Link>
        </p>
      ) : (
        <form
          className="lc-form"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          {plan && plan.lotCount > 0 && <p className="sm-callout">This plan has {plan.lotCount} lot(s): its production area, variety and unit stay as they are, and the production period must keep every lot's harvest date.</p>}

          <section className="ph-card bf-form-section">
            <h2>1. Area and crop</h2>
            <div className="bf-grid">
              <Field label="Production area" required error={err("productionAreaId")} wide>
                <select
                  value={areaId}
                  disabled={locked.has("productionAreaId")}
                  onChange={(event) => {
                    setCrop("");
                    setInput((current) => ({ ...current, productionAreaId: event.target.value, varietyId: null }));
                  }}
                >
                  <option value="">Choose a verified area…</option>
                  {verified.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.areaCode} · {item.areaName} · {ha(item.totalAreaHa)} · {item.province}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Crop" required hint="Crops declared for this area">
                <select
                  value={crop}
                  disabled={!area || locked.has("varietyId")}
                  onChange={(event) => {
                    setCrop(event.target.value);
                    set("varietyId", null);
                  }}
                >
                  <option value="">Choose…</option>
                  {crops.map(([name, vi]) => (
                    <option key={name} value={name}>
                      {cropName(name, vi)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Variety" required error={err("varietyId")}>
                <select value={input.varietyId ?? ""} disabled={!crop || locked.has("varietyId")} onChange={(event) => set("varietyId", num(event.target.value))}>
                  <option value="">Choose…</option>
                  {varieties.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                      {item.originRegion ? ` · ${item.originRegion}` : ""}
                    </option>
                  ))}
                </select>
              </Field>
              {area && (
                <div className="bf-field bf-field--wide">
                  <small className="bf-hint">
                    {area.detailAddress}, {area.ward}, {area.province} · total {ha(area.totalAreaHa)}
                  </small>
                </div>
              )}
            </div>
          </section>

          <section className="ph-card bf-form-section">
            <h2>2. Season and dates</h2>
            <div className="bf-grid">
              <Field label="Production year" required error={err("productionYear")}>
                <input type="number" value={input.productionYear ?? ""} onChange={(event) => set("productionYear", num(event.target.value))} />
              </Field>
              <Field label="Season" required error={err("season")}>
                <select value={input.season} onChange={(event) => set("season", event.target.value as PlanInput["season"])}>
                  <option value="">Choose…</option>
                  {options(SEASON_LABEL).map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Production starts" required error={err("productionStart")}>
                <input type="date" value={input.productionStart} onChange={(event) => set("productionStart", event.target.value)} />
              </Field>
              <Field label="Production ends" required error={err("productionEnd")}>
                <input type="date" value={input.productionEnd} onChange={(event) => set("productionEnd", event.target.value)} />
              </Field>
              <Field label="Sowing / planting date" required error={err("sowingDate")}>
                <input type="date" value={input.sowingDate} onChange={(event) => set("sowingDate", event.target.value)} />
              </Field>
              <Field label="Growth period (days)" error={err("growthDays")}>
                <input type="number" min={1} value={input.growthDays ?? ""} onChange={(event) => set("growthDays", num(event.target.value))} />
              </Field>
              <Field label="Harvest from" required error={err("harvestStart")}>
                <input type="date" value={input.harvestStart} onChange={(event) => set("harvestStart", event.target.value)} />
              </Field>
              <Field label="Harvest to" required error={err("harvestEnd")}>
                <input type="date" value={input.harvestEnd} onChange={(event) => set("harvestEnd", event.target.value)} />
              </Field>
            </div>
          </section>

          <section className="ph-card bf-form-section">
            <h2>3. Scale and yield</h2>
            <div className="bf-grid">
              <Field
                label="Area to cultivate (ha)"
                required
                error={err("cultivationAreaHa")}
                hint={capacity ? `${ha(capacity.freeHa)} free of ${ha(capacity.totalAreaHa)} over this period` : "Choose the production period to see what is free"}
              >
                <input type="number" step="0.0001" min={0} value={input.cultivationAreaHa ?? ""} onChange={(event) => set("cultivationAreaHa", num(event.target.value))} />
              </Field>
              <Field label="Farming method" required error={err("cultivationMethod")}>
                <select value={input.cultivationMethod} onChange={(event) => set("cultivationMethod", event.target.value as PlanInput["cultivationMethod"])}>
                  <option value="">Choose…</option>
                  {options(METHOD_LABEL).map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Grown in" required error={err("productionType")}>
                <select value={input.productionType} onChange={(event) => set("productionType", event.target.value as PlanInput["productionType"])}>
                  <option value="">Choose…</option>
                  {options(PRODUCTION_TYPE_LABEL).map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Expected yield" required error={err("expectedQuantity")}>
                <input type="number" step="0.001" min={0} value={input.expectedQuantity ?? ""} onChange={(event) => set("expectedQuantity", num(event.target.value))} />
              </Field>
              <Field label="Unit" required error={err("quantityUnit")}>
                <select value={input.quantityUnit} disabled={locked.has("quantityUnit")} onChange={(event) => set("quantityUnit", event.target.value)}>
                  {(weightUnits.length ? weightUnits : [{ code: "KG", name: "Kilogram" }]).map((unit) => (
                    <option key={unit.code} value={unit.code}>
                      {unit.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </section>

          <section className="ph-card bf-form-section">
            <h2>4. Notes</h2>
            <div className="bf-grid">
              <Field label="Technical information" wide error={err("technicalInfo")}>
                <textarea rows={2} value={input.technicalInfo} onChange={(event) => set("technicalInfo", event.target.value)} />
              </Field>
              <Field label="Production conditions" wide error={err("notes")}>
                <textarea rows={2} value={input.notes} onChange={(event) => set("notes", event.target.value)} />
              </Field>
              <Field label="What could change the yield (weather, pests…)" wide error={err("yieldFactors")}>
                <textarea rows={2} value={input.yieldFactors} onChange={(event) => set("yieldFactors", event.target.value)} />
              </Field>
            </div>
          </section>

          <ServerProblem problem={action.problem} />
          <div className="bf-actions">
            <Link to={back} className="ph-btn">
              Cancel
            </Link>
            <button type="submit" className="ph-btn ph-btn--primary" disabled={action.busy !== null}>
              {action.busy ? "Saving…" : plan ? "Save changes" : "Create plan"}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}

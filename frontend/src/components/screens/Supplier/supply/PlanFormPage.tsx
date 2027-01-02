// SUP-04: a season plan in six fields. The rest (season dates, method, year) is filled in by the server. Once the plan
// has lots, its area and variety stay as they are.
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { DatePicker } from "@/components/farmora/date-picker";
import { EmptyState, ListSkeleton, LoadError, Notice } from "@/components/farmora/display";
import { Combobox, FormField, NumberInput } from "@/components/farmora/form";
import { PageHeader } from "@/components/farmora/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { dayOf, formatNumber, isoDay } from "@/lib/format";
import { planApi, useCatalog } from "@/lib/supply/api";
import { options, SEASON_LABEL } from "@/lib/supply/labels";
import type { Plan, PlanInput, Season } from "@/lib/supply/types";
import { supplierApi, toProblem, useResource } from "@/lib/verification/api";
import { focusFirstError, type FieldMessages } from "@/lib/verification/forms";
import type { Area } from "@/lib/verification/types";
import { dataLabel, t } from "@/i18n";
import { hectaresOf } from "../verification/identity";
import { KG_IN } from "./lotFacts";

const HARVEST_DAYS = 30;
const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

export default function PlanFormPage() {
  const { id } = useParams();
  const page = useResource<{ plan: Plan | null; areas: Area[] }>(
    async () => {
      const [plan, areas] = await Promise.all([id ? planApi.get(id) : Promise.resolve(null), supplierApi.areas()]);
      return { plan, areas };
    },
    [id],
  );
  const data = page.data;
  return (
    <main className="ph-main bf-page">
      <div className="mx-auto w-full max-w-3xl">
        <PageHeader
          title={id ? t("supplier.planForm.editTitle") : t("supplier.planForm.newTitle")}
          description={t("supplier.planForm.intro")}
          crumbs={[{ label: t("supplier.plans.title"), to: "/supplier/plans" }]}
        />
        {!data || (id && data.plan?.id !== id) ? page.error ? <LoadError onRetry={() => void page.reload()} /> : <ListSkeleton /> : <PlanForm key={id ?? "new"} plan={data.plan} areas={data.areas} />}
      </div>
    </main>
  );
}

function PlanForm({ plan, areas }: { plan: Plan | null; areas: Area[] }) {
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const catalog = useCatalog();
  const usable = areas.filter((area) => area.review.status !== "REJECTED" || area.id === plan?.area.id);
  const asked = usable.find((area) => area.id === search.get("area"))?.id;

  const [areaId, setAreaId] = useState(plan?.area.id ?? asked ?? (usable.length === 1 ? usable[0].id : ""));
  const [varietyId, setVarietyId] = useState(plan ? String(plan.varietyId) : "");
  const [season, setSeason] = useState<Season | "">(plan?.season ?? "");
  const [harvest, setHarvest] = useState<Date | undefined>(plan ? dayOf(plan.harvestStart) : undefined);
  const [hectares, setHectares] = useState(plan ? String(plan.cultivationAreaHa).replace(".", t("supplier.verification.decimalMark")) : "");
  const [expected, setExpected] = useState<number | null>(plan ? Math.round(plan.expectedQuantity * (KG_IN[plan.quantityUnit] ?? 1)) : null);
  const [errors, setErrors] = useState<FieldMessages>({});
  const [busy, setBusy] = useState(false);
  const [free, setFree] = useState<{ key: string; hectares: number }>();
  const locked = new Set(plan?.lockedFields ?? []);

  // The land left over the period the plan covers: from planting (today at the latest) until a month after harvest.
  const today = isoDay(new Date());
  const start = harvest && [plan?.productionStart ?? today, isoDay(harvest)].sort()[0];
  const end = harvest && [plan?.productionEnd ?? "", isoDay(addDays(harvest, HARVEST_DAYS))].sort()[1];
  const period = areaId && start && end ? `${areaId}|${start}|${end}` : "";
  useEffect(() => {
    if (!period) return;
    let live = true;
    const [area, from, to] = period.split("|");
    planApi.capacity(area, from, to, plan?.id).then(
      (capacity) => live && setFree({ key: period, hectares: capacity.freeHa }),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [period, plan?.id]);

  if (usable.length === 0) {
    return (
      <EmptyState
        title={t("supplier.planForm.noArea")}
        description={t("supplier.planForm.noAreaHint")}
        action={
          <Button asChild>
            <Link to="/supplier/areas">{t("common.productionAreas")}</Link>
          </Button>
        }
      />
    );
  }

  const clear = (...keys: string[]) => setErrors((found) => Object.fromEntries(Object.entries(found).filter(([key]) => !keys.includes(key))));
  const areaOptions = usable.map((area) => ({
    value: area.id,
    label: `${area.areaName} (${area.areaCode} · ${formatNumber(Number(area.totalAreaHa))} ha)`,
    hint: area.review.status === "VERIFIED" ? `✓ ${t("landing.trustLabels.origin")}` : t("supplier.verification.originDeclared"),
  }));
  const varieties = [...catalog.varieties]
    .map((item) => ({ value: String(item.id), label: `${dataLabel(item.crop)} – ${dataLabel(item.name)}` }))
    .sort((a, b) => a.label.localeCompare(b.label, "vi"));

  const save = async (andLot: boolean) => {
    const size = hectaresOf(hectares);
    const found: FieldMessages = {
      ...(!areaId && { productionAreaId: t("verification.fillThisIn") }),
      ...(!varietyId && { varietyId: t("verification.fillThisIn") }),
      ...(!season && { season: t("verification.fillThisIn") }),
      ...(!harvest && { harvestStart: t("verification.fillThisIn") }),
      ...(size === null && { cultivationAreaHa: t("supplier.verification.hectaresFormat") }),
      ...(!expected && { expectedQuantity: t("verification.fillThisIn") }),
    };
    const fail = (messages: FieldMessages) => {
      setErrors(messages);
      focusFirstError(document.getElementById("plan-form"));
    };
    if (Object.keys(found).length > 0) return fail(found);
    setErrors({});
    // A plan with lots keeps its unit; every other one is saved in kg.
    const unit = plan && plan.lotCount > 0 ? plan.quantityUnit : "KG";
    const input: PlanInput = {
      productionAreaId: areaId,
      varietyId: Number(varietyId),
      season: season as Season,
      harvestStart: isoDay(harvest!),
      cultivationAreaHa: size,
      expectedQuantity: expected! / (KG_IN[unit] ?? 1),
      quantityUnit: unit,
      productionYear: null,
      productionStart: "",
      productionEnd: "",
      sowingDate: "",
      growthDays: null,
      harvestEnd: "",
      cultivationMethod: "",
      productionType: "",
      technicalInfo: "",
      notes: "",
      yieldFactors: "",
    };
    setBusy(true);
    try {
      const saved = await (plan ? planApi.update(plan.id, input) : planApi.create(input));
      toast.success(t("supplier.planForm.saved"));
      navigate(andLot ? `/supplier/lots/new?plan=${saved.id}` : "/supplier/plans");
    } catch (error) {
      const { message, fields } = toProblem(error);
      // The season's dates are not on the form; their errors belong to the harvest date.
      const harvestError = fields.productionEnd ?? fields.harvestEnd ?? fields.productionStart;
      if (Object.keys(fields).length > 0) fail({ ...fields, ...(harvestError && { harvestStart: harvestError }) });
      else toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const size = hectaresOf(hectares);
  const left = free && free.key === period ? free.hectares : undefined;
  const shown = ["productionAreaId", "varietyId", "season", "harvestStart", "harvestEnd", "productionStart", "productionEnd", "cultivationAreaHa", "expectedQuantity"];
  const rest = Object.entries(errors).filter(([key]) => !shown.includes(key));

  return (
    <Card>
      <CardContent>
        <form
          id="plan-form"
          noValidate
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void save(!plan);
          }}
        >
          {plan && plan.lotCount > 0 && (
            <div className="sm:col-span-2">
              <Notice title={t("supplier.planForm.planLotSProductionAreaVariety", { lotCount: plan.lotCount })} />
            </div>
          )}
          <FormField label={t("common.productionArea")} className="sm:col-span-2" error={errors.productionAreaId} hint={left === undefined ? undefined : t("supplier.planForm.freeArea", { area: formatNumber(left) })}>
            {(control) => <Combobox {...control} disabled={locked.has("productionAreaId")} options={areaOptions} value={areaId} onChange={(value) => { setAreaId(value); clear("productionAreaId", "cultivationAreaHa"); }} />}
          </FormField>
          <FormField label={t("supplier.planForm.cropAndVariety")} className="sm:col-span-2" error={errors.varietyId}>
            {(control) => <Combobox {...control} disabled={locked.has("varietyId")} options={varieties} value={varietyId} onChange={(value) => { setVarietyId(value); clear("varietyId"); }} />}
          </FormField>
          <FormField label={t("common.season")} error={errors.season}>
            {(control) => (
              <Select value={season} onValueChange={(value) => { setSeason(value as Season); clear("season"); }}>
                <SelectTrigger {...control} className="w-full">
                  <SelectValue placeholder={t("common.choose")} />
                </SelectTrigger>
                <SelectContent>
                  {options(SEASON_LABEL).map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField label={t("supplier.planForm.harvestDate")} error={errors.harvestStart}>
            {(control) => <DatePicker {...control} value={harvest} disabled={{ before: addDays(new Date(), -HARVEST_DAYS) }} onChange={(value) => { setHarvest(value); clear("harvestStart"); }} />}
          </FormField>
          <FormField label={t("supplier.planForm.hectares")} error={errors.cultivationAreaHa} hint={size !== null && left !== undefined && size > left ? t("supplier.planForm.overFreeArea") : t("supplier.planForm.hectaresHint")}>
            {(control) => (
              <InputGroup>
                <InputGroupInput {...control} inputMode="decimal" className="tabular" value={hectares} onChange={(event) => { setHectares(event.target.value); clear("cultivationAreaHa"); }} />
                <InputGroupAddon align="inline-end">
                  <InputGroupText>ha</InputGroupText>
                </InputGroupAddon>
              </InputGroup>
            )}
          </FormField>
          <FormField label={t("supplier.common.expectedYield")} error={errors.expectedQuantity} hint={expected && expected >= 1000 ? t("supplier.planForm.inTonnes", { tonnes: formatNumber(expected / 1000) }) : undefined}>
            {(control) => <NumberInput {...control} unit={t("common.kg")} value={expected} onChange={(value) => { setExpected(value); clear("expectedQuantity"); }} />}
          </FormField>
          {rest.length > 0 && (
            <div className="sm:col-span-2">
              <Notice tone="danger" title={rest.map(([, message]) => message).join(" · ")} />
            </div>
          )}
          <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:col-span-2 sm:flex-row sm:justify-end">
            {!plan && (
              <Button type="button" variant="outline" disabled={busy} onClick={() => void save(false)}>
                {t("supplier.planForm.save")}
              </Button>
            )}
            <Button type="submit" disabled={busy}>
              {plan ? t("common.saveChanges") : t("supplier.planForm.saveAndCreateLot")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

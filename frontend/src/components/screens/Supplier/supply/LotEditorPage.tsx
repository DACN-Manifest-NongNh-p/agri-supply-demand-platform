// SUP-05: one page to make or change a supply lot: where it comes from, how much and when, quality and price, and
// its photos. A draft is saved or published; a published lot is saved as a new version with a reason.
import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { DateRange } from "react-day-picker";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DateRangePicker } from "@/components/farmora/date-picker";
import { ReasonDialog } from "@/components/farmora/dialogs";
import { ListSkeleton, LoadError, Notice } from "@/components/farmora/display";
import { FileUpload } from "@/components/farmora/file-upload";
import { Combobox, FormField, FormSection, NumberInput } from "@/components/farmora/form";
import { PageHeader } from "@/components/farmora/page-header";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AddressFields } from "@/components/verification/profileParts";
import { dayOf, formatNumber, isoDay } from "@/lib/format";
import { lotApi, planApi, useCatalog, type LotSource } from "@/lib/supply/api";
import { DELIVERY_LABEL, options, PACKAGING_LABEL } from "@/lib/supply/labels";
import type { Catalog, DeliveryMethod, EditGroup, Evidence, Lot, LotBasics, LotQuality, LotTerms, PackagingType, Plan, StandardInput } from "@/lib/supply/types";
import { supplierApi, toProblem, useResource } from "@/lib/verification/api";
import { focusFirstError, type FieldMessages } from "@/lib/verification/forms";
import type { Area } from "@/lib/verification/types";
import { dataLabel, t } from "@/i18n";
import { hectaresOf } from "../verification/identity";
import { inKg, KG_IN, produceName } from "./lotFacts";
import { LotPhoto } from "./parts";

const LOT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The season plan made for a quick lot ends a month after its first delivery day. */
const HARVEST_DAYS = 30;
/** The pack size the server writes for a packaging type when the supplier gives none (stored text, not a label). */
const DEFAULT_SPEC: Record<PackagingType, string> = { CARTON: "Th\u00f9ng", CRATE: "S\u1ecdt", BAG: "Bao", BASKET: "R\u1ed5", BULK: "H\u00e0ng x\u00e1", OTHER: "Kh\u00e1c" };

type Source = "plan" | "quick";
type Mode = "draft" | "publish" | "revise";
type Standard = StandardInput & { file?: File | null };

export default function LotEditorPage() {
  const { id } = useParams();
  const page = useResource<{ lot: Lot | null; plans: Plan[]; areas: Area[] }>(
    async () => {
      const [lot, plans, areas] = await Promise.all([id ? lotApi.get(id) : Promise.resolve(null), planApi.list(), supplierApi.areas()]);
      return { lot, plans, areas };
    },
    [id],
  );
  const data = page.data && (page.data.lot?.id ?? undefined) === id ? page.data : null;
  // An ended lot has nothing left to change.
  if (data?.lot && data.lot.status !== "DRAFT" && data.lot.editable.length === 0) return <Navigate to={`/supplier/lots/${data.lot.lotCode}`} replace />;
  return (
    <main className="ph-main bf-page">
      <PageHeader
        title={data?.lot ? t("supplier.lotEditor.editTitle", { code: data.lot.lotCode }) : t("supplier.lots.newLot")}
        description={t("supplier.lotEditor.intro")}
        crumbs={[{ label: t("supplier.lots.title"), to: "/supplier/lots" }]}
      />
      {!data ? page.error ? <LoadError onRetry={() => void page.reload()} /> : <ListSkeleton /> : <LotForm key={id ?? "new"} initial={data.lot} plans={data.plans} areas={data.areas} />}
    </main>
  );
}

function LotForm({ initial, plans, areas }: { initial: Lot | null; plans: Plan[]; areas: Area[] }) {
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const catalog = useCatalog();
  /** Set by the first save, so a second press changes the same lot and makes no other one. */
  const [lot, setLot] = useState(initial);
  const published = !!lot && lot.status !== "DRAFT";
  const can = (group: EditGroup) => !lot || lot.editable.includes(group);

  const usable = plans.filter((plan) => plan.usable);
  const openAreas = areas.filter((area) => area.review.status !== "REJECTED");
  const asked = usable.find((plan) => plan.id === search.get("plan"))?.id;
  const [source, setSource] = useState<Source>(initial || usable.length > 0 ? "plan" : "quick");
  const [planId, setPlanId] = useState(initial?.origin.planId ?? asked ?? (usable.length === 1 ? usable[0].id : ""));
  const [areaId, setAreaId] = useState(openAreas.length === 1 ? openAreas[0].id : "");
  const [varietyId, setVarietyId] = useState("");
  /** null until typed: the field then shows the land still free. */
  const [hectares, setHectares] = useState<string | null>(null);
  const [free, setFree] = useState<{ key: string; hectares: number }>();

  const [total, setTotal] = useState<number | null>(initial ? inKg(initial.totalQuantity, initial.quantityUnit) : null);
  const [minimum, setMinimum] = useState<number | null>(initial?.minimumOrderQuantity ? inKg(initial.minimumOrderQuantity, initial.quantityUnit) : null);
  const [range, setRange] = useState<DateRange | undefined>(initial?.availableFrom ? { from: dayOf(initial.availableFrom), to: initial.availableUntil ? dayOf(initial.availableUntil) : undefined } : undefined);
  const [packaging, setPackaging] = useState<PackagingType | "">(initial?.packagingType ?? "");
  const [grade, setGrade] = useState(initial?.grade?.code ?? "");
  const [price, setPrice] = useState(initial?.terms?.askingPrice ?? null);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [attributes, setAttributes] = useState<Record<string, string>>(() => (initial ? qualityOf(initial).attributes : {}));
  const [standards, setStandards] = useState<Standard[]>(() => (initial ? qualityOf(initial).standards : []));
  /** Only what the supplier changed; the rest stays as the lot has it (from the area on a new one). */
  const [delivery, setDelivery] = useState<Partial<LotTerms>>({});
  const [photos, setPhotos] = useState<File[]>([]);
  const [accuracy, setAccuracy] = useState(!!initial?.accuracyConfirmedAt);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<FieldMessages>({});
  const [busy, setBusy] = useState<Mode | null>(null);
  const [overPlan, setOverPlan] = useState<{ message: string; mode: Mode }>();
  const [more, setMore] = useState(() => (initial && (Object.keys(qualityOf(initial).attributes).length > 0 || initial.standards.length > 0) ? "more" : ""));

  const plan = usable.find((item) => item.id === planId);
  const variety = catalog.varieties.find((item) => String(item.id) === varietyId);
  const crop = lot?.productName ?? (source === "plan" ? plan?.productName : variety?.crop);
  const grades = catalog.grades.filter((item) => item.crop === crop).sort((a, b) => a.rank - b.rank);
  const saved = lot?.evidence.filter((item) => item.evidenceType === "PRODUCT_IMAGE") ?? [];

  // The land left over the season a quick lot's plan covers.
  const today = isoDay(new Date());
  const first = range?.from ? isoDay(range.from) : today;
  const until = range?.from ?? new Date();
  const period = !lot && source === "quick" && areaId ? `${areaId}|${[today, first].sort()[0]}|${isoDay(new Date(until.getFullYear(), until.getMonth(), until.getDate() + HARVEST_DAYS))}` : "";
  useEffect(() => {
    if (!period) return;
    let live = true;
    const [area, from, to] = period.split("|");
    planApi.capacity(area, from, to).then(
      (capacity) => live && setFree({ key: period, hectares: capacity.freeHa }),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [period]);
  const left = free && free.key === period ? free.hectares : undefined;
  const size = hectares ?? (left ? String(left).replace(".", t("supplier.verification.decimalMark")) : "");

  const clear = (...keys: string[]) => setErrors((found) => Object.fromEntries(Object.entries(found).filter(([key]) => !keys.includes(key))));
  const pickDelivery = <K extends keyof LotTerms>(key: K, base: LotTerms | null) => (delivery[key] ?? base?.[key] ?? "") as LotTerms[K];
  const baseTerms = lot ? termsOf(lot) : null;
  const moveTo = (change: Partial<LotTerms>) => {
    setDelivery((current) => ({ ...current, ...change }));
    clear("terms.deliveryProvince", "terms.deliveryWard", "terms.deliveryAddress", "terms.deliveryMethod");
  };

  /** The sections as the server takes them: each one whole, built on what the lot already holds. */
  const sections = (base: Lot, rows: Standard[]): { basics: LotBasics; quality: LotQuality; terms: LotTerms } => {
    const unit = KG_IN[base.quantityUnit] ?? 1;
    const quality = qualityOf(base);
    const terms = termsOf(base);
    const renamed = packaging && quality.packagingType && packaging !== quality.packagingType && quality.packagingSpec === DEFAULT_SPEC[quality.packagingType];
    const next: LotTerms = { ...terms, ...delivery, askingPrice: price, minimumOrderQuantity: minimum === null ? null : minimum / unit };
    return {
      basics: {
        ...basicsOf(base),
        totalQuantity: total === null ? null : total / unit,
        availableFrom: range?.from ? isoDay(range.from) : "",
        availableUntil: range?.to ? isoDay(range.to) : range?.from ? isoDay(range.from) : "",
        description,
      },
      quality: {
        ...quality,
        gradeCode: grade,
        attributes: Object.fromEntries(Object.entries(attributes).filter(([, value]) => value.trim() !== "")),
        standards: rows.map(({ standardCode, otherName, certificateEvidenceId }) => ({ standardCode, otherName, certificateEvidenceId })),
        packagingType: packaging,
        packagingSpec: renamed ? DEFAULT_SPEC[packaging as PackagingType] : quality.packagingSpec,
      },
      terms: price === null ? next : { ...next, currency: next.currency || "VND", priceUnit: next.priceUnit || "PER_KG" },
    };
  };

  /** What can be told before anything is sent, so that no half-made draft is left behind. */
  const missing = (mode: Mode): FieldMessages => {
    const need = t("verification.fillThisIn");
    const full = mode !== "draft";
    const quick = !lot && source === "quick";
    return {
      ...(!lot && source === "plan" && !planId && { productionPlanId: need }),
      ...(quick && !areaId && { "quickPlan.productionAreaId": need }),
      ...(quick && !varietyId && { "quickPlan.varietyId": need }),
      ...(quick && hectaresOf(size) === null && { "quickPlan.cultivationAreaHa": t("supplier.verification.hectaresFormat") }),
      ...(!total && { "basics.totalQuantity": need }),
      ...((full || quick) && !range?.from && { "basics.availableFrom": need }),
      ...(full && !description.trim() && { "basics.description": need }),
      ...(full && !packaging && { "quality.packagingType": need }),
      ...(mode === "publish" && saved.length + photos.length === 0 && { evidence: t("supplier.lotEditor.needPhoto") }),
      ...(mode === "publish" && !accuracy && { accuracy: t("supplier.lotEditor.needAccuracy") }),
      ...(mode === "revise" && !reason.trim() && { reason: need }),
    };
  };

  const fail = (found: FieldMessages) => {
    setErrors(found);
    if (Object.keys(found).some((key) => /^(quality\.(attributes|standards)|terms\.delivery)/.test(key))) setMore("more");
    focusFirstError(document.getElementById("lot-form"));
  };

  const save = async (mode: Mode, overPlanReason?: string) => {
    const found = missing(mode);
    if (Object.keys(found).length > 0) return fail(found);
    setErrors({});
    setBusy(mode);
    let current = lot;
    const keep = (next: Lot) => {
      current = next;
      setLot(next);
    };
    let added = false;
    try {
      if (!current) {
        const from: LotSource = source === "plan" ? { productionPlanId: planId } : { quickPlan: { productionAreaId: areaId, varietyId: Number(varietyId), cultivationAreaHa: hectaresOf(size)! } };
        keep(
          await lotApi.create(from, {
            lotName: "",
            description,
            additionalInfo: "",
            additionalSupply: "",
            totalQuantity: total,
            quantityUnit: "KG",
            harvestDate: "",
            expectedHarvestDate: "",
            availableFrom: range?.from ? isoDay(range.from) : "",
            availableUntil: range?.to ? isoDay(range.to) : range?.from ? isoDay(range.from) : "",
          }),
        );
      }
      const id = current!.id;
      for (const photo of photos) {
        keep(await lotApi.addEvidence(id, "PRODUCT_IMAGE", photo));
        setPhotos((rest) => rest.filter((item) => item !== photo));
        added = true;
      }
      const rows = [...standards];
      for (const [index, row] of rows.entries()) {
        if (!row.file) continue;
        const before = new Set(current!.evidence.map((item) => item.id));
        keep(await lotApi.addEvidence(id, "STANDARD_CERTIFICATE", row.file));
        rows[index] = { ...row, file: null, certificateEvidenceId: current!.evidence.find((item) => !before.has(item.id))?.id ?? null };
        setStandards([...rows]);
        added = true;
      }
      const body = sections(current!, rows);
      if (mode === "revise") {
        try {
          keep(await lotApi.revise(id, { basics: body.basics, quality: can("QUALITY") ? body.quality : undefined, terms: body.terms, reason, confirmAccuracy: accuracy, overPlanReason }));
        } catch (error) {
          // A file alone is already saved as a new version: there is nothing more to change then.
          const keys = Object.keys(toProblem(error).fields);
          if (!added || keys.length !== 1 || keys[0] !== "form") throw error;
        }
        toast.success(t("supplier.lotEditor.versionSaved"));
        navigate(`/supplier/lots/${current!.lotCode}`);
        return;
      }
      keep(await lotApi.saveDraft(id, body));
      if (accuracy) keep(await lotApi.confirmAccuracy(id));
      if (mode === "publish") {
        keep(await lotApi.publish(id, overPlanReason));
        toast.success(t("supplier.lotEditor.publishedToast"));
        navigate(`/supplier/lots/${current!.lotCode}`);
        return;
      }
      toast.success(t("supplier.lotEditor.draftSaved"));
      if (initial) setLot(current);
      else navigate(`/supplier/lots/${id}/edit`, { replace: true });
    } catch (error) {
      const { message, fields } = toProblem(error);
      if (fields.overPlanReason && !overPlanReason) setOverPlan({ message: fields.overPlanReason, mode });
      else if (Object.keys(fields).length > 0) fail(fields);
      else toast.error(message);
    } finally {
      setBusy(null);
    }
  };

  const removeSaved = async (item: Evidence) => {
    try {
      setLot(await lotApi.removeEvidence(lot!.id, item.id));
    } catch (error) {
      toast.error(toProblem(error).message);
    }
  };

  const shown = ["productionPlanId", "quickPlan.productionAreaId", "quickPlan.varietyId", "quickPlan.cultivationAreaHa", "basics.totalQuantity", "basics.availableFrom", "basics.availableUntil", "basics.description", "terms.minimumOrderQuantity", "terms.askingPrice", "terms.deliveryProvince", "terms.deliveryWard", "terms.deliveryAddress", "terms.deliveryMethod", "quality.packagingType", "quality.gradeCode", "evidence", "accuracy", "reason"];
  const rest = Object.entries(errors).filter(([key]) => !shown.includes(key) && !key.startsWith("quality.attributes.") && !key.startsWith("quality.standards["));
  const committed = published && lot!.reservedQuantity + lot!.inTransactionQuantity > 0;

  return (
    <form
      id="lot-form"
      noValidate
      className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void save(published ? "revise" : "publish");
      }}
    >
      {committed && (
        <div className="lg:col-span-2">
          <Notice tone="warning" title={t("supplier.lotEditor.partLotHeldSoldQualityPackaging")} />
        </div>
      )}

      <div className="lg:col-start-1">
        <FormSection title={t("supplier.lotEditor.source")}>
          {lot ? (
            <p className="sm:col-span-2">
              <span className="font-medium">{`${lot.origin.planCode} \u00b7 ${produceName(lot)} \u00b7 ${lot.origin.areaName}`}</span>
              <span className="block text-sm text-muted-foreground">{t("supplier.lotEditor.sourceFixed")}</span>
            </p>
          ) : (
            <>
              <RadioGroup value={source} onValueChange={(next) => { setSource(next as Source); setErrors({}); }} className="flex flex-wrap gap-6 sm:col-span-2" aria-label={t("supplier.lotEditor.source")}>
                <Choice id="source-plan" value="plan" label={t("supplier.lotEditor.fromPlan")} />
                <Choice id="source-quick" value="quick" label={t("supplier.lotEditor.quickPlan")} />
              </RadioGroup>
              {source === "plan" ? (
                <FormField
                  label={t("common.productionPlan")}
                  className="sm:col-span-2"
                  error={errors.productionPlanId}
                  hint={plan && (plan.area.status === "VERIFIED" ? t("supplier.lotEditor.inheritsChecked", { code: plan.area.areaCode }) : t("supplier.lotEditor.inheritsDeclared", { code: plan.area.areaCode }))}
                >
                  {(control) => (
                    <Combobox
                      {...control}
                      options={usable.map((item) => ({
                        value: item.id,
                        label: `${item.planCode} \u00b7 ${produceName(item)} \u00b7 ${item.area.areaName}`,
                        hint: t("supplier.lotEditor.leftExpected", { quantity: formatNumber(Math.max(0, inKg(item.expectedQuantity - item.declaredQuantity, item.quantityUnit))) }),
                      }))}
                      value={planId}
                      onChange={(value) => { setPlanId(value); clear("productionPlanId"); }}
                    />
                  )}
                </FormField>
              ) : openAreas.length === 0 ? (
                <div className="sm:col-span-2">
                  <Notice tone="warning" title={t("supplier.planForm.noArea")} action={<Button asChild variant="outline" size="sm"><Link to="/supplier/areas">{t("common.productionAreas")}</Link></Button>} />
                </div>
              ) : (
                <>
                  <FormField label={t("common.productionArea")} className="sm:col-span-2" error={errors["quickPlan.productionAreaId"]} hint={left === undefined ? undefined : t("supplier.planForm.freeArea", { area: formatNumber(left) })}>
                    {(control) => <Combobox {...control} options={openAreas.map((area) => ({ value: area.id, label: `${area.areaName} (${area.areaCode})` }))} value={areaId} onChange={(value) => { setAreaId(value); setHectares(null); clear("quickPlan.productionAreaId", "quickPlan.cultivationAreaHa"); }} />}
                  </FormField>
                  <FormField label={t("supplier.planForm.cropAndVariety")} error={errors["quickPlan.varietyId"]}>
                    {(control) => <Combobox {...control} options={varietyOptions(catalog)} value={varietyId} onChange={(value) => { setVarietyId(value); setGrade(""); setAttributes({}); clear("quickPlan.varietyId"); }} />}
                  </FormField>
                  <FormField label={t("supplier.planForm.hectares")} error={errors["quickPlan.cultivationAreaHa"]}>
                    {(control) => <Measure {...control} unit="ha" value={size} onChange={(value) => { setHectares(value); clear("quickPlan.cultivationAreaHa"); }} />}
                  </FormField>
                  <p className="text-sm text-muted-foreground sm:col-span-2">{t("supplier.lotEditor.quickPlanNote")}</p>
                </>
              )}
            </>
          )}
        </FormSection>
      </div>

      <Card className="lg:col-start-2 lg:row-span-3 lg:row-start-auto">
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            {t("supplier.lotEditor.photos")}
          </CardTitle>
          <CardDescription>{t("supplier.lotEditor.firstPhotoNote")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {can("EVIDENCE_ADD") && (
            <FileUpload
              label={t("supplier.lotEditor.addPhoto")}
              file={null}
              hint={t("supplier.lotEditor.photoRules")}
              error={errors.evidence}
              onChange={(file) => {
                if (!file) return;
                if (!file.type.startsWith("image/")) return void toast.error(t("supplier.lotEditor.onlyPhotos"));
                setPhotos((current) => [...current, file]);
                clear("evidence");
              }}
            />
          )}
          {saved.length + photos.length > 0 && (
            <ul className="grid grid-cols-2 gap-3">
              {saved.map((item, index) => (
                <li key={item.id} className="flex flex-col gap-1 text-sm">
                  <LotPhoto lotId={lot!.id} evidenceId={item.id} product={lot!.productName} className="aspect-4/3 w-full" />
                  <PhotoNote index={index} name={item.fileName} onRemove={item.removable && can("EVIDENCE_REMOVE") ? () => void removeSaved(item) : undefined} />
                </li>
              ))}
              {photos.map((file, index) => (
                <li key={`${file.name}-${file.size}-${index}`} className="flex flex-col gap-1 text-sm">
                  <Preview file={file} />
                  <PhotoNote index={saved.length + index} name={file.name} onRemove={() => setPhotos((current) => current.filter((item) => item !== file))} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="lg:col-start-1">
        <FormSection title={t("supplier.lotEditor.quantityAndTime")}>
          <FormField label={t("supplier.lotEditor.totalQuantity")} error={errors["basics.totalQuantity"]}>
            {(control) => <NumberInput {...control} unit={t("common.kg")} value={total} onChange={(value) => { if (can("TOTAL_QUANTITY")) setTotal(value); clear("basics.totalQuantity"); }} />}
          </FormField>
          <FormField label={t("common.minimumOrder")} optional error={errors["terms.minimumOrderQuantity"]}>
            {(control) => <NumberInput {...control} unit={t("common.kg")} value={minimum} onChange={(value) => { if (can("DELIVERY_TERMS")) setMinimum(value); clear("terms.minimumOrderQuantity"); }} />}
          </FormField>
          <FormField label={t("supplier.lotEditor.deliveryDays")} error={errors["basics.availableFrom"] ?? errors["basics.availableUntil"]} hint={published && !can("AVAILABLE_UNTIL") ? t("supplier.lotEditor.canOnlyMoveLater") : undefined}>
            {(control) => <DateRangePicker {...control} value={range} disabled={published && !can("AVAILABLE_UNTIL") && !can("EXTEND_ONLY") ? true : { before: new Date() }} onChange={(value) => { setRange(value); clear("basics.availableFrom", "basics.availableUntil"); }} />}
          </FormField>
          <FormField label={t("common.packaging")} error={errors["quality.packagingType"]}>
            {(control) => (
              <Select value={packaging} disabled={!can("QUALITY")} onValueChange={(value) => { setPackaging(value as PackagingType); clear("quality.packagingType"); }}>
                <SelectTrigger {...control} className="w-full">
                  <SelectValue placeholder={t("common.choose")} />
                </SelectTrigger>
                <SelectContent>
                  {options(PACKAGING_LABEL).map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
        </FormSection>
      </div>

      <div className="lg:col-start-1">
        <FormSection title={t("supplier.lotEditor.qualityAndPrice")}>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <span className="font-medium">{t("supplier.lots.grade")}</span>
            <RadioGroup value={grade || "NONE"} disabled={!can("QUALITY")} onValueChange={(value) => { setGrade(value === "NONE" ? "" : value); clear("quality.gradeCode"); }} className="flex flex-wrap gap-6" aria-label={t("supplier.lots.grade")}>
              {grades.map((item) => (
                <Choice key={item.code} id={`grade-${item.code}`} value={item.code} label={dataLabel(item.name)} />
              ))}
              <Choice id="grade-none" value="NONE" label={t("supplier.lotEditor.ungraded")} />
            </RadioGroup>
            {errors["quality.gradeCode"] && <p className="text-sm text-destructive">{errors["quality.gradeCode"]}</p>}
          </div>
          <FormField label={t("common.askingPrice")} optional error={errors["terms.askingPrice"]} hint={t("supplier.lotEditor.priceHint")}>
            {(control) => <NumberInput {...control} unit={t("common.dongPerKg")} value={price} onChange={(value) => { if (can("PRICE")) setPrice(value); clear("terms.askingPrice"); }} />}
          </FormField>
          <FormField label={t("supplier.lotEditor.qualityDescription")} error={errors["basics.description"]}>
            {(control) => <Textarea {...control} rows={3} maxLength={4000} value={description} disabled={!can("DESCRIPTION")} onChange={(event) => { setDescription(event.target.value); clear("basics.description"); }} />}
          </FormField>
          <Accordion type="single" collapsible value={more} onValueChange={setMore} className="rounded-lg border bg-muted/40 px-3 sm:col-span-2">
            <AccordionItem value="more">
              <AccordionTrigger>{t("supplier.lotEditor.more")}</AccordionTrigger>
              <AccordionContent className="grid gap-4 sm:grid-cols-2">
                {catalog.qualityAttributes
                  .filter((item) => item.crop === crop)
                  .map((item) => (
                    <FormField key={item.name} label={`${dataLabel(item.name)}${item.unit ? ` (${item.unit})` : ""}`} optional error={errors[`quality.attributes.${item.name}`]}>
                      {(control) =>
                        item.valueType === "BOOLEAN" ? (
                          <Select value={attributes[item.name] ?? ""} disabled={!can("QUALITY")} onValueChange={(value) => setAttributes((current) => ({ ...current, [item.name]: value }))}>
                            <SelectTrigger {...control} className="w-full">
                              <SelectValue placeholder={t("common.choose")} />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="true">{t("supplier.common.yes")}</SelectItem>
                              <SelectItem value="false">{t("supplier.common.no")}</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input {...control} value={attributes[item.name] ?? ""} disabled={!can("QUALITY")} inputMode={item.valueType === "TEXT" ? undefined : "decimal"} placeholder={item.valueType === "RANGE" ? t("supplier.lotEditor.lowHigh") : undefined} onChange={(event) => setAttributes((current) => ({ ...current, [item.name]: event.target.value }))} />
                        )
                      }
                    </FormField>
                  ))}
                <Standards rows={standards} onChange={setStandards} catalog={catalog} crop={crop} lot={lot} disabled={!can("QUALITY")} errors={errors} />
                <h3 className="font-semibold sm:col-span-2">{t("common.handoverPlace")}</h3>
                {can("DELIVERY_TERMS") ? (
                  <AddressFields
                    optionalDetail
                    value={{ province: pickDelivery("deliveryProvince", baseTerms), ward: pickDelivery("deliveryWard", baseTerms), detail: pickDelivery("deliveryAddress", baseTerms) }}
                    errors={{ province: errors["terms.deliveryProvince"], ward: errors["terms.deliveryWard"], detail: errors["terms.deliveryAddress"] }}
                    onChange={(change) =>
                      moveTo({
                        ...(change.province !== undefined && { deliveryProvince: change.province }),
                        ...(change.ward !== undefined && { deliveryWard: change.ward }),
                        ...(change.detail !== undefined && { deliveryAddress: change.detail }),
                        deliveryLocationSource: "MANUAL",
                        deliveryPlaceRef: "",
                        deliveryLatitude: null,
                        deliveryLongitude: null,
                      })
                    }
                    onPick={(place, change) => moveTo({ deliveryProvince: change.province, deliveryWard: change.ward, deliveryAddress: change.detail, deliveryLocationSource: "SUGGESTION", deliveryPlaceRef: place.placeRef, deliveryLatitude: place.latitude, deliveryLongitude: place.longitude })}
                  />
                ) : (
                  <p className="sm:col-span-2">{[baseTerms?.deliveryAddress, baseTerms?.deliveryWard, baseTerms?.deliveryProvince].filter(Boolean).join(", ")}</p>
                )}
                {!lot && <p className="text-sm text-muted-foreground sm:col-span-2">{t("supplier.lotEditor.placeFromArea")}</p>}
                <FormField label={t("common.delivery")} className="sm:col-span-2" error={errors["terms.deliveryMethod"]}>
                  {(control) => (
                    <Select value={pickDelivery("deliveryMethod", baseTerms) || "BUYER_PICKUP"} disabled={!can("DELIVERY_TERMS")} onValueChange={(value) => moveTo({ deliveryMethod: value as DeliveryMethod })}>
                      <SelectTrigger {...control} className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {options(DELIVERY_LABEL).map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </FormField>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          {published && (
            <FormField label={t("supplier.lotEditor.whyThisChange")} className="sm:col-span-2" error={errors.reason} hint={t("supplier.lotEditor.keptNewVersionBuyersDoNot")}>
              {(control) => <Textarea {...control} rows={2} maxLength={1000} value={reason} onChange={(event) => { setReason(event.target.value); clear("reason"); }} />}
            </FormField>
          )}
        </FormSection>
      </div>

      {rest.length > 0 && (
        <div className="lg:col-span-2">
          <Notice tone="danger" title={rest.map(([, message]) => message).join(" \u00b7 ")} />
        </div>
      )}

      <Card className="lg:col-span-2">
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-start gap-2.5">
              <Checkbox id="accuracy" checked={accuracy} aria-invalid={!!errors.accuracy} onCheckedChange={(checked) => { setAccuracy(checked === true); clear("accuracy"); }} />
              <Label htmlFor="accuracy">{t("supplier.lotEditor.accuracy")}</Label>
            </div>
            {errors.accuracy && <p className="mt-1 text-sm text-destructive">{errors.accuracy}</p>}
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            {published ? (
              <>
                <Button asChild variant="outline">
                  <Link to={`/supplier/lots/${lot!.lotCode}`}>{t("common.cancel")}</Link>
                </Button>
                <Button type="submit" disabled={busy !== null}>
                  {busy ? t("common.saving") : t("common.saveChanges")}
                </Button>
              </>
            ) : (
              <>
                <Button type="button" variant="outline" disabled={busy !== null} onClick={() => void save("draft")}>
                  {busy === "draft" ? t("common.saving") : t("common.saveDraft")}
                </Button>
                <Button type="submit" disabled={busy !== null}>
                  {busy === "publish" ? t("supplier.lotEditor.publishing") : t("common.publishLot")}
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <ReasonDialog
        open={!!overPlan}
        onOpenChange={(open) => !open && setOverPlan(undefined)}
        title={t("supplier.lotEditor.overPlanTitle")}
        description={overPlan?.message ?? ""}
        confirmLabel={published ? t("common.saveChanges") : t("common.publishLot")}
        reader={t("supplier.lotEditor.coordinator")}
        onConfirm={(text) => void save(overPlan!.mode, text)}
      />
    </form>
  );
}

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
  currency: lot.terms?.currency ?? "",
  priceUnit: lot.terms?.priceUnit ?? "",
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

const varietyOptions = (catalog: Catalog) =>
  catalog.varieties.map((item) => ({ value: String(item.id), label: `${dataLabel(item.crop)} \u2013 ${dataLabel(item.name)}` })).sort((a, b) => a.label.localeCompare(b.label, "vi"));

function Choice({ id, value, label }: { id: string; value: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <RadioGroupItem id={id} value={value} />
      <Label htmlFor={id}>{label}</Label>
    </div>
  );
}

function Measure({ unit, value, onChange, ...control }: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined; unit: string; value: string; onChange: (value: string) => void }) {
  return (
    <InputGroup>
      <InputGroupInput {...control} inputMode="decimal" className="tabular" value={value} onChange={(event) => onChange(event.target.value)} />
      <InputGroupAddon align="inline-end">
        <InputGroupText>{unit}</InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  );
}

function Preview({ file }: { file: File }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const next = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address lives only as long as this effect
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url ? <img src={url} alt="" className="aspect-4/3 w-full rounded-md object-cover" /> : <span className="aspect-4/3 w-full rounded-md bg-muted" />;
}

function PhotoNote({ index, name, onRemove }: { index: number; name: string; onRemove?: () => void }) {
  return (
    <span className="flex flex-wrap items-center justify-between gap-x-2">
      <span title={name}>
        {index === 0 ? t("supplier.lotEditor.coverPhoto", { index: 1 }) : t("supplier.lotEditor.photoNumber", { index: index + 1 })}
      </span>
      {onRemove && (
        <Button type="button" variant="link" size="sm" className="h-auto p-0" aria-label={`${t("supplier.lotEditor.removePhoto")}: ${name}`} onClick={onRemove}>
          {t("supplier.lotEditor.removePhoto")}
        </Button>
      )}
    </span>
  );
}

/** The standards the lot claims, each with its certificate. */
function Standards({ rows, onChange, catalog, crop, lot, disabled, errors }: { rows: Standard[]; onChange: (rows: Standard[]) => void; catalog: Catalog; crop?: string; lot: Lot | null; disabled: boolean; errors: FieldMessages }) {
  const offered = catalog.standards.filter((standard) => standard.scope !== "PRODUCTION_AREA" || (!!crop && standard.crops.includes(crop)));
  const set = (index: number, change: Partial<Standard>) => onChange(rows.map((row, at) => (at === index ? { ...row, ...change } : row)));
  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      <h3 className="font-semibold">{t("supplier.common.standards")}</h3>
      {rows.map((row, index) => {
        const certificate = lot?.evidence.find((item) => item.id === row.certificateEvidenceId);
        const value = row.standardCode ?? (row.otherName !== null ? "__other" : "");
        return (
          <div key={index} className="grid gap-3 rounded-lg border bg-card p-3 sm:grid-cols-2">
            <FormField label={t("common.standard")} error={errors[`quality.standards[${index}]`]}>
              {(control) => (
                <Select value={value} disabled={disabled} onValueChange={(next) => set(index, { standardCode: next === "__other" ? null : next, otherName: next === "__other" ? (row.otherName ?? "") : null })}>
                  <SelectTrigger {...control} className="w-full">
                    <SelectValue placeholder={t("common.choose")} />
                  </SelectTrigger>
                  <SelectContent>
                    {offered.map((item) => (
                      <SelectItem key={item.code} value={item.code}>
                        {dataLabel(item.name)}
                      </SelectItem>
                    ))}
                    <SelectItem value="__other">{t("supplier.lotEditor.anotherStandard")}</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </FormField>
            {value === "__other" && (
              <FormField label={t("supplier.lotEditor.standardName")}>
                {(control) => <Input {...control} value={row.otherName ?? ""} maxLength={150} disabled={disabled} onChange={(event) => set(index, { otherName: event.target.value })} />}
              </FormField>
            )}
            {!disabled && (
              <div className="sm:col-span-2">
                <FileUpload
                  label={t("common.certificate")}
                  file={row.file ?? null}
                  saved={certificate && { name: certificate.fileName, onOpen: () => void lotApi.openEvidence(lot!.id, certificate.id) }}
                  onChange={(file) => set(index, { file })}
                />
              </div>
            )}
            {!disabled && (
              <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => onChange(rows.filter((_, at) => at !== index))}>
                <Trash2 /> {t("supplier.lotEditor.removeStandard")}
              </Button>
            )}
          </div>
        );
      })}
      {!disabled && (
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => onChange([...rows, { standardCode: null, otherName: null, certificateEvidenceId: null }])}>
          <Plus /> {t("supplier.lotEditor.addAStandard")}
        </Button>
      )}
    </div>
  );
}

/** Lots of the trading demo have codes, not ids: they open on their demo page. */
export function LotEditRoute() {
  const { id = "" } = useParams();
  return LOT_ID.test(id) ? <LotEditorPage /> : <Navigate to={`/supplier/lots/${encodeURIComponent(id)}`} replace />;
}

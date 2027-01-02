// BUY-05: write or edit a demand. One product per demand, no scoring criteria: every verified supplier sees it and
// the buyer compares the answers. A draft needs no verification; publishing does.
import { useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { DateRange } from "react-day-picker";
import { toast } from "sonner";
import { DateRangePicker } from "@/components/farmora/date-picker";
import { EmptyState, ListSkeleton, LoadError } from "@/components/farmora/display";
import { Combobox, FormField, FormSection, NumberInput } from "@/components/farmora/form";
import { PageHeader } from "@/components/farmora/page-header";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { dayOf, isoDay } from "@/lib/format";
import { buyerProcurementApi, errorsOf, type DemandInput, type DemandView } from "@/lib/procurement/api";
import { useSite } from "@/lib/site";
import { useCatalog } from "@/lib/supply/api";
import { useResource } from "@/lib/verification/api";
import { dataLabel, localizedName, serverText, t } from "@/i18n";
import { formatAddress } from "./data/mockBuyer";
import { demandDescription, demandName, demandWeight, deliveryPeriod, gradeName, produceName, warehouseName } from "./model/demandText";
import { addedAddressId, addWarehousePath, dropDraft, keepDraft, keptDraft } from "./model/formDraft";
import { syncProcurement, useBuyerData } from "./model/store";
import { addDays, todayIso } from "./model/time";
import { PublishDialog, VerifyFirstDialog } from "./sections/PublishDialog";
import { AddressPicker } from "./ui/AddressPicker";
import { useVerified } from "./ui/format";

const ANY = "any";
const NOTES_MAX = 1000;

type Form = { crop: string; variety: string; quantity: number | null; grade: string; notes: string; address: string; from: string; to: string };
type Errors = Partial<Record<"crop" | "quantity" | "notes" | "address" | "range" | "form", string>>;

export default function DemandFormPage() {
  const { code } = useParams();
  const saved = useResource(
    () => (code ? buyerProcurementApi.demand(code).catch((error) => (error instanceof ApiError && error.status === 404 ? null : Promise.reject(error))) : Promise.resolve(undefined)),
    [code],
  );

  if (saved.error) return <main className="ph-main pt-6"><LoadError onRetry={() => void saved.reload()} /></main>;
  if (saved.loading) return <main className="ph-main pt-6"><ListSkeleton /></main>;
  const demand = saved.data?.demand;
  if (code && demand?.status !== "DRAFT") {
    return (
      <main className="ph-main pt-6">
        <EmptyState
          title={demand ? t("buyer.demandForm.onlyDrafts") : t("buyer.demandDetail.notFound")}
          description={demand ? t("buyer.demandForm.onlyDraftsHint") : t("buyer.demandDetail.notFoundHint")}
          action={
            <Button variant="outline" asChild>
              <Link to={demand ? `/buyer/demands/${code}` : "/buyer/demands"}>{demand ? t("buyer.demandForm.openDemand") : t("buyer.demands.title")}</Link>
            </Button>
          }
        />
      </main>
    );
  }
  return <DemandForm key={code ?? "new"} demand={demand} />;
}

function DemandForm({ demand }: { demand?: DemandView }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname + location.search;
  const { addresses } = useBuyerData();
  const { products } = useSite();
  const catalog = useCatalog();
  const verified = useVerified();

  const [form, setForm] = useState<Form>(() => {
    const kept = keptDraft<Form>(path, location.state);
    const added = addresses.find((item) => item.id === addedAddressId(location.state));
    if (kept) return added ? { ...kept, address: formatAddress(added) } : kept;
    if (demand) {
      return { crop: demand.productName, variety: demand.varietyName ?? "", quantity: Number(demand.quantity), grade: demand.grade ?? "", notes: demand.qualityNotes ?? "", address: demand.deliveryLocation, from: demand.deliveryFrom, to: demand.deliveryTo };
    }
    return { crop: params.get("crop") ?? "", variety: params.get("variety") ?? "", quantity: null, grade: "", notes: "", address: addresses[0] ? formatAddress(addresses[0]) : "", from: addDays(todayIso(), 5), to: addDays(todayIso(), 7) };
  });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState<"draft" | "publish" | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [gate, setGate] = useState(false);
  // Set by the first save, so that a retry after a failed publish edits the same draft.
  const [code, setCode] = useState(demand?.code);

  const product = products.find((item) => item.name === form.crop);
  const varieties = catalog.varieties.filter((item) => item.crop === form.crop);
  const grades = catalog.grades.filter((item) => item.crop === form.crop).sort((a, b) => a.rank - b.rank);
  const produce = produceName(form.crop, product?.nameVi, form.variety);
  const range: DateRange | undefined = form.from ? { from: dayOf(form.from), to: form.to ? dayOf(form.to) : undefined } : undefined;

  const change = (patch: Partial<Form>) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors({});
  };

  const validate = () => {
    const found: Errors = {};
    if (!product) found.crop = t("buyer.demandForm.chooseProduct");
    if (!form.quantity) found.quantity = t("buyer.demandForm.enterQuantity");
    if (form.notes.length > NOTES_MAX) found.notes = t("buyer.demandForm.notesTooLong", { max: NOTES_MAX });
    if (!form.address) found.address = t("buyer.addressPicker.chooseWarehouse");
    if (!form.from || !form.to) found.range = t("buyer.demandForm.chooseDeliveryDays");
    else if (form.from <= todayIso()) found.range = t("buyer.demandForm.deliveryAfterToday");
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  const input = (): DemandInput => ({
    productId: product!.id!,
    varietyId: varieties.find((item) => item.name === form.variety)?.id ?? null,
    productDescription: [produce, form.grade && gradeName(catalog.grades, form.crop, form.grade)].filter(Boolean).join(", "),
    quantity: form.quantity!,
    grade: form.grade || null,
    qualityNotes: form.notes.trim() || null,
    deliveryFrom: form.from,
    deliveryTo: form.to,
    deliveryLocation: form.address,
  });

  /** Saves the draft and returns its code; shows the server's field messages when it cannot. */
  const save = async () => {
    try {
      const detail = await (code ? buyerProcurementApi.update(code, input()) : buyerProcurementApi.create(input()));
      setCode(detail.demand.code);
      dropDraft(path);
      void syncProcurement().catch(() => undefined);
      return detail.demand.code;
    } catch (error) {
      const fields = errorsOf(error);
      setErrors({
        crop: serverText(fields.productId ?? fields.varietyId ?? fields.productDescription),
        quantity: serverText(fields.quantity),
        notes: serverText(fields.grade ?? fields.qualityNotes),
        address: serverText(fields.deliveryLocation),
        range: serverText(fields.deliveryFrom ?? fields.deliveryTo),
        form: serverText(fields.form),
      });
      return null;
    }
  };

  const saveDraft = async () => {
    if (!validate()) return;
    setBusy("draft");
    const saved = await save();
    setBusy(null);
    if (saved) {
      toast.success(t("buyer.demandForm.draftSaved"));
      navigate(`/buyer/demands/${saved}`);
    }
  };

  const startPublishing = async () => {
    if (!validate()) return;
    if (verified) return setPublishing(true);
    setBusy("publish");
    const saved = await save();
    setBusy(null);
    if (saved) setGate(true);
  };

  const publish = async (submissionDeadline: string) => {
    const saved = await save();
    if (!saved) return t("buyer.demandForm.draftNotSaved");
    try {
      await buyerProcurementApi.publish(saved, {
        title: demandName(form.quantity!, produce),
        description: demandDescription(form.quantity!, produce, form.grade ? gradeName(catalog.grades, form.crop, form.grade) : null, form.notes),
        submissionDeadline,
      });
    } catch (error) {
      const fields = errorsOf(error);
      return serverText(fields.submissionDeadline ?? fields.form);
    }
    void syncProcurement().catch(() => undefined);
    toast.success(t("buyer.demandForm.published"));
    navigate(`/buyer/demands/${saved}`);
    return null;
  };

  const title = demand ? t("buyer.demandForm.editTitle") : t("buyer.demandForm.createTitle");
  return (
    <main className="ph-main">
      <div className="mx-auto max-w-3xl pb-8">
        <PageHeader
          title={title}
          crumbs={[{ label: t("buyer.demands.title"), to: "/buyer/demands" }, ...(demand ? [{ label: demand.code, to: `/buyer/demands/${demand.code}` }] : [])]}
        />
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void saveDraft();
          }}
        >
          <FormSection title={t("buyer.demandForm.goodsSection")}>
            <FormField label={t("buyer.demandForm.produce")} error={errors.crop}>
              {(control) => (
                <Combobox
                  {...control}
                  options={products.filter((item) => item.active).map((item) => ({ value: item.name, label: localizedName({ en: item.name, vi: item.nameVi }) }))}
                  value={form.crop}
                  onChange={(crop) => change({ crop, variety: "", grade: "" })}
                />
              )}
            </FormField>
            <FormField label={t("buyer.demandForm.variety")}>
              {(control) => (
                <Combobox
                  {...control}
                  options={[{ value: ANY, label: t("buyer.common.anyVariety") }, ...varieties.map((item) => ({ value: item.name, label: dataLabel(item.name) }))]}
                  value={form.variety || ANY}
                  onChange={(variety) => change({ variety: variety === ANY ? "" : variety })}
                />
              )}
            </FormField>
            <FormField label={t("buyer.demandForm.quantity")} error={errors.quantity}>
              {(control) => <NumberInput {...control} unit={t("common.kg")} value={form.quantity} onChange={(quantity) => change({ quantity })} />}
            </FormField>
            <FormField label={t("buyer.demandForm.grade")}>
              {(control) => (
                <Select value={form.grade || ANY} onValueChange={(grade) => change({ grade: grade === ANY ? "" : grade })}>
                  <SelectTrigger {...control} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value={ANY}>{t("buyer.demandForm.anyGrade")}</SelectItem>
                    {grades.map((item) => (
                      <SelectItem key={item.code} value={item.code}>{dataLabel(item.name)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            <FormField label={t("buyer.demandForm.extra")} optional hint={t("buyer.demandForm.extraHint")} error={errors.notes} className="sm:col-span-2">
              {(control) => <Textarea {...control} rows={3} maxLength={NOTES_MAX} value={form.notes} onChange={(event) => change({ notes: event.target.value })} />}
            </FormField>
          </FormSection>

          <FormSection title={t("common.delivery")}>
            <FormField label={t("buyer.demandForm.warehouse")} error={errors.address} className="sm:col-span-2">
              {() => (
                <AddressPicker
                  value={form.address}
                  invalid={!!errors.address}
                  onChange={(address) => change({ address: formatAddress(address) })}
                  onAdd={() => {
                    keepDraft(path, form);
                    navigate(addWarehousePath(path));
                  }}
                />
              )}
            </FormField>
            <FormField label={t("buyer.demandForm.deliveryDays")} error={errors.range} className="sm:col-span-2">
              {(control) => (
                <DateRangePicker
                  {...control}
                  value={range}
                  disabled={{ before: dayOf(addDays(todayIso(), 1)) }}
                  onChange={(next) => change({ from: next?.from ? isoDay(next.from) : "", to: next?.to ? isoDay(next.to) : next?.from ? isoDay(next.from) : "" })}
                />
              )}
            </FormField>
          </FormSection>

          {errors.form && <p role="alert" className="text-destructive">{errors.form}</p>}
          <div className="flex justify-end gap-2 max-sm:*:flex-1">
            <Button type="submit" variant="outline" disabled={busy !== null}>
              {t("common.saveDraft")}
            </Button>
            <Button type="button" disabled={busy !== null} onClick={() => void startPublishing()}>
              {t("buyer.demandForm.startPublishing")}
            </Button>
          </div>
        </form>
      </div>

      {publishing && (
        <PublishDialog
          open
          onOpenChange={setPublishing}
          goods={`${demandWeight(form.quantity!)} ${produce}`}
          deliverTo={`${warehouseName(addresses, form.address)}, ${deliveryPeriod(form.from, form.to)}`}
          deliveryFrom={form.from}
          onPublish={publish}
        />
      )}
      <VerifyFirstDialog open={gate} closeLabel={t("buyer.demandForm.openDemand")} onClose={() => navigate(`/buyer/demands/${code}`)} />
    </main>
  );
}

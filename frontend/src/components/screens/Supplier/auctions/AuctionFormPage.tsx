// SUP-08: a new auction or a draft of one. Publishing saves the draft first, then holds the quantity on the lot.
import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/farmora/dialogs";
import { DatePicker } from "@/components/farmora/date-picker";
import { EmptyState, ListSkeleton, LoadError } from "@/components/farmora/display";
import { Combobox, FormField, NumberInput } from "@/components/farmora/form";
import { PageHeader } from "@/components/farmora/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supplierAuctionApi, type AuctionView } from "@/lib/auction/api";
import { dayOf, formatDateTime, formatNumber, isoDay } from "@/lib/format";
import { lotApi } from "@/lib/supply/api";
import type { LotSummary } from "@/lib/supply/types";
import { toProblem, useResource, type Problem } from "@/lib/verification/api";
import { dataLabel, t } from "@/i18n";
import { demandWeight, produceName } from "../../Buyer/model/demandText";
import { freeKg } from "../demands/demandFacts";
import { inKg } from "../supply/lotFacts";

const VN_OFFSET = 7 * 3_600_000;
/** An instant as the date and time of a Vietnamese clock, and back. */
const vnParts = (at: number) => {
  const shifted = new Date(at + VN_OFFSET).toISOString();
  return { date: shifted.slice(0, 10), time: shifted.slice(11, 16) };
};
const vnInstant = (date: string, time: string) => (date && time ? new Date(`${date}T${time}:00+07:00`).toISOString() : null);

export function AuctionFormPage() {
  const { code } = useParams();
  const [params] = useSearchParams();
  const page = useResource(async () => {
    const [lots, bundle] = await Promise.all([lotApi.list(), code ? supplierAuctionApi.get(code) : null]);
    return { lots, auction: bundle?.auctions[0] };
  }, [code]);

  if (!page.data) {
    return <main className="ph-main pt-6">{page.error ? <LoadError onRetry={() => void page.reload()} /> : <ListSkeleton />}</main>;
  }
  const { lots, auction } = page.data;
  // Only a draft can still be changed.
  if (auction && auction.status !== "DRAFT") return <Navigate to={`/supplier/auctions/${auction.code}`} replace />;
  return <Form key={auction?.code ?? "new"} lots={lots} auction={auction} wanted={params.get("lot")} />;
}

function Form({ lots, auction, wanted }: { lots: LotSummary[]; auction?: AuctionView; /** From "sell this lot". */ wanted: string | null }) {
  const navigate = useNavigate();
  const selling = lots.filter((lot) => (lot.offering && freeKg(lot) > 0) || lot.id === auction?.lotId);
  const [form, setForm] = useState(() => {
    const opens = auction ? Date.parse(auction.startAt) : Math.ceil((Date.now() + 5 * 60_000) / 300_000) * 300_000;
    const closes = auction ? Date.parse(auction.endAt) : opens + 24 * 3_600_000;
    return {
      lotId: auction?.lotId ?? selling.find((lot) => lot.id === wanted)?.id ?? "",
      quantity: auction ? Number(auction.quantity) : (null as number | null),
      minimum: auction ? Number(auction.minimumBidQuantity) : (null as number | null),
      price: auction ? Number(auction.startingPrice) : (null as number | null),
      open: vnParts(opens),
      close: vnParts(closes),
      place: auction?.deliveryLocation ?? "",
      conditions: auction?.additionalConditions ?? "",
    };
  });
  // A draft once saved is updated, not created again.
  const [saved, setSaved] = useState(auction?.code);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (changes: Partial<typeof form>) => setForm((current) => ({ ...current, ...changes }));
  const lot = selling.find((item) => item.id === form.lotId);
  const error = problem?.fields;
  // What the lot filled in, so that a value typed by hand is never replaced.
  const filled = useRef({ place: "", minimum: null as number | null });

  /** Fills the handover place and the smallest bid from the lot chosen. */
  const prefill = async (lotId: string) => {
    const detail = await lotApi.get(lotId).catch(() => null);
    if (!detail) return;
    const place = [detail.terms?.deliveryWard, detail.terms?.deliveryProvince && dataLabel(detail.terms.deliveryProvince)].filter(Boolean).join(", ");
    const minimum = detail.minimumOrderQuantity === null ? null : inKg(detail.minimumOrderQuantity, detail.quantityUnit);
    setForm((current) => {
      if (current.lotId !== lotId) return current;
      const before = filled.current;
      filled.current = { place, minimum };
      return {
        ...current,
        place: current.place === "" || current.place === before.place ? place : current.place,
        minimum: current.minimum === null || current.minimum === before.minimum ? minimum : current.minimum,
      };
    });
  };
  const first = useRef(auction ? "" : form.lotId);
  useEffect(() => {
    if (first.current) void prefill(first.current);
    // Once, for the lot the address named.
  }, []);

  const save = async () => {
    const produce = lot ? produceName(lot.productName, lot.productNameVi, lot.varietyName) : "";
    const input = {
      lotId: form.lotId || null,
      name: produce && form.quantity ? `${produce}, ${demandWeight(form.quantity)}` : produce || (auction?.name ?? ""),
      quantity: form.quantity,
      // Left empty: one buyer takes all, but never less than the lot sells at a time.
      minimumBidQuantity: form.minimum === null || (form.quantity !== null && form.minimum === filled.current.minimum && form.minimum > form.quantity) ? form.quantity : form.minimum,
      startingPrice: form.price,
      startAt: vnInstant(form.open.date, form.open.time),
      endAt: vnInstant(form.close.date, form.close.time),
      deliveryLocation: form.place,
      additionalConditions: form.conditions.trim() || null,
    };
    const bundle = saved ? await supplierAuctionApi.update(saved, input) : await supplierAuctionApi.create(input);
    const code = bundle.auctions[0].code;
    setSaved(code);
    return code;
  };

  const run = async (publish: boolean) => {
    setBusy(true);
    setProblem(null);
    try {
      const code = await save();
      if (publish) await supplierAuctionApi.publish(code);
      toast.success(publish ? t("supplier.auctions.published") : t("supplier.auctions.draftSaved"));
      navigate(`/supplier/auctions/${code}`);
    } catch (failed) {
      setProblem(toProblem(failed));
      setBusy(false);
    }
  };

  const title = auction ? t("supplier.auctions.editTitle") : t("supplier.auctions.create");
  const held = form.quantity ? demandWeight(form.quantity) : "—";
  const opens = vnInstant(form.open.date, form.open.time);
  const closes = vnInstant(form.close.date, form.close.time);

  const moment = (label: string, value: { date: string; time: string }, change: (next: { date: string; time: string }) => void, message?: string) => (
    <FormField label={label} error={message}>
      {(control) => (
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <DatePicker {...control} value={value.date ? dayOf(value.date) : undefined} onChange={(date) => change({ ...value, date: date ? isoDay(date) : "" })} />
          </div>
          <Input type="time" className="w-28" aria-label={t("supplier.auctions.timeOf", { label })} value={value.time} onChange={(event) => change({ ...value, time: event.target.value })} />
        </div>
      )}
    </FormField>
  );

  if (selling.length === 0) {
    return (
      <main className="ph-main pb-8">
        <PageHeader crumbs={[{ label: t("supplier.auctions.yourAuctions"), to: "/supplier/auctions" }]} title={title} />
        <EmptyState
          title={t("supplier.auctions.noSellingLot")}
          description={t("supplier.auctions.noSellingLotHint")}
          action={
            <Button variant="outline" onClick={() => navigate("/supplier/lots")}>
              {t("supplier.auctions.seeLots")}
            </Button>
          }
        />
      </main>
    );
  }

  return (
    <main className="ph-main pb-8">
      <PageHeader crumbs={[{ label: t("supplier.auctions.yourAuctions"), to: "/supplier/auctions" }]} title={title} />
      <Card className="mx-auto max-w-2xl">
        <CardContent>
          <form
            className="grid gap-4 sm:grid-cols-2"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void run(false);
            }}
          >
            <FormField label={t("common.supplyLot")} className="sm:col-span-2" error={error?.lotId}>
              {(control) => (
                <Combobox
                  {...control}
                  value={form.lotId}
                  onChange={(lotId) => {
                    set({ lotId });
                    void prefill(lotId);
                  }}
                  options={selling.map((item) => ({ value: item.id, label: t("supplier.demands.lotFree", { code: item.lotCode, free: demandWeight(freeKg(item)) }), hint: [produceName(item.productName, item.productNameVi, item.varietyName), item.gradeName && dataLabel(item.gradeName)].filter(Boolean).join(" · ") }))}
                />
              )}
            </FormField>
            <FormField label={t("supplier.auctions.auctionQuantity")} error={error?.quantity} hint={lot ? t("supplier.auctions.lotFree", { lot: demandWeight(freeKg(lot)) }) : undefined}>
              {(control) => <NumberInput {...control} unit="kg" value={form.quantity} onChange={(quantity) => set({ quantity })} />}
            </FormField>
            <FormField label={t("supplier.auctions.smallestBid")} error={error?.minimumBidQuantity} hint={t("supplier.auctions.smallestBidHint")}>
              {(control) => <NumberInput {...control} unit="kg" value={form.minimum} onChange={(minimum) => set({ minimum })} />}
            </FormField>
            <FormField label={t("common.startingPrice")} className="sm:col-span-2" error={error?.startingPrice}>
              {(control) => <NumberInput {...control} unit={t("supplier.demands.perKg")} value={form.price} onChange={(price) => set({ price })} />}
            </FormField>
            {moment(t("supplier.auctions.opensLabel"), form.open, (open) => set({ open }), error?.startAt)}
            {moment(t("supplier.auctions.closesLabel"), form.close, (close) => set({ close }), error?.endAt)}
            <FormField label={t("supplier.auctions.handoverPlace")} className="sm:col-span-2" error={error?.deliveryLocation}>
              {(control) => <Input {...control} value={form.place} onChange={(event) => set({ place: event.target.value })} />}
            </FormField>
            <FormField label={t("supplier.auctions.extraConditions")} optional className="sm:col-span-2">
              {(control) => <Textarea {...control} rows={2} value={form.conditions} onChange={(event) => set({ conditions: event.target.value })} />}
            </FormField>
            {problem && (
              <p role="alert" className="text-sm text-destructive sm:col-span-2">
                {problem.fields.form ?? problem.message}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 sm:col-span-2">
              <p className="text-sm text-muted-foreground">{t("supplier.auctions.holdNote", { quantity: held })}</p>
              <div className="flex gap-2">
                <Button type="submit" variant="outline" disabled={busy}>
                  {t("common.saveDraft")}
                </Button>
                <ConfirmDialog
                  trigger={
                    <Button type="button" disabled={busy}>
                      {t("supplier.auctions.publish")}
                    </Button>
                  }
                  title={t("supplier.auctions.publishTitle")}
                  description={t("supplier.auctions.publishHint")}
                  confirmLabel={t("supplier.auctions.publish")}
                  facts={[
                    [t("supplier.auctions.heldQuantity"), held],
                    [t("common.startingPrice"), form.price ? `${formatNumber(form.price)} ${t("supplier.demands.perKg")}` : "—"],
                    [t("supplier.auctions.opensLabel"), opens ? formatDateTime(opens) : "—"],
                    [t("supplier.auctions.closesLabel"), closes ? formatDateTime(closes) : "—"],
                  ]}
                  onConfirm={() => void run(true)}
                />
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

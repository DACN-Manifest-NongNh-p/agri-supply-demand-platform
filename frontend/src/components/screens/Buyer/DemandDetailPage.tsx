// BUY-05: one demand from draft to award. The buyer closes it, compares the proposals on the terms in force, may
// negotiate, then awards one or several suppliers; all their lots are reserved together or none.
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { DatePicker } from "@/components/farmora/date-picker";
import { ConfirmDialog, ReasonDialog } from "@/components/farmora/dialogs";
import { DetailList, EmptyState, ListSkeleton, LoadError, Notice, SectionCard } from "@/components/farmora/display";
import { FormField } from "@/components/farmora/form";
import { PageHeader } from "@/components/farmora/page-header";
import { Countdown } from "@/components/farmora/progress-steps";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { dayOf, formatDateTime, isoDay } from "@/lib/format";
import { buyerProcurementApi, errorsOf, type DemandDetail, type DemandView } from "@/lib/procurement/api";
import { awardTotals } from "@/lib/procurement/totals";
import { useCatalog } from "@/lib/supply/api";
import { useUnits } from "@/lib/units";
import { useResource } from "@/lib/verification/api";
import { serverText, t } from "@/i18n";
import { blockedReason, defaultDeadline, demandDescription, demandName, demandWeight, deliveryPeriod, gradeName, produceName, warehouseName } from "./model/demandText";
import { syncProcurement, useBuyerData } from "./model/store";
import { formatTime, todayIso, vnDate, vnInstant } from "./model/time";
import { AwardResults } from "./sections/AwardResults";
import { ProposalSheet } from "./sections/ProposalSheet";
import { ProposalTable } from "./sections/ProposalTable";
import { PublishDialog, VerifyFirstDialog } from "./sections/PublishDialog";
import { useVerified } from "./ui/format";

export default function DemandDetailPage() {
  const { code = "" } = useParams();
  const detail = useResource(() => buyerProcurementApi.demand(code).catch((error) => (error instanceof ApiError && error.status === 404 ? null : Promise.reject(error))), [code]);

  if (detail.error) return <main className="ph-main pt-6"><LoadError onRetry={() => void detail.reload()} /></main>;
  if (detail.data === undefined || (detail.data && detail.data.demand.code !== code)) return <main className="ph-main pt-6"><ListSkeleton /></main>;
  if (detail.data === null) {
    return (
      <main className="ph-main pt-6">
        <EmptyState
          title={t("buyer.demandDetail.notFound")}
          description={t("buyer.demandDetail.notFoundHint")}
          action={
            <Button variant="outline" asChild>
              <Link to="/buyer/demands">{t("buyer.demands.title")}</Link>
            </Button>
          }
        />
      </main>
    );
  }
  return <Detail key={code} data={detail.data} reload={detail.reload} />;
}

function Detail({ data: { demand, proposals, allocations }, reload }: { data: DemandDetail; reload: () => Promise<unknown> }) {
  const { addresses } = useBuyerData();
  const catalog = useCatalog();
  const units = useUnits();
  const verified = useVerified();
  const [picked, setPicked] = useState<string[]>([]);
  const [opened, setOpened] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [busy, setBusy] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [gate, setGate] = useState(false);

  const { code, status } = demand;
  const produce = produceName(demand.productName, demand.productNameVi, demand.varietyName);
  const grade = gradeName(catalog.grades, demand.productName, demand.grade);
  const title = demandName(Number(demand.quantity), produce);
  const deliverTo = `${warehouseName(addresses, demand.deliveryLocation)}, ${deliveryPeriod(demand.deliveryFrom, demand.deliveryTo)}`;

  /** Runs a call, reports it and reloads the demand; returns the error when it failed. */
  const run = async (call: () => Promise<DemandDetail>, done: string): Promise<unknown> => {
    setBusy(true);
    try {
      await call();
      toast.success(done);
      await reload();
      void syncProcurement().catch(() => undefined);
      return undefined;
    } catch (error) {
      // A conflict means the demand moved on elsewhere: show it as it is now.
      if (error instanceof ApiError && error.status === 409) {
        toast.error(serverText(error.message));
        await reload();
      }
      return error;
    } finally {
      setBusy(false);
    }
  };
  /** The same for a button with no form to show errors in. */
  const act = async (call: () => Promise<DemandDetail>, done: string) => {
    const failed = await run(call, done);
    if (failed && !(failed instanceof ApiError && failed.status === 409)) toast.error(serverText(errorsOf(failed).form));
  };

  const choosing = status === "UNDER_EVALUATION";
  const declined = allocations.some((item) => item.status === "DECLINED");
  const spare = proposals.filter((item) => item.status === "NOT_SELECTED");
  const canReplace = status === "AWARDED" && declined && spare.length > 0;
  const selecting = choosing || (canReplace && replacing);
  const shown = replacing && canReplace ? spare : proposals.filter((item) => item.status !== "WITHDRAWN");
  const chosen = selecting ? shown.filter((item) => picked.includes(item.code) && !blockedReason(item)) : [];
  const awarded = replacing ? allocations.filter((item) => item.status !== "DECLINED").reduce((sum, item) => sum + Number(item.quantity), 0) : 0;
  const totals = awardTotals(chosen, demand, awarded);
  const sheet = proposals.find((item) => item.code === opened);

  const award = async () => {
    setErrors({});
    const failed = await run(() => buyerProcurementApi.award(code, chosen.map((item) => item.code)), t("buyer.demandDetail.awardDone"));
    if (!failed) {
      setPicked([]);
      setReplacing(false);
      return;
    }
    const fields = errorsOf(failed);
    setErrors(Object.fromEntries(Object.entries(fields).map(([key, message]) => [key, serverText(message)])));
  };

  const publish = async (submissionDeadline: string) => {
    const failed = await run(
      () => buyerProcurementApi.publish(code, { title, description: demandDescription(Number(demand.quantity), produce, demand.grade ? grade : null, demand.qualityNotes), submissionDeadline }),
      t("buyer.demandForm.published"),
    );
    if (failed) {
      const fields = errorsOf(failed);
      return serverText(fields.submissionDeadline ?? fields.form) ?? null;
    }
    setPublishing(false);
    return null;
  };

  const cancel = (reason: string) => void act(() => buyerProcurementApi.cancel(code, reason), t("buyer.demandDetail.cancelled"));
  const cancelButton = (
    <ReasonDialog
      trigger={<Button variant="outline" disabled={busy}>{t("buyer.demandDetail.cancel")}</Button>}
      title={t("buyer.demandDetail.cancelQuestion")}
      description={t("buyer.demandDetail.cancelHint")}
      confirmLabel={t("buyer.demandDetail.cancel")}
      reader={t("buyer.demandDetail.bidders")}
      danger
      onConfirm={cancel}
    />
  );

  const actions = {
    DRAFT: (
      <>
        <Button variant="outline" asChild>
          <Link to={`/buyer/demands/${code}/edit`}>{t("common.edit")}</Link>
        </Button>
        <ConfirmDialog
          trigger={<Button variant="outline" disabled={busy}>{t("buyer.demandDetail.discard")}</Button>}
          title={t("buyer.demandDetail.discardQuestion")}
          description={t("buyer.demandDetail.discardHint")}
          confirmLabel={t("buyer.demandDetail.discard")}
          danger
          onConfirm={() => cancel(t("buyer.demandDetail.draftDiscarded"))}
        />
        <Button disabled={busy} onClick={() => (verified ? setPublishing(true) : setGate(true))}>
          {t("buyer.demandForm.startPublishing")}
        </Button>
      </>
    ),
    PUBLISHED: (
      <>
        <ReasonDialog
          trigger={<Button variant="outline" disabled={busy}>{t("buyer.demandDetail.close")}</Button>}
          title={t("buyer.demandDetail.closeQuestion")}
          description={t("buyer.demandDetail.closeHint")}
          confirmLabel={t("buyer.demandDetail.close")}
          reader={t("buyer.demandDetail.bidders")}
          onConfirm={(reason) => void act(() => buyerProcurementApi.close(code, reason), t("buyer.demandDetail.closed"))}
        />
        {cancelButton}
      </>
    ),
    CLOSED: (
      <>
        <ReopenDialog demand={demand} run={run} />
        {cancelButton}
        <Button disabled={busy} onClick={() => void act(() => buyerProcurementApi.startEvaluation(code), t("buyer.demandDetail.choosingStarted"))}>
          {t("buyer.demandDetail.startChoosing")}
        </Button>
      </>
    ),
    UNDER_EVALUATION: cancelButton,
    AWARDED: undefined,
    NO_PROPOSAL: undefined,
    CANCELLED: undefined,
  }[status];

  return (
    <main className="ph-main pb-8">
      <PageHeader title={title} description={code} crumbs={[{ label: t("buyer.demands.title"), to: "/buyer/demands" }]} badge={<StatusBadge group="demand" code={status} />} actions={actions} />
      <div className="flex flex-col gap-4">
        {status === "CANCELLED" && <Notice tone="neutral" title={t("buyer.demandDetail.cancelledBecause")}>{demand.cancelReason}</Notice>}
        {status === "NO_PROPOSAL" && <Notice tone="neutral" title={t("buyer.demandDetail.noProposalCame")}>{t("buyer.demandDetail.noProposalCameHint")}</Notice>}

        <SectionCard tone="soft" title={t("buyer.demandDetail.need")}>
          <DetailList
            columns={4}
            items={[
              [t("buyer.demandDetail.goods"), `${produce} · ${grade}`],
              [t("common.quantity"), units.text("weight", Number(demand.quantity))],
              [t("buyer.common.deliverTo"), warehouseName(addresses, demand.deliveryLocation)],
              [t("buyer.demandForm.deliveryDays"), deliveryPeriod(demand.deliveryFrom, demand.deliveryTo)],
              ...(demand.submissionDeadline
                ? [[t("buyer.demandForm.deadline"), <span key="deadline" className="flex flex-wrap items-center gap-2">{formatDateTime(demand.submissionDeadline)}{status === "PUBLISHED" && <Countdown until={Date.parse(demand.submissionDeadline)} />}</span>] as [string, React.ReactNode]]
                : []),
              ...(demand.qualityNotes ? [[t("buyer.demandForm.extra"), demand.qualityNotes] as [string, React.ReactNode]] : []),
            ]}
          />
        </SectionCard>

        {allocations.length > 0 && (
          <SectionCard flush title={t("buyer.demandDetail.results")}>
            <AwardResults allocations={allocations} />
            {canReplace && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t p-4">
                <p>{t("buyer.demandDetail.notAwardedLeft", { count: spare.length })}</p>
                <Button variant="outline" onClick={() => { setReplacing(!replacing); setPicked([]); setErrors({}); }}>
                  {replacing ? t("common.close") : t("buyer.demandDetail.chooseReplacement")}
                </Button>
              </div>
            )}
          </SectionCard>
        )}

        {status !== "DRAFT" && (status !== "AWARDED" || replacing) && status !== "NO_PROPOSAL" && !(status === "CANCELLED" && shown.length === 0) && (
          // Not clipped, so that the total stays in view while the rows scroll under it.
          <SectionCard
            flush
            className={selecting ? "overflow-visible" : undefined}
            title={t("buyer.demandDetail.proposalsCount", { count: shown.length })}
            description={shown.length === 0 ? undefined : status === "PUBLISHED" ? t("buyer.demandDetail.stillOpen") : status === "CLOSED" ? t("buyer.demandDetail.startToChoose") : t("buyer.demandDetail.orderNote")}
          >
            {shown.length === 0 ? (
              <p className="px-4 pb-4 text-muted-foreground">{t("buyer.demandDetail.noProposals")}</p>
            ) : (
              <ProposalTable
                proposals={shown}
                grades={catalog.grades}
                product={demand.productName}
                picked={selecting ? picked : undefined}
                onPick={(id) => { setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id])); setErrors({}); }}
                onOpen={setOpened}
                errors={errors}
              />
            )}
            {selecting && shown.length > 0 && (
              <div className="sticky bottom-[var(--bottom-menu,0px)] z-20 flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t bg-card p-4 pr-20">
                <div>
                  <p className="font-medium">
                    {t("buyer.demandDetail.selectedTotal", { count: totals.count, quantity: units.text("weight", totals.quantity), amount: units.text("money", totals.amount) })}
                  </p>
                  {chosen.length > 0 && totals.difference !== 0 && (
                    <p className="text-sm text-warning">
                      {totals.difference > 0 ? t("buyer.demandDetail.overBy", { quantity: units.text("weight", totals.difference) }) : t("buyer.demandDetail.shortBy", { quantity: units.text("weight", -totals.difference) })}
                    </p>
                  )}
                  {errors.form && <p role="alert" className="text-sm text-destructive">{errors.form}</p>}
                </div>
                <ConfirmDialog
                  trigger={<Button disabled={busy || chosen.length === 0}>{t("buyer.demandDetail.award")}</Button>}
                  title={t("buyer.demandDetail.awardQuestion", { count: chosen.length })}
                  description={t("buyer.demandDetail.awardHint")}
                  confirmLabel={t("buyer.demandDetail.award")}
                  facts={[
                    ...chosen.map((item): [string, React.ReactNode] => [item.supplierName, `${units.text("weight", Number(item.agreedQuantity))} × ${units.text("price", Number(item.agreedPrice))}`]),
                    [t("buyer.demandDetail.totalQuantity"), units.text("weight", totals.quantity)],
                    [t("buyer.demandDetail.totalAmount"), units.text("money", totals.amount)],
                  ]}
                  onConfirm={() => void award()}
                />
              </div>
            )}
          </SectionCard>
        )}
      </div>

      {sheet && <ProposalSheet proposal={sheet} grades={catalog.grades} product={demand.productName} negotiable={choosing && sheet.status === "UNDER_REVIEW"} onClose={() => setOpened(null)} run={run} />}
      {publishing && (
        <PublishDialog open onOpenChange={setPublishing} goods={`${demandWeight(Number(demand.quantity))} ${produce}`} deliverTo={deliverTo} deliveryFrom={demand.deliveryFrom} onPublish={publish} />
      )}
      <VerifyFirstDialog open={gate} closeLabel={t("common.back")} onClose={() => setGate(false)} />
    </main>
  );
}

/** A closed demand that nobody was chosen for can take proposals again, until a new deadline. */
function ReopenDialog({ demand, run }: { demand: DemandView; run: (call: () => Promise<DemandDetail>, done: string) => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">{t("buyer.demandDetail.reopen")}</Button>
      </DialogTrigger>
      <DialogContent>
        <ReopenForm demand={demand} run={run} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ReopenForm({ demand, run, onDone }: { demand: DemandView; run: (call: () => Promise<DemandDetail>, done: string) => Promise<unknown>; onDone: () => void }) {
  const [initial] = useState(() => defaultDeadline(demand.deliveryFrom));
  const [day, setDay] = useState(() => vnDate(initial));
  const [time, setTime] = useState(() => formatTime(initial));
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<{ deadline?: string; reason?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const [hours, minutes] = time.split(":").map(Number);
    const at = day && time ? vnInstant(day, hours, minutes) : NaN;
    if (!Number.isFinite(at)) return setErrors({ deadline: t("buyer.demandForm.setDeadline") });
    if (reason.trim().length < 5) return setErrors({ reason: t("controls.reasonTooShort") });
    setBusy(true);
    const failed = await run(() => buyerProcurementApi.reopen(demand.code, new Date(at).toISOString(), reason.trim()), t("buyer.demandDetail.reopened"));
    setBusy(false);
    if (!failed) return onDone();
    const fields = errorsOf(failed);
    setErrors({ deadline: serverText(fields.deadline), reason: serverText(fields.reason), form: fields.deadline || fields.reason ? undefined : serverText(fields.form) });
  };

  return (
    <form className="contents" noValidate onSubmit={submit}>
      <DialogHeader>
        <DialogTitle>{t("buyer.demandDetail.reopenQuestion")}</DialogTitle>
        <DialogDescription className="text-base">{t("buyer.demandDetail.reopenHint")}</DialogDescription>
      </DialogHeader>
      <FormField label={t("buyer.demandDetail.newDeadline")} error={errors.deadline}>
        {(control) => (
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <DatePicker {...control} value={day ? dayOf(day) : undefined} onChange={(value) => setDay(value ? isoDay(value) : "")} disabled={{ before: dayOf(todayIso()), after: dayOf(demand.deliveryFrom) }} />
            <Input type="time" aria-label={t("buyer.demandForm.deadlineTime")} className="w-32" value={time} onChange={(event) => setTime(event.target.value)} />
          </div>
        )}
      </FormField>
      <FormField label={t("common.reason")} hint={t("controls.reasonReadBy", { reader: t("buyer.demandDetail.bidders") })} error={errors.reason}>
        {(control) => <Textarea {...control} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />}
      </FormField>
      {errors.form && <p role="alert" className="text-destructive">{errors.form}</p>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("common.back")}
        </Button>
        <Button type="submit" disabled={busy}>
          {t("buyer.demandDetail.reopen")}
        </Button>
      </DialogFooter>
    </form>
  );
}

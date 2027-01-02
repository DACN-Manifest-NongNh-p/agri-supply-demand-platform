// SUP-07: one buyer demand. What the buyer needs and the negotiation rounds on the left, my proposal on the right,
// and on top the award while it waits for my answer (SRD03 B3.1).
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmDialog, ReasonDialog } from "@/components/farmora/dialogs";
import { DataTable } from "@/components/farmora/data-table";
import { DatePicker } from "@/components/farmora/date-picker";
import { DetailList, EmptyState, ListSkeleton, SectionCard } from "@/components/farmora/display";
import { Combobox, FormField, NumberInput } from "@/components/farmora/form";
import { PageHeader } from "@/components/farmora/page-header";
import { Countdown, History } from "@/components/farmora/progress-steps";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { dayOf, formatCalendarDate, formatDateTime, formatNumber, formatVnd, isoDay } from "@/lib/format";
import { supplierProcurementApi, type DemandView, type ProposalView, type RoundView } from "@/lib/procurement/api";
import { lotApi } from "@/lib/supply/api";
import { DELIVERY_LABEL } from "@/lib/supply/labels";
import type { LotSummary } from "@/lib/supply/types";
import { supplierApi, toProblem, useResource, type Problem } from "@/lib/verification/api";
import { cn } from "@/lib/utils";
import { dataLabel, serverText, t } from "@/i18n";
import { demandWeight, deliveryPeriod, produceName } from "../../Buyer/model/demandText";
import { syncProcurement } from "../model/store";
import { freeKg, matchingLots, proposalState, takesProposals } from "./demandFacts";
import { PartyLink } from "@/components/parties/PartyLink";

const METHODS = ["SUPPLIER_DELIVERY", "BUYER_PICKUP", "THIRD_PARTY_LOGISTICS"] as const;
const perKg = (price: number) => `${formatNumber(price)} ${t("supplier.demands.perKg")}`;

export function DemandDetailPage() {
  const { code = "" } = useParams();
  const page = useResource(async () => {
    const [detail, lots, profile] = await Promise.all([supplierProcurementApi.demand(code), lotApi.list(), supplierApi.profile()]);
    return { ...detail, lots, verified: profile.review.status === "VERIFIED" };
  }, [code]);
  const back = (
    <Button variant="outline" asChild>
      <Link to="/supplier/demands">{t("supplier.demands.title")}</Link>
    </Button>
  );

  if (!page.data) {
    return (
      <main className="ph-main pt-6">
        {!page.error ? <ListSkeleton /> : <EmptyState title={t("supplier.demands.notFound")} description={page.error.message} action={back} />}
      </main>
    );
  }
  const { demand, proposals, lots, verified } = page.data;
  // The one I still stand behind; after withdrawing I may send again.
  const proposal = [...proposals].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).find((item) => item.status !== "WITHDRAWN");
  const round = proposal?.rounds.at(-1);
  const toAnswer = !!proposal && proposalState(proposal) === "ANSWER";

  /** Reloads this page and the badges the layout keeps. */
  const reload = async () => {
    await Promise.all([page.reload(), syncProcurement().catch(() => undefined)]);
  };

  return (
    <main className="ph-main pb-8">
      <PageHeader
        crumbs={[{ label: t("supplier.demands.title"), to: "/supplier/demands" }]}
        title={demand.title ?? produceName(demand.productName, demand.productNameVi, demand.varietyName)}
        badge={proposal ? <StatusBadge group="supplierProposal" code={proposalState(proposal)} /> : <StatusBadge group="demand" code={demand.status} />}
        description={
          <>
            {demand.code} · <PartyLink userId={demand.buyerId} name={demand.buyerName} />
          </>
        }
      />
      {proposal?.award?.status === "PENDING_SUPPLIER_CONFIRMATION" && <Award proposal={proposal} reload={reload} />}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <Requirements demand={demand} />
          {proposal && round && (
            <SectionCard title={t("supplier.demands.rounds")}>
              <div className="flex flex-col gap-4">
                {toAnswer && <RoundAnswer proposal={proposal} round={round} reload={reload} />}
                <History
                  items={proposal.rounds.map((item) => ({
                    at: item.at,
                    who: item.by === "BUYER" ? t("common.buyer") : t("common.you"),
                    what: [t("supplier.demands.round", { round: item.round }), item.price !== null && perKg(Number(item.price)), item.quantity !== null && demandWeight(Number(item.quantity))].filter(Boolean).join(" · "),
                    note: [item.terms, item.note].filter(Boolean).join(" · ") || undefined,
                  }))}
                />
              </div>
            </SectionCard>
          )}
        </div>
        <MyProposal demand={demand} proposal={proposal} lots={lots} verified={verified} reload={reload} />
      </div>
    </main>
  );
}

function Requirements({ demand }: { demand: DemandView }) {
  const notes = [demand.description, demand.qualityNotes, demand.additionalRequirements, demand.commercialTerms].filter(Boolean).join("\n");
  return (
    <SectionCard title={t("supplier.demands.whatTheBuyerNeeds")}>
      <DetailList
        items={[
          [t("common.produce"), produceName(demand.productName, demand.productNameVi, demand.varietyName)],
          [t("common.quantity"), demandWeight(Number(demand.quantity))],
          ...(demand.grade ? [[t("buyer.supplyMarket.grade"), dataLabel(demand.grade)] as [string, string]] : []),
          [t("supplier.demands.deliveryWindow"), deliveryPeriod(demand.deliveryFrom, demand.deliveryTo)],
          [t("supplier.demands.deliveryPlace"), demand.deliveryLocation],
          ...(demand.submissionDeadline ? [[t("supplier.demands.deadline"), formatDateTime(demand.submissionDeadline)] as [string, string]] : []),
          ...(demand.certifications.length ? [[t("common.certifications"), demand.certifications.join(", ")] as [string, string]] : []),
        ]}
      />
      {notes && <p className="mt-3 border-t pt-3 text-sm whitespace-pre-line">{notes}</p>}
    </SectionCard>
  );
}

/** The award waiting for me: what I commit to, how long is left, and the two answers. */
function Award({ proposal, reload }: { proposal: ProposalView; reload: () => Promise<void> }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const award = proposal.award!;
  const total = Number(award.quantity) * Number(award.price);

  const answer = async (choice: "CONFIRM" | "DECLINE", reason?: string) => {
    setBusy(true);
    try {
      const view = await supplierProcurementApi.answerAward(proposal.code, choice, reason);
      if (choice === "CONFIRM") {
        // The order pages read the store: fill it before going there.
        await syncProcurement().catch(() => undefined);
        toast.success(t("supplier.demands.orderAccepted"));
        navigate(`/supplier/transactions/${view.award!.transactionCode}`);
        return;
      }
      toast.success(t("supplier.demands.declined"));
    } catch (error) {
      toast.error(toProblem(error).message);
    }
    setBusy(false);
    await reload();
  };

  return (
    <Card className="leaf mb-4 ring-0">
      <CardContent className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="tabular text-lg font-semibold">
            {t("supplier.demands.youWereChosen", { offer: `${demandWeight(Number(award.quantity))} × ${perKg(Number(award.price))}`, total: formatVnd(total) })}
          </p>
          <p className="flex flex-wrap items-center gap-2 text-sm">
            {t("supplier.demands.confirmBefore", { time: formatDateTime(award.deadline) })} <Countdown until={Date.parse(award.deadline)} seconds />
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ReasonDialog
            trigger={
              <Button variant="outline" disabled={busy}>
                {t("supplier.demands.declineOrder")}
              </Button>
            }
            title={t("supplier.demands.declineTitle")}
            description={t("supplier.demands.declineHint")}
            confirmLabel={t("supplier.demands.declineOrder")}
            reader={t("supplier.demands.theBuyer")}
            danger
            onConfirm={(reason) => void answer("DECLINE", reason)}
          />
          <ConfirmDialog
            trigger={<Button disabled={busy}>{t("supplier.demands.confirmOrder")}</Button>}
            title={t("supplier.demands.confirmTitle")}
            description={t("supplier.demands.confirmHint")}
            confirmLabel={t("supplier.demands.confirmOrder")}
            facts={[
              [t("common.quantity"), demandWeight(Number(award.quantity))],
              [t("common.price"), perKg(Number(award.price))],
              [t("supplier.demands.totalMoney"), formatVnd(total)],
              [t("supplier.demands.deliveryDate"), formatDate(proposal.deliveryDate)],
            ]}
            onConfirm={() => void answer("CONFIRM")}
          />
        </div>
      </CardContent>
    </Card>
  );
}

/** The buyer's new terms beside mine, and the three answers. */
function RoundAnswer({ proposal, round, reload }: { proposal: ProposalView; round: RoundView; reload: () => Promise<void> }) {
  const [counter, setCounter] = useState<{ price: number | null; quantity: number | null; note: string } | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (call: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setProblem(null);
    try {
      await call();
      toast.success(done);
      await reload();
    } catch (error) {
      const failed = toProblem(error);
      setProblem(failed);
      if (!Object.keys(failed.fields).length) {
        toast.error(failed.message);
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const mine = { price: Number(proposal.agreedPrice), quantity: Number(proposal.agreedQuantity), terms: proposal.agreedTerms ?? "" };
  const theirs = { price: Number(round.price ?? mine.price), quantity: Number(round.quantity ?? mine.quantity), terms: round.terms ?? mine.terms };
  const rows = [
    { key: "price", label: t("common.price"), mine: perKg(mine.price), theirs: perKg(theirs.price) },
    { key: "quantity", label: t("common.quantity"), mine: demandWeight(mine.quantity), theirs: demandWeight(theirs.quantity) },
    { key: "terms", label: t("common.otherTerms"), mine: mine.terms || "—", theirs: theirs.terms || "—" },
  ];

  return (
    <div className="flex flex-col gap-3">
      <DataTable
        bare
        caption={t("supplier.demands.rounds")}
        columns={[
          { key: "term", header: t("supplier.demands.term"), mobile: "title", cell: (row) => row.label },
          { key: "mine", header: t("supplier.demands.yours"), cell: (row) => row.mine },
          { key: "theirs", header: t("supplier.demands.buyerAsks"), cell: (row) => <span className={cn(row.mine !== row.theirs && "font-semibold text-warning")}>{row.theirs}</span> },
        ]}
        rows={rows}
        rowKey={(row) => row.key}
      />
      {counter ? (
        <form
          className="grid gap-3 sm:grid-cols-2"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => supplierProcurementApi.counter(proposal.code, { price: counter.price ?? undefined, quantity: counter.quantity ?? undefined, note: counter.note.trim() || undefined }), t("supplier.demands.counterSent"));
          }}
        >
          <FormField label={t("common.price")} error={problem?.fields.price}>
            {(control) => <NumberInput {...control} unit={t("supplier.demands.perKg")} value={counter.price} onChange={(price) => setCounter({ ...counter, price })} />}
          </FormField>
          <FormField label={t("common.quantity")} error={problem?.fields.quantity}>
            {(control) => <NumberInput {...control} unit="kg" value={counter.quantity} onChange={(quantity) => setCounter({ ...counter, quantity })} />}
          </FormField>
          <FormField label={t("common.note")} optional className="sm:col-span-2" error={problem?.fields.form}>
            {(control) => <Textarea {...control} rows={2} value={counter.note} onChange={(event) => setCounter({ ...counter, note: event.target.value })} />}
          </FormField>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => setCounter(null)}>
              {t("common.back")}
            </Button>
            <Button type="submit" disabled={busy}>
              {t("supplier.demands.sendCounter")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={() => void run(() => supplierProcurementApi.answerRound(proposal.code, "REJECT"), t("supplier.demands.keptMine"))}>
            {t("supplier.demands.keepMyTerms")}
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => setCounter({ price: theirs.price, quantity: theirs.quantity, note: "" })}>
            {t("supplier.demands.proposeOtherTerms")}
          </Button>
          <Button disabled={busy} onClick={() => void run(() => supplierProcurementApi.answerRound(proposal.code, "ACCEPT"), t("supplier.demands.acceptedTerms"))}>
            {t("supplier.demands.acceptBuyersTerms")}
          </Button>
        </div>
      )}
    </div>
  );
}

function MyProposal({ demand, proposal, lots, verified, reload }: { demand: DemandView; proposal?: ProposalView; lots: LotSummary[]; verified: boolean; reload: () => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const open = takesProposals(demand);

  if (proposal && !editing) {
    return (
      <SectionCard tone="leaf" title={t("supplier.demands.yourProposal")} description={proposal.code}>
        <ProposalFacts proposal={proposal} />
        {proposal.status === "SUBMITTED" && open && (
          <div className="mt-4 flex justify-end gap-2">
            <ConfirmDialog
              trigger={<Button variant="outline">{t("common.withdraw")}</Button>}
              title={t("supplier.demands.withdrawTitle")}
              description={t("supplier.demands.withdrawHint")}
              confirmLabel={t("common.withdraw")}
              danger
              onConfirm={() =>
                void supplierProcurementApi
                  .withdraw(proposal.code)
                  .then(() => toast.success(t("supplier.demands.withdrawn")))
                  .catch((error) => toast.error(toProblem(error).message))
                  .then(reload)
              }
            />
            <Button variant="outline" onClick={() => setEditing(true)}>
              {t("common.edit")}
            </Button>
          </div>
        )}
      </SectionCard>
    );
  }
  if (!open) return <EmptyState title={t("supplier.demands.closedTitle")} description={t("supplier.demands.closedHint")} />;
  if (!verified) {
    return (
      <EmptyState
        title={t("supplier.demands.verifyTitle")}
        description={t("supplier.demands.verifyHint")}
        action={
          <Button asChild>
            <Link to="/supplier/verification">{t("common.verification")}</Link>
          </Button>
        }
      />
    );
  }
  return (
    <ProposalForm
      demand={demand}
      proposal={proposal}
      lots={matchingLots(demand, lots).filter((lot) => freeKg(lot) > 0)}
      onBack={proposal && (() => setEditing(false))}
      onSent={async () => {
        await reload();
        setEditing(false);
      }}
    />
  );
}

function ProposalFacts({ proposal }: { proposal: ProposalView }) {
  return (
    <DetailList
      items={[
        [
          t("common.supplyLot"),
          <Link className="underline" to={`/supplier/lots/${proposal.lotId}`}>
            {proposal.lotCode}
          </Link>,
        ],
        [t("common.quantity"), demandWeight(Number(proposal.agreedQuantity))],
        [t("common.price"), perKg(Number(proposal.agreedPrice))],
        [t("supplier.demands.totalMoney"), formatVnd(Number(proposal.agreedQuantity) * Number(proposal.agreedPrice))],
        [t("supplier.demands.deliveryDate"), formatDate(proposal.deliveryDate)],
        [t("common.deliveryMethod"), DELIVERY_LABEL[proposal.deliveryMethod]],
        ...(proposal.agreedTerms ? [[t("common.otherTerms"), proposal.agreedTerms] as [string, string]] : []),
        ...(proposal.invalidReason ? [[t("common.reason"), serverText(proposal.invalidReason) ?? ""] as [string, string]] : []),
        ...(proposal.award?.declineReason ? [[t("common.reason"), serverText(proposal.award.declineReason) ?? ""] as [string, string]] : []),
      ]}
    />
  );
}

function ProposalForm({ demand, proposal, lots, onBack, onSent }: { demand: DemandView; proposal?: ProposalView; lots: LotSummary[]; onBack?: () => void; onSent: () => Promise<void> }) {
  const [form, setForm] = useState({
    lotId: proposal?.lotId ?? (lots.length === 1 ? lots[0].id : ""),
    quantity: proposal ? Number(proposal.quantity) : (null as number | null),
    price: proposal ? Number(proposal.unitPrice) : (null as number | null),
    date: proposal?.deliveryDate ?? demand.deliveryFrom,
    method: proposal?.deliveryMethod ?? ("SUPPLIER_DELIVERY" as (typeof METHODS)[number]),
    terms: proposal?.additionalTerms ?? "",
  });
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (changes: Partial<typeof form>) => setForm((current) => ({ ...current, ...changes }));
  const lot = lots.find((item) => item.id === form.lotId);
  const total = (form.quantity ?? 0) * (form.price ?? 0);
  const error = problem?.fields;

  const send = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await supplierProcurementApi.submit(demand.code, {
        lotId: form.lotId || (null as unknown as string),
        quantity: form.quantity as number,
        price: form.price as number,
        deliveryDate: form.date,
        deliveryMethod: form.method,
        terms: form.terms.trim() || undefined,
      });
      toast.success(t("supplier.demands.sent"));
      await onSent();
    } catch (failed) {
      setProblem(toProblem(failed));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard tone="leaf" title={t("supplier.demands.yourProposal")}>
      <form
        className="grid gap-4 sm:grid-cols-2"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <FormField label={t("common.supplyLot")} className="sm:col-span-2" error={error?.lotId} hint={lots.length === 0 ? t("supplier.demands.noMatchingLot") : undefined}>
          {(control) => (
            <Combobox
              {...control}
              value={form.lotId}
              onChange={(lotId) => set({ lotId })}
              options={lots.map((item) => ({ value: item.id, label: t("supplier.demands.lotFree", { code: item.lotCode, free: demandWeight(freeKg(item)) }), hint: [produceName(item.productName, item.productNameVi, item.varietyName), item.gradeName && dataLabel(item.gradeName)].filter(Boolean).join(" · ") }))}
            />
          )}
        </FormField>
        <FormField label={t("common.quantity")} error={error?.quantity} hint={lot ? t("supplier.demands.freeAndAsked", { free: demandWeight(freeKg(lot)), asked: demandWeight(Number(demand.quantity)) }) : undefined}>
          {(control) => <NumberInput {...control} unit="kg" value={form.quantity} onChange={(quantity) => set({ quantity })} />}
        </FormField>
        <FormField label={t("common.price")} error={error?.price}>
          {(control) => <NumberInput {...control} unit={t("supplier.demands.perKg")} value={form.price} onChange={(price) => set({ price })} />}
        </FormField>
        <FormField label={t("supplier.demands.deliveryDate")} error={error?.deliveryDate} className="sm:col-span-2">
          {(control) => <DatePicker {...control} value={form.date ? dayOf(form.date) : undefined} onChange={(date) => set({ date: date ? isoDay(date) : "" })} disabled={(date: Date) => date < dayOf(demand.deliveryFrom) || date > dayOf(demand.deliveryTo)} />}
        </FormField>
        <fieldset className="flex flex-col gap-2 sm:col-span-2">
          <legend className="mb-2 text-sm font-medium">{t("common.deliveryMethod")}</legend>
          <RadioGroup value={form.method} onValueChange={(method) => set({ method: method as (typeof METHODS)[number] })}>
            {METHODS.map((method) => (
              <Label key={method} className="font-normal">
                <RadioGroupItem value={method} /> {DELIVERY_LABEL[method]}
              </Label>
            ))}
          </RadioGroup>
        </fieldset>
        <FormField label={t("common.note")} optional className="sm:col-span-2">
          {(control) => <Textarea {...control} rows={2} value={form.terms} onChange={(event) => set({ terms: event.target.value })} />}
        </FormField>
        <div className="sm:col-span-2">
          <DetailList columns={1} items={[[t("supplier.demands.estimatedTotal"), total > 0 ? formatVnd(total) : "—"]]} />
        </div>
        {problem && Object.keys(problem.fields).filter((key) => key !== "form").length === 0 && (
          <p role="alert" className="text-sm text-destructive sm:col-span-2">
            {problem.fields.form ?? problem.message}
          </p>
        )}
        <div className="flex justify-end gap-2 sm:col-span-2">
          {onBack && (
            <Button type="button" variant="outline" onClick={onBack}>
              {t("common.back")}
            </Button>
          )}
          <Button type="submit" disabled={busy}>
            {proposal ? t("common.saveChanges") : t("supplier.demands.sendProposal")}
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}

const formatDate = (iso: string) => formatCalendarDate(dayOf(iso));

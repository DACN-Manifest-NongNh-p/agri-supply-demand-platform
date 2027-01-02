// BUY-08 and SUP-10: one order. What both sides agreed, whose move it is, the four stages and the journal.
// The agreed facts are read-only; each stage is worked on in its own place.
import { useEffect, useState, type ReactNode } from "react";
import { FileSignature, LifeBuoy, Lock, MessageSquare, Scale, Truck, Wallet, X, type LucideIcon } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ReasonDialog } from "@/components/farmora/dialogs";
import { DetailList, EmptyState, ListSkeleton, LoadError, SectionCard } from "@/components/farmora/display";
import { PageHeader } from "@/components/farmora/page-header";
import { History, Steps } from "@/components/farmora/progress-steps";
import { StatusBadge, ToneBadge } from "@/components/farmora/status-badge";
import { IdentityBadge, OriginBadge } from "@/components/farmora/trust-labels";
import { TransactionLifecycle, type LifecyclePart } from "@/components/lifecycle/TransactionLifecycle";
import { produceName } from "@/components/screens/Buyer/model/demandText";
import { SELF as BUYER_SELF } from "@/components/screens/Buyer/model/store";
import { SELF as SUPPLIER_SELF } from "@/components/screens/Supplier/model/store";
import { useNow } from "@/components/orders/useNow";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ApiError } from "@/lib/api";
import { CONTRACT_STATUS_LABEL, TERM_SHEET_STATUS_LABEL } from "@/lib/contract/labels";
import { formatCalendarDate, formatDateTime, formatLeft } from "@/lib/format";
import { ACCEPTANCE_LABEL, nextStep, PLAN_LABEL, raiseContractIssue, SHIPMENT_LABEL, useFulfilment, type Fulfilment, type Side } from "@/lib/fulfilmentStore";
import { openConversation } from "@/lib/messageStore";
import { tradeApi, type TradeDetail } from "@/lib/trade/api";
import { syncTrade } from "@/lib/trade/sync";
import { deliveryText, qualityText } from "@/lib/trade/text";
import { useUnits } from "@/lib/units";
import { useResource } from "@/lib/verification/api";
import { codeLabel, dataLabel, t, translated } from "@/i18n";
import { orderStage, type OrderStage } from "./orderStage";
import { NameInText } from "@/components/parties/PartyLink";

const STEP_OF: Record<OrderStage, number> = { WAITING_CONTRACT: 0, SHIPPING: 1, WAITING_ACCEPTANCE: 2, SETTLING: 3, DISPUTED: 3, DONE: 4, EXPIRED: 0, CANCELLED: 0 };

const EVENT_LABEL = translated(() => ({
  ORDER_CREATED: t("buyer.transactions.eventCreated"),
  TERM_SHEET_SUBMITTED: t("buyer.transactions.eventTermsSent"),
  TERM_SHEET_CONFIRMED: t("buyer.transactions.eventTermsAgreed"),
  REVISION_REQUESTED: t("buyer.transactions.eventRevision"),
  CONTRACT_SIGNED: t("buyer.transactions.eventContractSigned"),
  CONTRACT_ACTIVATED: t("buyer.transactions.eventContractActive"),
}));

export function OrderDetailView({ side, code }: { side: Side; code: string }) {
  const area = side === "BUYER" ? "buyer" : "supplier";
  const trade = useResource(() => tradeApi.get(code).catch((error) => (error instanceof ApiError && error.status === 404 ? null : Promise.reject(error))), [code]);
  const record = useFulfilment(code);
  const data = trade.data?.summary.side === side && trade.data.summary.code === code ? trade.data : null;

  useEffect(() => {
    if (data) syncTrade(data, side);
  }, [data, side]);

  const back = { label: side === "BUYER" ? t("buyer.transactions.title") : t("supplier.transactions.title"), to: `/${area}/transactions` };
  if (trade.error && !data) return <main className="ph-main pt-6"><LoadError onRetry={() => void trade.reload()} /></main>;
  if (trade.loading) return <main className="ph-main pt-6"><ListSkeleton /></main>;
  if (!data) {
    return (
      <main className="ph-main pt-6">
        <EmptyState
          title={t("buyer.transactions.notFound")}
          description={t("buyer.transactions.notFoundHint", { code })}
          action={
            <Button variant="outline" asChild>
              <Link to={back.to}>{back.label}</Link>
            </Button>
          }
        />
      </main>
    );
  }
  return <Order key={code} data={data} side={side} record={record} back={back} />;
}

type Task = { title: string; note?: string; to?: string; part?: LifecyclePart; action?: string };

/** The one thing to do next, and who does it. */
function nextTask(data: TradeDetail, side: Side, stage: OrderStage, record: Fulfilment | undefined, paths: { terms: string; contract: string }): Task {
  const trade = data.summary;
  const waiting = side === "BUYER" ? t("buyer.transactions.waitingSeller") : t("buyer.transactions.waitingBuyer");
  const yours = (task: string) => t("buyer.transactions.yourTask", { task });
  if (stage === "CANCELLED") return { title: t("buyer.transactions.orderStopped") };
  if (stage === "DONE") return { title: t("buyer.transactions.orderDone") };
  if (stage === "EXPIRED") return { title: t("buyer.transactions.stageExpired") };
  if (trade.step === "TERM_SHEET") {
    if (trade.turn !== "ME") {
      return { title: waiting, note: trade.termSheetStatus === "REVISION_REQUESTED" ? t("buyer.transactions.noteRevising") : trade.termSheetStatus === "PENDING_BUYER_REVIEW" ? t("buyer.transactions.noteReviewing") : t("buyer.transactions.noteWriting") };
    }
    return side === "BUYER"
      ? { title: yours(t("buyer.transactions.reviewTerms")), note: t("buyer.transactions.noteTermsSent", { version: data.termSheetVersion || 1 }), to: paths.terms }
      : {
          title: yours(trade.termSheetStatus === "REVISION_REQUESTED" ? t("supplier.transactions.reviseTerms") : t("supplier.transactions.writeTerms")),
          note: trade.termSheetStatus === "REVISION_REQUESTED" ? t("supplier.transactions.noteRevision") : t("supplier.transactions.noteWrite"),
          to: paths.terms,
          action: t("supplier.transactions.writeNow"),
        };
  }
  if (trade.step === "CONTRACT") {
    if (trade.turn === "ME" || trade.turn === "BOTH") return { title: yours(t("buyer.transactions.confirmContract")), note: t("buyer.transactions.noteContractWaiting", { code: data.contractCode ?? "" }), to: paths.contract };
    return trade.turn === "OTHER" ? { title: waiting, note: t("buyer.transactions.noteContractOther"), to: undefined } : { title: t("buyer.transactions.waitingContract") };
  }
  if (!record) return { title: t("buyer.transactions.nextUp") };
  const step = nextStep(record);
  const part: LifecyclePart = stage === "WAITING_ACCEPTANCE" ? "ACCEPTANCE" : stage === "SETTLING" ? "PAYMENT" : "TRANSPORT";
  if (step.who === side) return record.contract?.amendments.some((item) => item.status === "PENDING_APPROVAL") ? { title: yours(step.text), to: paths.contract } : { title: yours(step.text), part };
  return { title: step.who === "COORDINATOR" ? t("buyer.transactions.waitingCoordinator") : step.who ? waiting : t("buyer.transactions.nextUp"), note: step.text };
}

type StageCardProps = { title: string; icon: LucideIcon; status: string; note?: ReactNode; locked?: boolean; action?: ReactNode };

function StageCard({ title, icon: Icon, status, note, locked, action }: StageCardProps) {
  return (
    <Card className={locked ? "soft ring-0" : undefined}>
      <CardContent className="flex h-full flex-col gap-2">
        <h2 className={locked ? "flex items-center gap-2 font-semibold text-muted-foreground" : "flex items-center gap-2 font-semibold"}>
          <Icon aria-hidden className="size-4" /> {title}
        </h2>
        <p className={locked ? "text-muted-foreground" : "font-medium"}>{status}</p>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
        {action && <div className="mt-auto pt-2">{action}</div>}
      </CardContent>
    </Card>
  );
}

function Order({ data, side, record, back }: { data: TradeDetail; side: Side; record?: Fulfilment; back: { label: string; to: string } }) {
  const trade = data.summary;
  const area = side === "BUYER" ? "buyer" : "supplier";
  const units = useUnits();
  const now = useNow(60_000);
  const navigate = useNavigate();
  const [part, setPart] = useState<LifecyclePart | null>(null);
  const stage = orderStage(trade, record);
  const produce = produceName(trade.productName, trade.productNameVi, trade.varietyName);
  const paths = { terms: `/${area}/contracts/${trade.code}`, contract: `/${area}/contracts/${trade.code}` };
  const task = nextTask(data, side, stage, record, paths);
  const other = data.counterpart;
  const active = trade.contractStatus === "ACTIVE";
  // Why nothing further can be done, when the order is closed without being completed.
  const ended = stage === "EXPIRED" ? t("buyer.transactions.stageExpired") : stage === "CANCELLED" ? t("buyer.transactions.orderStopped") : null;
  const dueAt = trade.step !== "FULFILMENT" && trade.dueAt ? Date.parse(trade.dueAt) : null;
  const openPart = (next: LifecyclePart, label: string) => (
    <Button variant="outline" size="sm" aria-expanded={part === next} onClick={() => setPart(part === next ? null : next)}>
      {label}
    </Button>
  );
  const linkTo = (to: string, label: string) => (
    <Button variant="outline" size="sm" asChild>
      <Link to={to}>{label}</Link>
    </Button>
  );

  const message = () => {
    const [seller, buyer] = side === "BUYER" ? [data.supplierName, BUYER_SELF] : [SUPPLIER_SELF, data.buyerName];
    const conversation = openConversation(seller, buyer, { kind: "transaction", id: trade.code, label: trade.code });
    navigate(`/${area}/messages?c=${conversation}`);
  };
  const askCoordinator = (reason: string) => {
    const problem = raiseContractIssue(trade.code, side, reason);
    if (problem) toast.error(problem);
    else toast.success(t("buyer.transactions.helpSent"));
  };

  const plan = record?.plan;
  const acceptance = record?.acceptance;
  const obligations = record?.obligations ?? [];
  const unpaid = obligations.filter((item) => item.status !== "PAID");
  const toPay = obligations.length ? unpaid.reduce((sum, item) => sum + item.amount, 0) : Number(trade.totalAmount);
  const due = [...unpaid].sort((a, b) => a.dueAt - b.dueAt)[0];
  const arrived = active && record?.shipment.status === "ARRIVED";
  const buyerPays = record?.termSheet.additionalTerms.transportation.transportCostBy === side;
  // The same money is owed by the buyer and due to the supplier.
  const selling = side === "SUPPLIER";
  const outstanding = selling ? t("supplier.transactions.stillToCollect", { amount: units.text("money", toPay) }) : t("buyer.transactions.stillToPayAmount", { amount: units.text("money", toPay) });
  const source =
    trade.sourceMechanism === "BUYER_LED_PROCUREMENT" && trade.sourceCode ? (
      <Link className="underline underline-offset-4" to={`/${area}/demands/${trade.sourceCode}`}>{t("buyer.transactions.fromDemand", { code: trade.sourceCode })}</Link>
    ) : trade.sourceMechanism === "SUPPLIER_LED_AUCTION" && trade.sourceCode ? (
      <Link className="underline underline-offset-4" to={`/${area}/auctions/${trade.sourceCode}`}>{t("buyer.transactions.fromAuction", { code: trade.sourceCode })}</Link>
    ) : (
      t("common.orderMatching")
    );

  const journal = [
    ...data.events.map((event) => ({ time: Date.parse(event.at), who: event.actor ?? t("buyer.transactions.platform"), what: EVENT_LABEL[event.type] ?? codeLabel(event.type), note: event.note ?? undefined })),
    ...(record?.history ?? []).map((entry) => ({ time: entry.at, who: entry.by === "BUYER" ? data.buyerName : entry.by === "SUPPLIER" ? data.supplierName : entry.by === "COORDINATOR" ? t("common.coordinator") : t("buyer.transactions.platform"), what: entry.action, note: entry.note })),
  ]
    .sort((a, b) => b.time - a.time)
    .map(({ time, ...item }) => ({ ...item, at: new Date(time).toISOString() }));

  return (
    <main className="ph-main pb-8">
      <PageHeader
        crumbs={[back]}
        title={t("buyer.transactions.orderCode", { code: trade.code })}
        badge={<StatusBadge group="order" code={stage} />}
        description={
          <NameInText
            text={t("buyer.transactions.summary", { quantity: units.text("weight", Number(trade.quantity)), product: produce, supplier: data.supplierName, buyer: data.buyerName })}
            name={side === "BUYER" ? data.supplierName : data.buyerName}
            userId={trade.counterpartId}
          />
        }
        actions={
          <>
            <Button variant="outline" onClick={message}>
              <MessageSquare /> {side === "BUYER" ? t("buyer.transactions.messageSeller") : t("buyer.transactions.messageBuyer")}
            </Button>
            <ReasonDialog
              reader={t("buyer.transactions.coordinatorReader")}
              trigger={
                <Button variant="outline">
                  <LifeBuoy /> {t("buyer.transactions.askCoordinator")}
                </Button>
              }
              title={t("buyer.transactions.askCoordinatorTitle")}
              description={t("buyer.transactions.askCoordinatorHint")}
              confirmLabel={t("common.sendRequest")}
              onConfirm={askCoordinator}
            />
          </>
        }
      />

      <div className="flex flex-col gap-4">
        <Card className="band ring-0">
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold">{task.title}</h2>
                {task.note && <p className="text-muted-foreground">{task.note}</p>}
                {dueAt !== null && (
                  <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
                    {t("buyer.transactions.replyBy", { time: formatDateTime(dueAt), left: formatLeft(dueAt - now) })}
                    {trade.overdue && <ToneBadge tone="danger">{t("buyer.transactions.overdue")}</ToneBadge>}
                  </p>
                )}
              </div>
              {task.to && (
                <Button className="max-sm:w-full" asChild>
                  <Link to={task.to}>{task.action ?? t("buyer.transactions.handleNow")}</Link>
                </Button>
              )}
              {task.part && (
                <Button className="max-sm:w-full" onClick={() => setPart(task.part!)}>
                  {t("buyer.transactions.handleNow")}
                </Button>
              )}
            </div>
            <Steps
              label={t("buyer.transactions.progress")}
              current={STEP_OF[stage]}
              steps={[
                { label: t("common.contract"), note: t("buyer.transactions.stepContractNote") },
                { label: t("common.transportation"), note: t("buyer.transactions.stepTransportNote") },
                { label: t("common.acceptance"), note: t("buyer.transactions.stepAcceptanceNote") },
                { label: t("common.payment"), note: side === "SUPPLIER" ? t("supplier.transactions.stepPaymentNote") : t("buyer.transactions.stepPaymentNote") },
              ]}
            />
          </CardContent>
        </Card>

        <div className="grid items-start gap-4 lg:grid-cols-3">
          <SectionCard title={t("buyer.transactions.agreedTerms")} className="lg:col-span-2">
            <DetailList
              columns={1}
              items={[
                [t("buyer.transactions.produceAndLot"), <span key="lot">{produce} · <Link className="underline underline-offset-4" to={side === "BUYER" ? `/buyer/market/${trade.lotCode}` : `/supplier/lots/${trade.lotCode}`}>{trade.lotCode}</Link></span>],
                [t("buyer.transactions.quantityAndPrice"), `${units.text("weight", Number(trade.quantity))} × ${units.text("price", Number(trade.agreedPrice))}`],
                [t("buyer.transactions.totalAgreed"), units.text("money", Number(trade.totalAmount))],
                [t("common.delivery"), deliveryText(data.deliveryTerms)],
                ...(data.qualityTerms ? [[t("common.quality"), qualityText(data.qualityTerms)] as [string, ReactNode]] : []),
                ...(data.additionalTerms ? [[t("common.otherTerms"), data.additionalTerms] as [string, ReactNode]] : []),
                [t("buyer.transactions.origin"), source],
              ]}
            />
          </SectionCard>
          <SectionCard title={side === "BUYER" ? t("common.supplier") : t("common.buyer")}>
            <div className="flex flex-col gap-3">
              <div>
                <p className="font-semibold">{other.name}</p>
                {other.province && <p className="text-muted-foreground">{dataLabel(other.province)}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {other.verified && <IdentityBadge />}
                {side === "BUYER" && <OriginBadge checked={data.originChecked} />}
              </div>
              {other.phone || other.email ? (
                <DetailList columns={1} items={[...(other.phone ? [[t("buyer.transactions.phone"), other.phone] as [string, ReactNode]] : []), ...(other.email ? [[t("buyer.transactions.email"), other.email] as [string, ReactNode]] : [])]} />
              ) : (
                !active && (
                  <p className="flex gap-2 text-sm text-muted-foreground">
                    <Lock aria-hidden className="mt-0.5 size-4 shrink-0" /> {t("buyer.transactions.contactLocked")}
                  </p>
                )
              )}
            </div>
          </SectionCard>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StageCard
            title={t("common.contract")}
            icon={FileSignature}
            status={trade.contractStatus ? CONTRACT_STATUS_LABEL[trade.contractStatus] : TERM_SHEET_STATUS_LABEL[trade.termSheetStatus ?? "PENDING_SUPPLIER_INPUT"]}
            note={data.contractCode ?? (data.termSheetVersion ? t("common.vVersionNumber", { versionNumber: data.termSheetVersion }) : undefined)}
            action={linkTo(trade.contractStatus ? paths.contract : paths.terms, t("buyer.transactions.open"))}
          />
          <StageCard
            title={t("common.transportation")}
            icon={Truck}
            locked={!active}
            status={ended ?? (!active ? t("buyer.transactions.opensWithContract") : !plan ? t("buyer.transactions.noPlan") : plan.status === "CONFIRMED" ? SHIPMENT_LABEL[record!.shipment.status] : PLAN_LABEL[plan.status])}
            action={active && record ? openPart("TRANSPORT", !plan && buyerPays ? t("buyer.transactions.makePlan") : t("buyer.transactions.viewPlan")) : undefined}
          />
          <StageCard
            title={t("common.acceptance")}
            icon={Scale}
            locked={!arrived}
            status={ended ?? (!arrived ? t("buyer.transactions.notReached") : acceptance ? ACCEPTANCE_LABEL[acceptance.result] : t("buyer.transactions.goodsArrived"))}
            note={arrived || ended ? undefined : t("buyer.transactions.opensOnArrival")}
            action={arrived ? openPart("ACCEPTANCE", !acceptance && side === "BUYER" ? t("buyer.transactions.inspectGoods") : t("common.view")) : undefined}
          />
          <StageCard
            title={t("common.payment")}
            icon={Wallet}
            locked={!record?.settlement}
            status={record?.settlement ? (unpaid.length || !obligations.length ? outstanding : selling ? t("supplier.transactions.allCollected") : t("buyer.transactions.allPaid")) : (ended ?? t("buyer.transactions.notReached"))}
            note={record?.settlement ? due && t("buyer.transactions.dueOn", { date: formatCalendarDate(due.dueAt) }) : ended ? undefined : outstanding}
            action={record?.settlement ? openPart("PAYMENT", t("common.view")) : undefined}
          />
        </div>

        {part && (
          <section aria-label={t("buyer.transactions.progress")} className="flex flex-col gap-3">
            <div className="flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => setPart(null)}>
                <X /> {t("common.close")}
              </Button>
            </div>
            <TransactionLifecycle code={trade.code} side={side} part={part} />
          </section>
        )}

        <SectionCard title={t("buyer.transactions.journal")}>
          <History items={journal} />
        </SectionCard>
      </div>
    </main>
  );
}

// SUP-08: one of my auctions. The bids, and once bidding is over who gets how much; the terms on the side.
// What can be done follows the status (SRD03 B3.2).
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { History as HistoryIcon } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog, ReasonDialog } from "@/components/farmora/dialogs";
import { DataTable, type Column } from "@/components/farmora/data-table";
import { DetailList, EmptyState, ListSkeleton, Notice, SectionCard } from "@/components/farmora/display";
import { NumberInput } from "@/components/farmora/form";
import { PageHeader } from "@/components/farmora/page-header";
import { Countdown, History } from "@/components/farmora/progress-steps";
import { RecordSheet } from "@/components/farmora/record-sheet";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { supplierAuctionApi, type AuctionAllocationView, type AuctionBundle, type AuctionView, type BidView } from "@/lib/auction/api";
import { formatDateTime, formatNumber, formatVnd } from "@/lib/format";
import { toProblem, useResource, type Problem } from "@/lib/verification/api";
import { dataLabel, t } from "@/i18n";
import { demandWeight, produceName } from "../../Buyer/model/demandText";
import { addAuctionOrders } from "../model/store";
import { byPrice, choosable, givenKg, suggestSplit } from "./auctionFacts";
import { PartyLink } from "@/components/parties/PartyLink";

const perKg = (price: number) => `${formatNumber(price)} ${t("supplier.demands.perKg")}`;

/** Runs one action and shows what came of it; a conflict means the page is out of date, so it is reloaded. */
type Act = (call: () => Promise<unknown>, done: string, after?: () => void) => Promise<void>;

export function AuctionDetailPage() {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const page = useResource(() => supplierAuctionApi.get(code), [code]);
  const [busy, setBusy] = useState(false);
  const auction = page.data?.auctions[0];
  const status = auction?.status;
  const nextChange = status === "ACTIVE" ? auction?.endAt : status === "SCHEDULED" ? auction?.startAt : undefined;
  const { reload } = page;

  // The order pages read the store: a result confirmed meanwhile has to be in it before its link is followed.
  useEffect(() => {
    if (page.data) addAuctionOrders(page.data);
  }, [page.data]);

  // New bids while the auction runs, and the turn from scheduled to open to ended.
  useEffect(() => {
    if (status !== "ACTIVE" && status !== "SCHEDULED") return;
    const poll = setInterval(() => void reload(), 10_000);
    const turn = nextChange ? setTimeout(() => void reload(), Math.min(Math.max(Date.parse(nextChange) - Date.now(), 0) + 1500, 2 ** 31 - 1)) : undefined;
    return () => {
      clearInterval(poll);
      clearTimeout(turn);
    };
  }, [status, nextChange, reload]);

  const back = (
    <Button variant="outline" asChild>
      <Link to="/supplier/auctions">{t("supplier.auctions.yourAuctions")}</Link>
    </Button>
  );
  if (!page.data || !auction) {
    return (
      <main className="ph-main pt-6">
        {!page.error ? <ListSkeleton /> : <EmptyState title={t("supplier.auctions.notFound")} description={page.error.message} action={back} />}
      </main>
    );
  }

  const act: Act = async (call, done, after) => {
    setBusy(true);
    try {
      await call();
      toast.success(done);
      if (after) after();
      else await reload();
    } catch (error) {
      toast.error(toProblem(error).message);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const cancel = (
    <ReasonDialog
      trigger={
        <Button variant="outline" disabled={busy}>
          {t("supplier.auctions.cancelAuction")}
        </Button>
      }
      title={t("supplier.auctions.cancelTitle")}
      description={t("supplier.auctions.cancelHint")}
      confirmLabel={t("supplier.auctions.cancelAuction")}
      reader={t("supplier.auctions.theBidders")}
      danger
      onConfirm={(reason) => void act(() => supplierAuctionApi.cancel(code, reason), t("supplier.auctions.cancelled"))}
    />
  );
  const actions =
    status === "DRAFT" ? (
      <>
        <ConfirmDialog
          trigger={
            <Button variant="outline" disabled={busy}>
              {t("supplier.auctions.deleteDraft")}
            </Button>
          }
          title={t("supplier.auctions.deleteTitle")}
          description={t("supplier.auctions.deleteHint")}
          confirmLabel={t("supplier.auctions.deleteDraft")}
          danger
          onConfirm={() => void act(() => supplierAuctionApi.remove(code), t("supplier.auctions.draftDeleted"), () => navigate("/supplier/auctions", { replace: true }))}
        />
        <Button variant="outline" asChild>
          <Link to={`/supplier/auctions/${code}/edit`}>{t("common.edit")}</Link>
        </Button>
        <ConfirmDialog
          trigger={<Button disabled={busy}>{t("supplier.auctions.publish")}</Button>}
          title={t("supplier.auctions.publishTitle")}
          description={t("supplier.auctions.publishHint")}
          confirmLabel={t("supplier.auctions.publish")}
          facts={[
            [t("supplier.auctions.heldQuantity"), demandWeight(Number(auction.quantity))],
            [t("common.startingPrice"), perKg(Number(auction.startingPrice))],
            [t("supplier.auctions.opensLabel"), formatDateTime(auction.startAt)],
            [t("supplier.auctions.closesLabel"), formatDateTime(auction.endAt)],
          ]}
          onConfirm={() => void act(() => supplierAuctionApi.publish(code), t("supplier.auctions.published"))}
        />
      </>
    ) : status === "SCHEDULED" ? (
      cancel
    ) : status === "ACTIVE" ? (
      <>
        {cancel}
        <ReasonDialog
          trigger={<Button disabled={busy}>{t("supplier.auctions.endEarly")}</Button>}
          title={t("supplier.auctions.endTitle")}
          description={t("supplier.auctions.endHint")}
          confirmLabel={t("supplier.auctions.endAuction")}
          reader={t("common.you").toLowerCase()}
          onConfirm={(reason) => void act(() => supplierAuctionApi.end(code, reason), t("supplier.auctions.endedNow"))}
        />
      </>
    ) : undefined;

  return (
    <main className="ph-main pb-8">
      <PageHeader
        crumbs={[{ label: t("supplier.auctions.yourAuctions"), to: "/supplier/auctions" }]}
        title={auction.name}
        badge={<StatusBadge group="supplierAuction" code={auction.status} />}
        description={`${auction.code} · ${auction.lotCode}`}
        actions={actions}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <Bidding auction={auction} data={page.data} busy={busy} act={act} reload={reload} />
        </div>
        <Terms auction={auction} />
      </div>
    </main>
  );
}

function Terms({ auction }: { auction: AuctionView }) {
  const open = auction.status === "ACTIVE" || auction.status === "SCHEDULED";
  return (
    <SectionCard title={t("supplier.auctions.terms")}>
      {open && (
        <p className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          {auction.status === "ACTIVE" ? t("supplier.auctions.closesIn") : t("supplier.auctions.opensIn")}
          <Countdown until={Date.parse(auction.status === "ACTIVE" ? auction.endAt : auction.startAt)} seconds />
        </p>
      )}
      <DetailList
        columns={1}
        items={[
          [t("common.produce"), produceName(auction.productName, null, auction.varietyName)],
          ...(auction.grade ? [[t("buyer.supplyMarket.grade"), dataLabel(auction.grade)] as [string, string]] : []),
          [t("common.quantity"), demandWeight(Number(auction.quantity))],
          [t("common.startingPrice"), perKg(Number(auction.startingPrice))],
          [t("supplier.auctions.smallestBid"), demandWeight(Number(auction.minimumBidQuantity))],
          [t("supplier.auctions.opensLabel"), formatDateTime(auction.startAt)],
          [t("supplier.auctions.closesLabel"), formatDateTime(auction.endedAt ?? auction.endAt)],
          [t("supplier.auctions.handoverPlace"), auction.deliveryLocation],
        ]}
      />
      {auction.additionalConditions && <p className="mt-3 border-t pt-3 text-sm whitespace-pre-line">{auction.additionalConditions}</p>}
      <p className="mt-3 border-t pt-3 text-sm">
        <Link className="font-medium underline-offset-4 hover:underline" to={`/supplier/lots/${auction.lotCode}`}>
          {t("supplier.auctions.seeLot", { code: auction.lotCode })}
        </Link>
      </p>
    </SectionCard>
  );
}

/** The bids; while a result is still to be chosen each one takes the kilograms to give. Below, what the winners answered. */
function Bidding({ auction, data, busy, act, reload }: { auction: AuctionView; data: AuctionBundle; busy: boolean; act: Act; reload: () => Promise<void> }) {
  const bids = byPrice(data.bids);
  const { allocations } = data;
  const total = Number(auction.quantity);
  const given = givenKg(allocations);
  const confirmed = allocations.filter((item) => item.status === "CONFIRMED").reduce((sum, item) => sum + Number(item.quantity), 0);
  const allocating = (auction.status === "ENDED" || auction.status === "PENDING_CONFIRMATION") && given < total && bids.some(choosable);
  const waiting = allocations.some((item) => item.status === "PENDING_CONFIRMATION");

  // What the supplier typed; a bid not touched shows the proposal, which moves with the bids.
  const [typed, setTyped] = useState<Record<string, number | null>>({});
  const [problem, setProblem] = useState<Problem | null>(null);
  const [sending, setSending] = useState(false);
  const proposed = suggestSplit(data.bids, total - given);
  const give = (bid: BidView) => (bid.id in typed ? typed[bid.id] : (proposed[bid.id] ?? null));
  const chosen = bids.filter(choosable).flatMap((bid) => ((give(bid) ?? 0) > 0 ? [{ bid, quantity: give(bid)! }] : []));
  const giving = chosen.reduce((sum, item) => sum + item.quantity, 0);
  const estimate = chosen.reduce((sum, item) => sum + item.quantity * Number(item.bid.price), 0);

  const send = async () => {
    setSending(true);
    setProblem(null);
    try {
      await supplierAuctionApi.allocate(auction.code, chosen.map((item) => ({ bidId: item.bid.id, quantity: item.quantity })));
      toast.success(t("supplier.auctions.resultsSent"));
      setTyped({});
      await reload();
    } catch (error) {
      const failed = toProblem(error);
      setProblem(failed);
      if (!Object.keys(failed.fields).length) {
        toast.error(failed.message);
        await reload();
      }
    } finally {
      setSending(false);
    }
  };

  const columns: Column<BidView>[] = [
    {
      key: "buyer",
      header: t("common.buyer"),
      mobile: "title",
      cell: (bid) => (
        <div className="min-w-40 whitespace-normal">
          <p className="font-medium">
            <PartyLink userId={bid.buyerId} name={bid.buyerName} />
          </p>
          <p className="text-sm text-muted-foreground">{[bid.deliveryPreference, bid.conditions].filter(Boolean).join(" · ")}</p>
          <p className="tabular text-sm text-muted-foreground">{t("supplier.auctions.bidAt", { time: formatDateTime(bid.updatedAt ?? bid.submittedAt) })}</p>
          {bid.changes.length > 0 && <Changes bid={bid} />}
        </div>
      ),
    },
    { key: "price", header: t("common.price"), measure: { kind: "price", value: (bid) => Number(bid.price) } },
    { key: "quantity", header: t("supplier.auctions.asked"), measure: { kind: "weight", value: (bid) => Number(bid.quantity) } },
    ...(allocating
      ? [
          {
            key: "give",
            header: t("supplier.auctions.giveThem"),
            cell: (bid: BidView) =>
              choosable(bid) ? (
                <div className="flex w-36 flex-col gap-1">
                  <NumberInput unit="kg" aria-label={t("supplier.auctions.giveTo", { name: bid.buyerName })} aria-invalid={!!problem?.fields[bid.id]} value={give(bid)} onChange={(value) => setTyped((current) => ({ ...current, [bid.id]: value }))} />
                  {problem?.fields[bid.id] && <p className="text-sm whitespace-normal text-destructive">{problem.fields[bid.id]}</p>}
                </div>
              ) : (
                <span className="text-muted-foreground">—</span>
              ),
          },
        ]
      : []),
    { key: "status", header: t("common.status"), mobile: "corner", cell: (bid) => <StatusBadge group="supplierBid" code={bid.status} /> },
  ];

  return (
    <>
      {auction.status === "CANCELLED" && (
        <Notice tone="neutral" title={t("supplier.auctions.cancelledNotice")}>
          {auction.cancelReason}
        </Notice>
      )}
      {auction.status === "NO_WINNER" && <Notice tone="neutral" title={t("supplier.auctions.noWinnerNotice")} />}
      {allocations.length > 0 && <Winners allocations={allocations} />}
      {auction.status === "PENDING_CONFIRMATION" && !waiting && (
        <Notice
          title={t("supplier.auctions.canFinish")}
          action={
            <ConfirmDialog
              trigger={
                <Button variant={allocating ? "outline" : "default"} disabled={busy}>
                  {t("supplier.auctions.finish")}
                </Button>
              }
              title={t("supplier.auctions.finishTitle")}
              description={t("supplier.auctions.finishHint")}
              confirmLabel={t("supplier.auctions.finish")}
              facts={[
                [t("supplier.auctions.confirmedQuantity"), demandWeight(confirmed)],
                [t("supplier.auctions.returnedToLot"), demandWeight(total - confirmed)],
              ]}
              onConfirm={() => void act(() => supplierAuctionApi.finish(auction.code), t("supplier.auctions.finished"))}
            />
          }
        />
      )}
      <SectionCard title={t("supplier.auctions.bids", { count: bids.length })} description={allocating ? t("supplier.auctions.allocateHint") : undefined} flush>
        {bids.length === 0 ? (
          <p className="px-4 pb-4 text-sm text-muted-foreground">{t("supplier.auctions.noBidsYet")}</p>
        ) : (
          <DataTable bare caption={t("supplier.auctions.bids", { count: bids.length })} columns={columns} rows={bids} rowKey={(bid) => bid.id} pageSize={50} />
        )}
        {allocating && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4">
            <div>
              <p className="tabular font-medium">{t("supplier.auctions.allocated", { given: formatNumber(given + giving), total: demandWeight(total) })}</p>
              <p className="tabular text-sm text-muted-foreground">{t("supplier.auctions.estimate", { total: formatVnd(estimate) })}</p>
              {problem && (
                <p role="alert" className="text-sm text-destructive">
                  {problem.fields.form ?? problem.message}
                </p>
              )}
            </div>
            <Button disabled={busy || sending || chosen.length === 0} onClick={() => void send()}>
              {t("supplier.auctions.sendResults")}
            </Button>
          </div>
        )}
      </SectionCard>
    </>
  );
}

/** What a bid was before the buyer changed it. */
function Changes({ bid }: { bid: BidView }) {
  return (
    <RecordSheet
      trigger={
        <Button variant="link" size="sm" className="h-auto px-0">
          <HistoryIcon /> {t("supplier.auctions.changedTimes", { count: bid.changes.length })}
        </Button>
      }
      title={t("supplier.auctions.bidChanges")}
      description={bid.buyerName}
    >
      <History
        items={[...bid.changes]
          .sort((a, b) => a.no - b.no)
          .map((change) => ({ at: change.changedAt, who: bid.buyerName, what: t("supplier.auctions.replaced", { price: perKg(Number(change.oldPrice)), quantity: demandWeight(Number(change.oldQuantity)) }) }))}
      />
    </RecordSheet>
  );
}

function Winners({ allocations }: { allocations: AuctionAllocationView[] }) {
  return (
    <SectionCard title={t("supplier.auctions.winners")} flush>
      <DataTable
        bare
        caption={t("supplier.auctions.winners")}
        rows={allocations}
        rowKey={(item) => item.id}
        columns={[
          { key: "buyer", header: t("common.buyer"), mobile: "title", cell: (item) => <PartyLink userId={item.buyerId} name={item.buyerName} /> },
          { key: "quantity", header: t("common.quantity"), measure: { kind: "weight", value: (item) => Number(item.quantity) } },
          { key: "price", header: t("common.price"), measure: { kind: "price", value: (item) => Number(item.price) } },
          { key: "status", header: t("common.status"), mobile: "corner", cell: (item) => <StatusBadge group="supplierAllocation" code={item.status} /> },
          {
            key: "next",
            header: t("supplier.auctions.deadlineOrOrder"),
            cell: (item) =>
              item.status === "PENDING_CONFIRMATION" && item.due ? (
                <span className="flex flex-wrap items-center gap-2 text-sm">
                  {formatDateTime(item.due)} <Countdown until={Date.parse(item.due)} />
                </span>
              ) : item.status === "CONFIRMED" && item.transactionCode ? (
                <Link className="font-medium underline-offset-4 hover:underline" to={`/supplier/transactions/${item.transactionCode}`}>
                  {item.transactionCode}
                </Link>
              ) : (
                <span className="text-muted-foreground">—</span>
              ),
          },
        ]}
      />
    </SectionCard>
  );
}

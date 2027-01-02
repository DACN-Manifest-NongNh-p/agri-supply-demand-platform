// BUY-06: one auction. What is offered, the buyer's single bid (price and quantity) with its own history, and the
// result to confirm if the supplier selects it. Others' bids show only as the highest price and a head count.
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmDialog, ReasonDialog } from "@/components/farmora/dialogs";
import { DetailList, EmptyState, ListSkeleton, LoadError, Notice, SectionCard } from "@/components/farmora/display";
import { FormField, NumberInput } from "@/components/farmora/form";
import { PageHeader } from "@/components/farmora/page-header";
import { PhotoGallery } from "@/components/farmora/photo-gallery";
import { Countdown, History, type HistoryItem } from "@/components/farmora/progress-steps";
import { StatusBadge } from "@/components/farmora/status-badge";
import { OriginBadge } from "@/components/farmora/trust-labels";
import { useNow } from "@/components/orders/useNow";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { buyerAuctionApi, myBid, pendingAllocation, type AuctionAllocationView, type AuctionBundle, type AuctionView, type BidView } from "@/lib/auction/api";
import { formatDateTime } from "@/lib/format";
import { marketApi } from "@/lib/supply/api";
import { useUnits } from "@/lib/units";
import { useResource } from "@/lib/verification/api";
import { dataLabel, t, translated } from "@/i18n";
import { auctionGrade, auctionProduce, opensAt, shownStatus } from "./model/auctionText";
import { useVerified } from "./ui/format";
import { PartyLink } from "@/components/parties/PartyLink";

const BACK = translated(() => ({ label: t("buyer.auctions.title"), to: "/buyer/auctions" }));
const REFRESH_MS = 10_000;

export default function AuctionDetailPage() {
  const { id = "" } = useParams();
  const [checkedAt, setCheckedAt] = useState(0);
  const bundle = useResource(
    () =>
      buyerAuctionApi
        .get(id)
        .then((data) => {
          setCheckedAt(Date.now());
          return data;
        })
        .catch((error) => (error instanceof ApiError && error.status === 404 ? null : Promise.reject(error))),
    [id],
  );
  const view = bundle.data?.auctions.find((auction) => auction.code === id);

  // Prices move while an auction is open or about to open.
  const moving = view?.status === "ACTIVE" || view?.status === "SCHEDULED";
  const reload = bundle.reload;
  useEffect(() => {
    if (!moving) return;
    const timer = window.setInterval(() => void reload(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [moving, reload]);

  if (bundle.data && view) {
    return <Auction key={view.code} bundle={bundle.data} view={view} staleSince={bundle.error ? checkedAt : null} reload={reload} />;
  }
  return (
    <main className="ph-main pt-6">
      {bundle.error ? (
        <LoadError onRetry={() => void reload()} />
      ) : bundle.loading || bundle.data ? (
        <ListSkeleton />
      ) : (
        <EmptyState
          title={t("buyer.auctionDetail.notFound")}
          description={t("buyer.auctionDetail.notFoundHint", { code: id })}
          action={
            <Button variant="outline" asChild>
              <Link to={BACK.to}>{BACK.label}</Link>
            </Button>
          }
        />
      )}
    </main>
  );
}

type Errors = { price?: string; quantity?: string };

function Auction({ bundle, view, staleSince, reload }: { bundle: AuctionBundle; view: AuctionView; staleSince: number | null; reload: () => Promise<void> }) {
  const units = useUnits();
  const now = useNow(1000);
  const bid = myBid(bundle.bids, view.code);
  const pending = pendingAllocation(bundle.allocations, view.code, now);
  const allocation = bundle.allocations.find((item) => item.auctionCode === view.code);
  const produce = auctionProduce(view);
  const grade = auctionGrade(view);
  const status = shownStatus(view, now);
  const active = status === "ACTIVE";
  const editable = active && (!bid || bid.status === "SUBMITTED" || bid.status === "WITHDRAWN");
  const highest = view.highestPrice;

  return (
    <main className="ph-main pb-8">
      <PageHeader
        crumbs={[BACK]}
        title={view.name}
        badge={<StatusBadge group="auction" code={status} />}
        description={
          <>
            {[view.code, produce, grade].filter(Boolean).join(" · ")} · <PartyLink userId={view.supplierId} name={view.supplierName} />
          </>
        }
      />
      {staleSince !== null && (
        <div className="mb-4">
          <Notice
            tone="warning"
            title={t("buyer.auctionDetail.refreshFailed")}
            action={
              <Button variant="outline" size="sm" onClick={() => void reload()}>
                {t("controls.tryAgain")}
              </Button>
            }
          >
            {staleSince > 0 && t("buyer.auctionDetail.updatedAt", { time: formatDateTime(staleSince) })}
          </Notice>
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-3 lg:grid-rows-[auto_auto_1fr]">
        <SectionCard
          tone="soft"
          className="lg:col-span-2"
          title={t("buyer.auctionDetail.summary")}
          action={active ? <Countdown seconds until={Date.parse(view.endAt)} /> : undefined}
        >
          <div className="flex flex-col gap-1">
            <p className="text-sm text-muted-foreground">{highest === null ? t("buyer.auctions.noBidsYet") : t("buyer.auctions.highestPrice")}</p>
            <p aria-live="polite" className="tabular text-3xl font-semibold text-primary">{units.text("price", highest ?? view.startingPrice)}</p>
            <p className="tabular text-muted-foreground">{t("buyer.auctions.biddersAndStart", { count: view.bidders, price: units.text("price", view.startingPrice) })}</p>
            <p className="text-sm text-muted-foreground">
              {status === "SCHEDULED" ? opensAt(view.startAt) : t("buyer.auctionDetail.closesAt", { time: formatDateTime(view.endedAt ?? view.endAt) })}
            </p>
            <p className="text-sm text-muted-foreground">{t("buyer.auctionDetail.sellerDecides")}</p>
          </div>
        </SectionCard>

        <div className="lg:col-start-3 lg:row-span-3 lg:row-start-1">
          {pending ? (
            <Result view={view} bid={bid} allocation={pending} reload={reload} />
          ) : editable ? (
            <BidForm view={view} bid={bid?.status === "SUBMITTED" ? bid : undefined} reload={reload} />
          ) : (
            <Standing view={view} status={status} bid={bid} allocation={allocation} />
          )}
        </div>

        <Goods view={view} produce={produce} grade={grade} />

        {bid && (
          <SectionCard title={t("buyer.auctionDetail.yourBidHistory")} className="lg:col-span-2">
            <History items={bidHistory(bid, (price, quantity) => `${units.text("price", price)} × ${units.text("weight", quantity)}`)} />
          </SectionCard>
        )}
      </div>
    </main>
  );
}

/** The buyer's own offers on this auction, newest first. */
function bidHistory(bid: BidView, offer: (price: number, quantity: number) => string): HistoryItem[] {
  const changes = [...bid.changes].sort((a, b) => a.no - b.no);
  const values = [...changes.map((change) => offer(change.oldPrice, change.oldQuantity)), offer(bid.price, bid.quantity)];
  const times = [bid.submittedAt, ...changes.map((change) => change.changedAt)];
  const items = values.map((value, index) => ({
    at: times[index],
    who: t("buyer.auctionDetail.you"),
    what: index === 0 ? t("buyer.auctionDetail.bidPlaced", { offer: value }) : t("buyer.auctionDetail.bidChanged", { offer: value }),
  }));
  if (bid.status === "WITHDRAWN") items.push({ at: bid.updatedAt, who: t("buyer.auctionDetail.you"), what: t("buyer.auctionDetail.bidRemoved") });
  return items.reverse();
}

function Goods({ view, produce, grade }: { view: AuctionView; produce: string; grade: string | null }) {
  const units = useUnits();
  // The photos of the lot; the page works without them.
  const lot = useResource(() => marketApi.get(view.lotCode).catch(() => null), [view.lotCode]);
  const pictures = lot.data?.evidence.filter((item) => item.evidenceType === "PRODUCT_IMAGE" || item.evidenceType === "HARVEST_MEDIA") ?? [];
  const facts: [string, string][] = [
    [t("common.weight"), units.text("weight", view.quantity)],
    [t("buyer.auctionDetail.minimumBid"), units.text("weight", view.minimumBidQuantity)],
    ...(grade ? [[t("common.quality"), grade] as [string, string]] : []),
    ...(view.province ? [[t("buyer.auctions.province"), dataLabel(view.province)] as [string, string]] : []),
    [t("buyer.auctionDetail.deliveryPlace"), view.deliveryLocation],
    ...(view.deliveryTerms ? [[t("common.delivery"), view.deliveryTerms] as [string, string]] : []),
    ...(view.additionalConditions ? [[t("common.otherConditions"), view.additionalConditions] as [string, string]] : []),
  ];
  return (
    <SectionCard title={t("buyer.auctionDetail.whatIsOffered")} className="lg:col-span-2">
      <div className="flex gap-5 max-sm:flex-col">
        <PhotoGallery lotCode={view.lotCode} product={view.productName} name={produce} photos={pictures} className="min-w-0 shrink-0 sm:w-64" />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <DetailList columns={1} items={facts} />
          {view.description && <p className="text-muted-foreground">{view.description}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <OriginBadge checked={view.originChecked} />
            <Link className="text-sm underline underline-offset-4" to={`/buyer/market/${view.lotCode}`}>
              {t("buyer.auctionDetail.viewLot", { code: view.lotCode })}
            </Link>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}

function BidForm({ view, bid, reload }: { view: AuctionView; bid?: BidView; reload: () => Promise<void> }) {
  const units = useUnits();
  const verified = useVerified();
  // Filled once from the bid; a refresh of the prices never overwrites what is being typed.
  const [price, setPrice] = useState<number | null>(bid?.price ?? view.startingPrice);
  const [quantity, setQuantity] = useState<number | null>(bid?.quantity ?? view.minimumBidQuantity);
  const [note, setNote] = useState(bid?.conditions ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const check = (): Errors => ({
    ...(price === null || price < view.startingPrice ? { price: t("buyer.auctionDetail.atLeast", { startingPrice: units.text("price", view.startingPrice) }) } : {}),
    ...(quantity === null || quantity < view.minimumBidQuantity || quantity > view.quantity
      ? { quantity: t("buyer.auctionDetail.quantityBetween", { minimum: units.text("weight", view.minimumBidQuantity), maximum: units.text("weight", view.quantity) }) }
      : {}),
  });
  const valid = Object.keys(check()).length === 0;

  const run = async (call: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setErrors({});
    try {
      await call();
      toast.success(done);
    } catch (error) {
      const fields = error instanceof ApiError ? error.fields : {};
      if (fields.price || fields.quantity) setErrors({ price: fields.price, quantity: fields.quantity });
      else toast.error(error instanceof Error ? error.message : String(error));
    } finally {
      await reload();
      setBusy(false);
    }
  };

  const total = price !== null && quantity !== null ? price * quantity : null;
  const submitLabel = bid ? t("buyer.auctions.updateBid") : t("buyer.auctionDetail.sendBid");
  const locked = busy || !verified;
  const behind = bid && view.highestPrice !== null ? view.highestPrice - bid.price : 0;

  return (
    <SectionCard title={bid ? t("buyer.auctionDetail.changeYourBid") : t("buyer.auctionDetail.placeABid")}>
      <div className="flex flex-col gap-4">
        {bid && (
          <p role="status" className={behind > 0 ? "font-medium text-destructive" : "font-medium text-primary"}>
            {behind > 0 ? t("buyer.auctionDetail.belowHighest", { amount: units.text("price", behind) }) : t("buyer.auctionDetail.isHighest")}
          </p>
        )}
        <FormField label={t("common.price")} error={errors.price} hint={t("buyer.auctionDetail.atLeast", { startingPrice: units.text("price", view.startingPrice) })}>
          {(control) => <NumberInput {...control} value={price} onChange={setPrice} unit="₫/kg" />}
        </FormField>
        <FormField label={t("common.weight")} error={errors.quantity} hint={t("buyer.auctionDetail.quantityBetween", { minimum: units.text("weight", view.minimumBidQuantity), maximum: units.text("weight", view.quantity) })}>
          {(control) => <NumberInput {...control} value={quantity} onChange={setQuantity} unit="kg" />}
        </FormField>
        <FormField label={t("common.note")} optional>
          {(control) => <Textarea {...control} rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />}
        </FormField>
        {total !== null && (
          <p className="flex justify-between gap-4 rounded-lg bg-muted p-3">
            <span className="text-muted-foreground">{t("buyer.auctionDetail.valueIfFullySelected")}</span>
            <span className="tabular font-semibold">{units.text("money", total)}</span>
          </p>
        )}
        {!verified && (
          <p className="text-sm text-muted-foreground">
            {t("buyer.auctionDetail.verifyFirst")}{" "}
            <Link className="underline underline-offset-4" to="/buyer/company">{t("buyer.labels.openProfile")}</Link>
          </p>
        )}
        {valid ? (
          <ConfirmDialog
            trigger={<Button disabled={locked}>{submitLabel}</Button>}
            title={t("buyer.auctionDetail.sendThisBid")}
            description={t("buyer.auctionDetail.canChangeUntilClose")}
            confirmLabel={submitLabel}
            facts={[
              [t("common.price"), units.text("price", price ?? 0)],
              [t("common.weight"), units.text("weight", quantity ?? 0)],
              [t("common.totalValue"), units.text("money", total ?? 0)],
            ]}
            onConfirm={() => void run(() => buyerAuctionApi.bid(view.code, { price: price!, quantity: quantity!, conditions: note.trim() || null }), t("buyer.auctionDetail.bidSent"))}
          />
        ) : (
          <Button disabled={locked} onClick={() => setErrors(check())}>
            {submitLabel}
          </Button>
        )}
        {bid && (
          <ConfirmDialog
            trigger={<Button variant="outline" disabled={locked}>{t("buyer.auctionDetail.withdrawBid")}</Button>}
            title={t("buyer.auctionDetail.withdrawThisBid")}
            description={t("buyer.auctionDetail.withdrawHint")}
            confirmLabel={t("buyer.auctionDetail.withdrawBid")}
            danger
            onConfirm={() => void run(() => buyerAuctionApi.withdrawBid(view.code), t("buyer.auctionDetail.bidWithdrawn"))}
          />
        )}
      </div>
    </SectionCard>
  );
}

function Result({ view, bid, allocation, reload }: { view: AuctionView; bid?: BidView; allocation: AuctionAllocationView; reload: () => Promise<void> }) {
  const units = useUnits();
  const verified = useVerified();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const facts: [string, string][] = [
    [t("common.weight"), units.text("weight", allocation.quantity)],
    [t("common.price"), units.text("price", allocation.price)],
    [t("common.totalValue"), units.text("money", allocation.quantity * allocation.price)],
  ];

  const answer = async (choice: "CONFIRM" | "DECLINE", reason?: string) => {
    setBusy(true);
    try {
      const next = await buyerAuctionApi.answer(allocation.id, choice, reason);
      const order = next.allocations.find((item) => item.id === allocation.id)?.transactionCode;
      if (choice === "CONFIRM" && order) {
        toast.success(t("buyer.auctionDetail.orderCreated"));
        navigate(`/buyer/transactions/${order}`);
        return;
      }
      toast.success(choice === "DECLINE" ? t("buyer.auctionDetail.declineSent") : t("buyer.auctionDetail.orderCreated"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    }
    await reload();
    setBusy(false);
  };

  return (
    <SectionCard tone="leaf" title={t("buyer.auctionDetail.youWereSelected")} action={allocation.due ? <Countdown seconds until={Date.parse(allocation.due)} /> : undefined}>
      <div className="flex flex-col gap-4">
        <DetailList columns={1} items={facts} />
        {bid && bid.quantity !== allocation.quantity && (
          <p className="text-sm text-muted-foreground">{t("buyer.auctionDetail.youBidFor", { quantity: units.text("weight", bid.quantity) })}</p>
        )}
        <p className="text-sm text-muted-foreground">{t("buyer.auctionDetail.answerHint")}</p>
        <ConfirmDialog
          trigger={<Button disabled={busy || !verified}>{t("buyer.auctionDetail.confirmPurchase")}</Button>}
          title={t("buyer.auctionDetail.confirmThisPurchase")}
          description={t("buyer.common.onceConfirmCannotChangeAnswer")}
          confirmLabel={t("buyer.auctionDetail.confirmPurchase")}
          facts={[...facts, [t("buyer.auctionDetail.deliveryPlace"), view.deliveryLocation]]}
          onConfirm={() => void answer("CONFIRM")}
        />
        <ReasonDialog
          reader={t("buyer.auctionDetail.sellerReader")}
          trigger={<Button variant="outline" disabled={busy || !verified}>{t("common.decline")}</Button>}
          title={t("buyer.auctionDetail.declineThisResult")}
          description={t("buyer.auctionDetail.goesBackMayChooseAnotherBid", { quantity: units.text("weight", allocation.quantity), supplier: view.supplierName })}
          confirmLabel={t("buyer.auctionDetail.declineResult")}
          danger
          onConfirm={(reason) => void answer("DECLINE", reason)}
        />
      </div>
    </SectionCard>
  );
}

/** What is left to show when there is nothing to do: the buyer's bid and why the auction takes no more. */
function Standing({ view, status, bid, allocation }: { view: AuctionView; status: AuctionView["status"]; bid?: BidView; allocation?: AuctionAllocationView }) {
  const units = useUnits();
  const note =
    status === "SCHEDULED"
      ? opensAt(view.startAt)
      : status === "ENDED"
        ? t("buyer.auctionDetail.biddingEndedSupplierChoosingBids")
        : t("buyer.auctionDetail.auctionNoLongerTakesBids");
  return (
    <SectionCard title={t("common.yourBid")}>
      <div className="flex flex-col gap-3">
        {bid ? (
          <>
            <div>
              <StatusBadge group="bid" code={bid.status} />
            </div>
            <p className="tabular font-medium">
              {units.text("price", bid.price)} × {units.text("weight", bid.quantity)}
            </p>
          </>
        ) : (
          <p className="text-muted-foreground">{t("buyer.auctionDetail.noBidFromYou")}</p>
        )}
        <p className="text-muted-foreground">{note}</p>
        {view.cancelReason && <p className="text-muted-foreground">{dataLabel(view.cancelReason)}</p>}
        {allocation?.transactionCode && (
          <Button variant="outline" asChild>
            <Link to={`/buyer/transactions/${allocation.transactionCode}`}>{t("buyer.transactions.openOrder")}</Link>
          </Button>
        )}
      </div>
    </SectionCard>
  );
}

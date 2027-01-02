// BUY-06: auctions suppliers opened on their lots, and the ones this buyer has bid on. A buyer sees the highest
// price and the number of bidders, never who bid.
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ProductCell } from "@/components/farmora/crop-art";
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table";
import { EmptyState, ListSkeleton, LoadError, Notice } from "@/components/farmora/display";
import { FilterBar } from "@/components/farmora/filter-bar";
import { optionsOf, useFilters } from "@/components/farmora/use-filters";
import { PageHeader } from "@/components/farmora/page-header";
import { Countdown } from "@/components/farmora/progress-steps";
import { StatusBadge, ToneBadge } from "@/components/farmora/status-badge";
import { OriginBadge } from "@/components/farmora/trust-labels";
import { UnitSwitch } from "@/components/farmora/unit-switch";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { buyerAuctionApi, myBid, pendingAllocation, type AuctionAllocationView, type AuctionView, type BidView } from "@/lib/auction/api";
import { useUnits } from "@/lib/units";
import { useResource } from "@/lib/verification/api";
import { dataLabel, t } from "@/i18n";
import { auctionGrade, auctionProduce, opensAt, shownStatus } from "./model/auctionText";
import { PartyLink } from "@/components/parties/PartyLink";

type Row = { auction: AuctionView; produce: string; bid?: BidView; pending?: AuctionAllocationView; allocation?: AuctionAllocationView };
type Sort = "ending" | "price" | "bidders";

const ORDER: Record<Sort, (a: Row, b: Row) => number> = {
  // Running auctions by closing time, then the ones not open yet.
  ending: (a, b) => Number(a.auction.status !== "ACTIVE") - Number(b.auction.status !== "ACTIVE") || Date.parse(a.auction.endAt) - Date.parse(b.auction.endAt),
  price: (a, b) => a.auction.startingPrice - b.auction.startingPrice,
  bidders: (a, b) => b.auction.bidders - a.auction.bidders,
};

const pathOf = (row: Row) => `/buyer/auctions/${row.auction.code}`;

function AuctionCard({ row }: { row: Row }) {
  const units = useUnits();
  const { auction, bid } = row;
  const active = auction.status === "ACTIVE";
  const grade = auctionGrade(auction);
  const highest = auction.highestPrice;
  return (
    <article className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-border">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-normal">
          <Link to={pathOf(row)} className="block rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <ProductCell name={row.produce} sub={[auction.code, grade].filter(Boolean).join(" · ")} />
          </Link>
        </h3>
        {active ? <Countdown seconds until={Date.parse(auction.endAt)} /> : <ToneBadge tone="info">{opensAt(auction.startAt)}</ToneBadge>}
      </div>
      <div className="text-sm">
        <p>
          <PartyLink userId={auction.supplierId} name={auction.supplierName} />
          {auction.province && ` · ${dataLabel(auction.province)}`}
        </p>
        <p className="tabular text-muted-foreground">{t("buyer.auctions.quantityFrom", { quantity: units.text("weight", auction.quantity), minimum: units.text("weight", auction.minimumBidQuantity) })}</p>
      </div>
      <div>
        <OriginBadge checked={auction.originChecked} />
      </div>
      <div className="rounded-lg bg-muted p-3">
        <p className="text-sm text-muted-foreground">{!active ? t("common.startingPrice") : highest === null ? t("buyer.auctions.noBidsYet") : t("buyer.auctions.highestPrice")}</p>
        <p className="tabular text-2xl font-semibold text-primary">{units.text("price", active && highest !== null ? highest : auction.startingPrice)}</p>
        <p className="tabular text-sm text-muted-foreground">
          {active ? t("buyer.auctions.biddersAndStart", { count: auction.bidders, price: units.text("price", auction.startingPrice) }) : t("buyer.auctions.biddingNotOpen")}
        </p>
      </div>
      {bid && bid.status !== "WITHDRAWN" && <p className="tabular text-sm">{t("buyer.auctions.yourBidValue", { price: units.text("price", bid.price), quantity: units.text("weight", bid.quantity) })}</p>}
      <Button className="mt-auto" variant={active && (!bid || bid.status === "WITHDRAWN") ? "default" : "outline"} asChild>
        <Link to={pathOf(row)}>{!active ? t("buyer.auctions.viewAuction") : bid?.status === "SUBMITTED" ? t("buyer.auctions.updateBid") : t("buyer.auctions.placeBid")}</Link>
      </Button>
    </article>
  );
}

function MyAuctions({ rows }: { rows: Row[] }) {
  const units = useUnits();
  const columns: Column<Row>[] = [
    { key: "auction", header: t("common.auction"), mobile: "title", cell: (row) => <ProductCell name={row.produce} sub={`${row.auction.code} · ${row.auction.supplierName}`} /> },
    { key: "mine", header: t("buyer.auctions.myPrice"), align: "right", sort: (row) => row.bid!.price, cell: (row) => <span className="tabular">{units.text("price", row.bid!.price)}</span> },
    {
      key: "highest",
      header: t("buyer.auctions.highestPrice"),
      align: "right",
      sort: (row) => row.auction.highestPrice ?? 0,
      cell: (row) => <span className="tabular">{row.auction.highestPrice === null ? "—" : units.text("price", row.auction.highestPrice)}</span>,
    },
    {
      key: "quantity",
      header: t("common.weight"),
      align: "right",
      cell: (row) =>
        row.allocation ? (
          <CellPair main={units.text("weight", row.allocation.quantity)} sub={t("buyer.auctions.quantitySelected")} />
        ) : (
          <CellPair main={units.text("weight", row.bid!.quantity)} sub={t("buyer.auctions.quantityBid")} />
        ),
    },
    {
      key: "status",
      header: t("common.status"),
      mobile: "corner",
      cell: (row) =>
        row.bid!.status === "SUBMITTED" && shownStatus(row.auction) !== "ACTIVE" ? <StatusBadge group="auction" code={shownStatus(row.auction)} /> : <StatusBadge group="bid" code={row.bid!.status} />,
    },
    {
      key: "action",
      header: t("common.action"),
      mobile: "action",
      align: "right",
      cell: (row) => (
        <Button size="sm" variant={row.pending ? "default" : "outline"} className="relative z-10" asChild>
          {row.allocation?.transactionCode ? (
            <Link to={`/buyer/transactions/${row.allocation.transactionCode}`}>{t("buyer.transactions.openOrder")}</Link>
          ) : (
            <Link to={pathOf(row)}>
              {row.pending ? t("buyer.auctionDetail.confirmPurchase") : row.bid!.status === "SUBMITTED" && shownStatus(row.auction) === "ACTIVE" ? t("buyer.auctions.updateBid") : t("common.view")}
            </Link>
          )}
        </Button>
      ),
    },
  ];
  return <DataTable caption={t("buyer.auctions.mine")} columns={columns} rows={rows} rowKey={(row) => row.auction.code} rowHref={pathOf} />;
}

export default function AuctionsPage() {
  const bundle = useResource(() => buyerAuctionApi.list());
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "mine" ? "mine" : "open";
  const [sort, setSort] = useState<Sort>("ending");

  const rows: Row[] = (bundle.data?.auctions ?? []).map((auction) => ({
    auction,
    produce: auctionProduce(auction),
    bid: myBid(bundle.data!.bids, auction.code),
    pending: pendingAllocation(bundle.data!.allocations, auction.code),
    allocation: bundle.data!.allocations.find((item) => item.auctionCode === auction.code),
  }));
  const open = rows.filter((row) => ["ACTIVE", "SCHEDULED"].includes(shownStatus(row.auction))).sort(ORDER[sort]);
  // Results waiting for an answer first, then live bids, then the rest.
  const mine = rows
    .filter((row) => row.bid)
    .sort((a, b) => Number(!!b.pending) - Number(!!a.pending) || Number(b.auction.status === "ACTIVE") - Number(a.auction.status === "ACTIVE") || Date.parse(b.auction.endAt) - Date.parse(a.auction.endAt));
  const waiting = rows.filter((row) => row.pending).length;
  const filter = useFilters(tab === "mine" ? mine : open, (row) => `${row.auction.code} ${row.produce} ${row.auction.supplierName}`, [
    { key: "product", label: t("common.product"), options: optionsOf(rows, (row) => row.produce) },
    { key: "province", label: t("buyer.auctions.province"), options: optionsOf(rows.filter((row) => row.auction.province), (row) => dataLabel(row.auction.province ?? "")) },
  ]);

  return (
    <main className="ph-main pb-8">
      <PageHeader title={t("buyer.auctions.title")} accent={t("buyer.auctions.titleAccent")} description={t("buyer.auctions.description")} />
      {bundle.error && !bundle.data ? (
        <LoadError onRetry={() => void bundle.reload()} />
      ) : !bundle.data ? (
        <ListSkeleton />
      ) : (
        <div className="flex flex-col gap-4">
          {waiting > 0 && tab === "open" && (
            <Notice tone="warning" title={t("buyer.auctions.resultsWaiting", { count: waiting })} action={<Button variant="outline" size="sm" onClick={() => setParams({ tab: "mine" }, { replace: true })}>{t("common.view")}</Button>}>
              {t("buyer.auctions.resultsWaitingHint")}
            </Notice>
          )}
          <Tabs value={tab} onValueChange={(next) => setParams(next === "mine" ? { tab: next } : {}, { replace: true })}>
            <TabsList className="max-sm:w-full">
              <TabsTrigger value="open">{t("buyer.auctions.openTab", { count: open.length })}</TabsTrigger>
              <TabsTrigger value="mine">{t("buyer.auctions.mineTab", { count: mine.length })}</TabsTrigger>
            </TabsList>
          </Tabs>
          {(tab === "mine" ? mine : open).length === 0 ? (
            <EmptyState
              title={tab === "mine" ? t("buyer.auctions.noneMine") : t("buyer.auctions.noneOpen")}
              description={tab === "mine" ? t("buyer.auctions.noneMineHint") : t("buyer.auctions.noneOpenHint")}
              action={
                <Button variant="outline" asChild>
                  <Link to="/buyer/market">{t("buyer.transactions.openMarket")}</Link>
                </Button>
              }
            />
          ) : (
            <div>
              <FilterBar
                {...filter.bar}
                placeholder={t("buyer.auctions.searchPlaceholder")}
                noun={t("buyer.auctions.noun")}
                tools={
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {tab === "open" && (
                      <Select value={sort} onValueChange={(next) => setSort(next as Sort)}>
                        <SelectTrigger aria-label={t("common.sort")}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ending">{t("buyer.auctions.endingSoonest")}</SelectItem>
                          <SelectItem value="price">{t("buyer.auctions.lowestStartingPrice")}</SelectItem>
                          <SelectItem value="bidders">{t("buyer.auctions.mostBidders")}</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                    <UnitSwitch />
                  </div>
                }
              />
              {filter.rows.length === 0 ? (
                <EmptyState title={t("buyer.auctions.noneMatching")} description={t("buyer.auctions.noneMatchingHint")} />
              ) : tab === "mine" ? (
                <MyAuctions rows={filter.rows} />
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {filter.rows.map((row) => (
                    <li key={row.auction.code} className="grid">
                      <AuctionCard row={row} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </main>
  );
}

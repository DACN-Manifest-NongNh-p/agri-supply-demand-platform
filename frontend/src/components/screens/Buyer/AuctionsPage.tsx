// B3.2 Supplier-led auctions from the buyer's side: find open and scheduled auctions (FR-B3.2-10),
// follow your bids, and confirm results the supplier allocated to you.
import { Gavel, Users } from "lucide-react";
import { AuctionDemo } from "../LandingPage/sections/Demos";
import { useNow } from "@/components/orders/useNow";
import { Link, useSearchParams } from "react-router-dom";
import { bidFor, participantCount } from "./model/auctions";
import { zoneLabel } from "./model/catalog";
import { pendingActions, useBuyerData } from "./model/store";
import { formatClock } from "./model/time";
import type { Auction } from "./model/types";
import { PageHead, Tabs } from "./ui/parts";
import { AuctionCard } from "./sections/AuctionCard";
import { BidCard, BidSummary } from "./sections/BidCard";
import { Deal, useMarketPrice } from "./sections/Deal";
import { kg, perKg } from "./ui/format";
import { dataLabel, t } from "@/i18n";

type Tab = "open" | "mine";
type Sort = "ending" | "price" | "bidders";

/** The auctions closing first, as a light strip of compact tiles with a live clock. */
function EndingSoon({ auctions }: { auctions: Auction[] }) {
  const now = useNow(1000);
  const market = useMarketPrice();
  const { bids } = useBuyerData();
  if (auctions.length === 0) return null;
  return (
    <section className="at-soon" aria-labelledby="ending-title">
      <h2 id="ending-title">
        <span className="at-live" aria-hidden="true" /> {t("buyer.auctions.endingSoon")}
      </h2>
      <ol className="at-soon-list">
        {auctions.map((auction) => {
          const left = auction.endTime - now;
          const share = Math.max(0, Math.min(1, left / (auction.endTime - auction.startTime)));
          const hot = left < 3_600_000;
          return (
            <li key={auction.code}>
              <Link to={`/buyer/auctions/${auction.code}`} className={hot ? "at-soon-item is-hot" : "at-soon-item"}>
                <span className="at-soon-main">
                  <strong>
                    {dataLabel(auction.crop)} <small>{kg(auction.quantity)}</small>
                  </strong>
                  <span>
                    {perKg(auction.startingPrice)} <Deal start={auction.startingPrice} market={market(auction)} />
                  </span>
                  <small className="at-soon-people">
                    <Users size={12} aria-hidden="true" /> {t("buyer.auctions.auctionBidding", { auction: participantCount(auction, bids) })}
                  </small>
                </span>
                <span className="at-soon-clock">{formatClock(left)}</span>
                <span className="at-soon-bar" aria-hidden="true">
                  <i style={{ width: `${share * 100}%` }} />
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function AuctionsPage() {
  const data = useBuyerData();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") === "mine" ? "mine" : "open") as Tab;
  const crop = params.get("crop") ?? "";
  const zone = params.get("zone") ?? "";
  const sort = (params.get("sort") === "price" ? "price" : params.get("sort") === "bidders" ? "bidders" : "ending") as Sort;
  const pending = pendingActions(data);
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const bidOn = new Set(data.bids.filter((bid) => bid.status !== "WITHDRAWN" || data.auctions.find((item) => item.code === bid.auctionCode)?.status === "ACTIVE").map((bid) => bid.auctionCode));
  const open = data.auctions
    .filter((auction) => (auction.status === "ACTIVE" || auction.status === "SCHEDULED") && (!crop || auction.crop === crop) && (!zone || auction.zone === zone))
    .sort((a, b) =>
      sort === "price"
        ? a.startingPrice - b.startingPrice
        : sort === "bidders"
          ? participantCount(b, data.bids) - participantCount(a, data.bids)
          : (a.status === "ACTIVE" ? a.endTime : a.startTime + 1e13) - (b.status === "ACTIVE" ? b.endTime : b.startTime + 1e13),
    );
  // Each auction the buyer bid on, with its bid. Waiting-for-you results first, then live bids, then the rest, newest first.
  const mine = data.auctions
    .filter((auction) => bidOn.has(auction.code))
    .flatMap((auction) => {
      const bid = bidFor(auction, data.bids);
      return bid ? [{ auction, bid }] : [];
    })
    .sort((a, b) => {
      const rank = ({ auction, bid }: { auction: Auction; bid: (typeof data.bids)[number] }) =>
        data.auctionAllocations.some((item) => item.bidCode === bid.code && item.status === "PENDING_CONFIRMATION") ? 0 : auction.status === "ACTIVE" ? 1 : 2;
      return rank(a) - rank(b) || (b.auction.endedAt ?? b.auction.endTime) - (a.auction.endedAt ?? a.auction.endTime);
    });
  const zones = [...new Set(data.auctions.map((auction) => auction.zone))];

  return (
    <main className="ph-main bf-page bf-auction-market">
      <PageHead
        icon={Gavel}
        title={t("buyer.auctions.supplierAuctions")}
        summary={t("buyer.auctions.bidLotsSuppliersPutUpAuction")}
        demo={<AuctionDemo />}
        help={t("buyer.auctions.eachAuctionStartingPriceMinimumQuantity")}
      />

      {tab === "open" && !crop && !zone && (
        <EndingSoon auctions={data.auctions.filter((auction) => auction.status === "ACTIVE").sort((a, b) => a.endTime - b.endTime).slice(0, 3)} />
      )}

      <section className="ph-card bo-panel">
        <Tabs
          panel
          label={t("buyer.common.show")}
          value={tab}
          onChange={(id) => update("tab", id === "open" ? "" : id)}
          tabs={[
            { id: "open", label: t("buyer.auctions.openUpcoming"), count: open.length },
            { id: "mine", label: t("buyer.auctions.myBids"), count: pending.auctionResults.length || mine.length, alert: pending.auctionResults.length > 0 },
          ]}
        />

        {tab === "open" && (
          <div className="bf-toolbar">
            <div className="bf-chips" role="group" aria-label={t("common.product")}>
              <button type="button" className={!crop ? "ph-chip ph-chip--active" : "ph-chip"} onClick={() => update("crop", "")}>
                {t("buyer.auctions.allProducts")}
              </button>
              {[...new Set(data.auctions.map((auction) => auction.crop))].map((name) => (
                <button key={name} type="button" className={crop === name ? "ph-chip ph-chip--active" : "ph-chip"} onClick={() => update("crop", name)}>
                  {dataLabel(name)}
                </button>
              ))}
            </div>
            <div className="bf-toolbar-right">
              <select value={zone} onChange={(event) => update("zone", event.target.value)} aria-label={t("buyer.common.shipsFrom")}>
                <option value="">{t("buyer.auctions.anyRegion")}</option>
                {zones.map((code) => (
                  <option key={code} value={code}>
                    {zoneLabel(code)}
                  </option>
                ))}
              </select>
              <select value={sort} onChange={(event) => update("sort", event.target.value === "ending" ? "" : event.target.value)} aria-label={t("common.sort")}>
                <option value="ending">{t("buyer.auctions.endingSoonest")}</option>
                <option value="price">{t("buyer.auctions.lowestStartingPrice")}</option>
                <option value="bidders">{t("buyer.auctions.mostBidders")}</option>
              </select>
            </div>
          </div>
        )}
        {tab === "open" ? (
          open.length === 0 ? (
            <p className="ph-empty">{t("buyer.auctions.noAuctionOpenScheduledFilter")}</p>
          ) : (
            <ul className="ac-list">
              {open.map((auction) => (
                <AuctionCard key={auction.code} auction={auction} />
              ))}
            </ul>
          )
        ) : mine.length === 0 ? (
          <p className="ph-empty">{t("buyer.auctions.notBidAnyAuctionYet")}</p>
        ) : (
          <>
            <BidSummary items={mine} />
            <ul className="ac-list">
              {mine.map(({ auction, bid }) => (
                <BidCard key={bid.code} auction={auction} bid={bid} />
              ))}
            </ul>
          </>
        )}
      </section>
    </main>
  );
}

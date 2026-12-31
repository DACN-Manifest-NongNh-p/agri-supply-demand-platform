// "My bids": one card per bid with what you offered, how it compares, how the auction is going, the
// result once the supplier has chosen, and the bid's history. Other buyers' bids are sealed, so only
// their number appears.
import type { ReactNode } from "react";
import { ArrowRight, CalendarClock, Gavel, Hourglass, Trophy, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { useNow } from "@/components/orders/useNow";
import { participantCount } from "../model/auctions";
import { AUCTION_ALLOCATION_LABEL, AUCTION_LABEL, BID_LABEL, GRADE_LABEL } from "../model/catalog";
import { useBuyerData } from "../model/store";
import { formatDateTime, formatLeft } from "../model/time";
import type { Actor, Auction, Bid } from "../model/types";
import { kg, perKg, vnd } from "../ui/format";
import { ProductIcon } from "../ui/ProductIcon";
import { Pill } from "../ui/parts";
import { Seller } from "../ui/Seller";
import { AUCTION_ALLOCATION_TONE, AUCTION_TONE, BID_TONE } from "../ui/tones";
import { useMarketPrice } from "./Deal";
import "../styles/AuctionList.css";
import "../styles/BidCard.css";
import { dataLabel, t } from "@/i18n";

const ACTOR: Record<Actor, string> = { BUYER: t("common.you"), SUPPLIER: t("buyer.common.seller"), SYSTEM: t("common.farmora"), COORDINATOR: t("common.coordinator") };

const percent = (value: number, base: number) => ((value - base) / base) * 100;
const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(1)}%`;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="bc-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Totals across the bids, so the page opens with where you stand. */
export function BidSummary({ items }: { items: { auction: Auction; bid: Bid }[] }) {
  const data = useBuyerData();
  const now = useNow(1000);
  const live = items.filter(({ auction, bid }) => auction.status === "ACTIVE" && bid.status === "SUBMITTED");
  const waiting = data.auctionAllocations.filter((allocation) => allocation.status === "PENDING_CONFIRMATION");
  const won = data.auctionAllocations.filter((allocation) => allocation.status === "CONFIRMED");
  const lost = items.filter(({ bid }) => bid.status === "REJECTED" || bid.status === "DECLINED" || bid.status === "EXPIRED");
  const nextDeadline = waiting.length ? Math.min(...waiting.map((allocation) => allocation.deadline)) : undefined;
  const value = (list: { quantity: number; price: number }[]) => list.reduce((sum, item) => sum + item.quantity * item.price, 0);

  return (
    <ul className="bc-summary" aria-label={t("buyer.bidCard.bidTotals")}>
      <li>
        <small>{t("buyer.bidCard.liveBids")}</small>
        <strong>{live.length}</strong>
        <span>{live.length ? t("buyer.bidCard.liveOffered", { live: vnd(value(live.map(({ bid }) => bid))) }) : t("buyer.bidCard.noneOpen")}</span>
      </li>
      <li className={waiting.length ? "is-alert" : undefined}>
        <small>{t("buyer.common.waitingForYou")}</small>
        <strong>{waiting.length}</strong>
        <span>{nextDeadline ? t("buyer.bidCard.confirmIn", { nextDeadline: formatLeft(nextDeadline - now) }) : t("buyer.bidCard.nothingToConfirm")}</span>
      </li>
      <li>
        <small>{t("buyer.bidCard.wonAndConfirmed")}</small>
        <strong>{won.length}</strong>
        <span>{won.length ? t("buyer.bidCard.wonSecured", { won: vnd(value(won.map((allocation) => ({ quantity: allocation.quantity, price: allocation.acceptedPrice })))) }) : "—"}</span>
      </li>
      <li>
        <small>{t("common.notSelected")}</small>
        <strong>{lost.length}</strong>
        <span>{lost.length ? t("buyer.bidCard.betterLuckNextOne") : "—"}</span>
      </li>
    </ul>
  );
}

/** What happened with the bid, in words and numbers. */
function Result({ auction, bid }: { auction: Auction; bid: Bid }) {
  const data = useBuyerData();
  const now = useNow(1000);
  const allocation = data.auctionAllocations.find((item) => item.bidCode === bid.code);

  if (allocation) {
    const partial = allocation.quantity < bid.quantity;
    return (
      <>
        <p className="bc-big">
          {t("buyer.common.quantityAtAcceptedPrice", { quantity: kg(allocation.quantity), acceptedPrice: perKg(allocation.acceptedPrice) })}
        </p>
        <p className="bc-sub">
          {vnd(allocation.quantity * allocation.acceptedPrice)}
          {partial && t("buyer.bidCard.ofTheYouBid", { quantity: kg(allocation.quantity), bidQuantity: kg(bid.quantity) })}
        </p>
        <Pill tone={AUCTION_ALLOCATION_TONE[allocation.status]}>{AUCTION_ALLOCATION_LABEL[allocation.status]}</Pill>
        {allocation.status === "PENDING_CONFIRMATION" && (
          <p className="bc-note is-alert">
            <Hourglass size={13} aria-hidden="true" /> {t("buyer.bidCard.confirmWithinQuantityGoesBackSeller", { deadline: formatLeft(allocation.deadline - now) })}
          </p>
        )}
        {allocation.respondedAt && <p className="bc-note">{t("buyer.bidCard.answeredRespondedAt", { respondedAt: formatDateTime(allocation.respondedAt) })}</p>}
        {allocation.declineReason && <p className="bc-note">{t("buyer.bidCard.reasonDeclineReason", { declineReason: allocation.declineReason })}</p>}
      </>
    );
  }
  if (bid.status === "WITHDRAWN") return <p className="bc-sub">{t("buyer.bidCard.youWithdrewThisBid", { nextStep: auction.status === "ACTIVE" ? t("buyer.bidCard.bidAgainUntilAuctionEnds") : "." })}</p>;
  if (bid.status === "REJECTED") return <p className="bc-sub">{t("buyer.bidCard.sellerChoseOtherBidsNothingOwed")}</p>;
  if (auction.status === "ACTIVE") {
    return (
      <>
        <p className="bc-big">{t("buyer.bidCard.inTheRunning")}</p>
        <p className="bc-sub">{t("buyer.bidCard.sellerChoosesAfterAuctionClosesUntil", { endTime: formatLeft(auction.endTime - now) })}</p>
      </>
    );
  }
  if (auction.status === "SCHEDULED") return <p className="bc-sub">{t("buyer.common.biddingOpens", { startTime: formatDateTime(auction.startTime) })}</p>;
  return <p className="bc-sub">{t("buyer.bidCard.auctionClosedSellerChoosingBids")}</p>;
}

export function BidCard({ auction, bid }: { auction: Auction; bid: Bid }) {
  const data = useBuyerData();
  const market = useMarketPrice()(auction);
  const allocation = data.auctionAllocations.find((item) => item.bidCode === bid.code);
  const bidders = participantCount(auction, data.bids);
  const toStart = percent(bid.price, auction.startingPrice);
  const toMarket = market ? percent(bid.price, market) : undefined;
  const active = auction.status === "ACTIVE";
  const pending = allocation?.status === "PENDING_CONFIRMATION";
  const to = `/buyer/auctions/${auction.code}`;
  const cta = pending ? t("common.confirm") : active ? (bid.status === "SUBMITTED" ? t("buyer.common.changeBid") : t("buyer.bidCard.bidAgain")) : t("common.view");

  return (
    <li className={pending ? "ac-card bc-card is-won" : "ac-card bc-card"}>
      <header className="ac-head">
        <ProductIcon crop={auction.crop} size={44} />
        <div className="ac-title">
          <h3>
            <Link to={to}>{auction.name}</Link>
          </h3>
          <p>
            {dataLabel(auction.crop)} · {dataLabel(auction.variety)} · {GRADE_LABEL[auction.grade]}
            <span className="ac-code">{auction.code}</span>
            <span className="ac-code">{bid.code}</span>
          </p>
        </div>
        <div className="bc-status">
          <Pill tone={BID_TONE[bid.status]}>{BID_LABEL[bid.status]}</Pill>
          <Pill tone={AUCTION_TONE[auction.status]}>
            <Gavel size={11} aria-hidden="true" /> {AUCTION_LABEL[auction.status]}
          </Pill>
        </div>
      </header>

      <div className="ac-body">
        <section aria-label={t("common.yourBid")}>
          <h4>{t("common.yourBid")}</h4>
          <p className="bc-big">
            {perKg(bid.price)} <small>× {kg(bid.quantity)}</small>
          </p>
          <p className="bc-sub">{t("buyer.bidCard.allChosen", { price: vnd(bid.price * bid.quantity) })}</p>
          <dl>
            <Row label={t("buyer.common.againstStart")}>
              {signed(toStart)} <small>{t("buyer.common.startStartingPrice", { startingPrice: perKg(auction.startingPrice) })}</small>
            </Row>
            {toMarket !== undefined && <Row label={t("buyer.bidCard.againstMarket")}>{signed(toMarket)}</Row>}
            <Row label={t("buyer.bidCard.shareOfLot")}>
              {Math.round((bid.quantity / auction.quantity) * 100)}% <small>{t("buyer.common.ofQuantity", { quantity: kg(auction.quantity) })}</small>
            </Row>
            <Row label={t("buyer.bidCard.sent")}>{formatDateTime(bid.submittedAt)}</Row>
            {bid.deliveryPreference && <Row label={t("buyer.bidCard.deliveryWish")}>{bid.deliveryPreference}</Row>}
            {bid.conditions && <Row label={t("buyer.bidCard.yourTerms")}>{bid.conditions}</Row>}
          </dl>
        </section>

        <section aria-label={t("common.auction")}>
          <h4>{t("common.auction")}</h4>
          <dl>
            <Row label={t("buyer.common.takingPart")}>
              <span className="ac-people">
                <Users size={14} aria-hidden="true" /> {t("buyer.bidCard.youAndOtherBuyers", { count: Math.max(0, bidders - 1), pluralSuffix: bidders === 2 ? "" : "s" })}
              </span>
            </Row>
            <Row label={t("buyer.common.runs")}>
              <span className="bc-when">
                <CalendarClock size={13} aria-hidden="true" />
                {formatDateTime(auction.startTime)} → {formatDateTime(auction.endTime)}
              </span>
            </Row>
            {auction.endReason && <Row label={t("common.ended")}>{dataLabel(auction.endReason)}</Row>}
            <Row label={t("common.delivery")}>
              {auction.deliveryLocation}
              {auction.deliveryTerms && <small className="ac-block">{auction.deliveryTerms}</small>}
            </Row>
          </dl>
          <div className="bc-seller">
            <Seller name={auction.supplier} />
          </div>
        </section>

        <section aria-label={t("common.result")}>
          <h4>{allocation ? t("common.result") : t("buyer.bidCard.whereItStands")}</h4>
          <Result auction={auction} bid={bid} />
        </section>
      </div>

      <details className="bc-history">
        <summary>{t("buyer.bidCard.bidHistory", { history: bid.history.length })}</summary>
        <ol>
          {[...bid.history].reverse().map((entry, index) => (
            <li key={`${entry.at}-${index}`}>
              <time>{formatDateTime(entry.at)}</time>
              <span>
                <strong>{ACTOR[entry.by]}</strong> · {dataLabel(entry.action)}
                {entry.note && <small>{entry.note}</small>}
              </span>
            </li>
          ))}
        </ol>
      </details>

      <footer className="ac-foot">
        <span className={allocation?.status === "CONFIRMED" ? "ac-won" : "ac-none"}>
          {allocation?.status === "CONFIRMED" ? (
            <>
              <Trophy size={14} aria-hidden="true" /> {t("buyer.bidCard.wonQuantity", { quantity: vnd(allocation.quantity * allocation.acceptedPrice) })}
            </>
          ) : (
            t("buyer.bidCard.bidCode", { code: bid.code })
          )}
        </span>
        <Link to={to} className={cta === "View" ? "ph-btn" : "ph-btn ph-btn--primary"}>
          {cta} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </footer>
    </li>
  );
}

// One supplier auction as a card: the product being sold, the auction's terms and how many buyers are
// taking part, and the seller, with the signed-in buyer's own bid at the foot. Other buyers' bids are
// sealed, so only their number is shown.
import type { ReactNode } from "react";
import { ArrowRight, BadgeCheck, Trophy, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { useNow } from "@/components/orders/useNow";
import { useParty } from "@/lib/parties";
import { producerProfile } from "../data/producers";
import { ownBid, participantCount } from "../model/auctions";
import { AUCTION_LABEL, BID_LABEL, GRADE_LABEL, zoneLabel } from "../model/catalog";
import { useBuyerData } from "../model/store";
import { formatClock, formatDateRange, formatDateTime, formatLeft } from "../model/time";
import type { Auction } from "../model/types";
import { kg, perKg, vnd } from "../ui/format";
import { ProductIcon } from "../ui/ProductIcon";
import { Pill } from "../ui/parts";
import { Seller } from "../ui/Seller";
import { AUCTION_TONE, BID_TONE } from "../ui/tones";
import { Deal, useMarketPrice } from "./Deal";
import "../styles/AuctionList.css";
import { dataLabel, t } from "@/i18n";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="ac-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Where the auction is in its life: a live clock, an opening time, or how it ended. */
function Timing({ auction }: { auction: Auction }) {
  const now = useNow(1000);
  const left = auction.endTime - now;
  if (auction.status === "ACTIVE") {
    const soon = left < 3_600_000;
    const share = Math.max(0, Math.min(1, left / (auction.endTime - auction.startTime)));
    return (
      <div className="ac-timing">
        <strong className={soon ? "ac-clock is-soon" : "ac-clock"}>{soon ? formatClock(left) : t("buyer.auctionCard.left", { left: formatLeft(left) })}</strong>
        <span className={soon ? "ac-drain is-soon" : "ac-drain"} aria-hidden="true">
          <i style={{ width: `${share * 100}%` }} />
        </span>
        <small>{t("buyer.auctionCard.closesEndTime", { endTime: formatDateTime(auction.endTime) })}</small>
      </div>
    );
  }
  if (auction.status === "SCHEDULED") {
    return (
      <div className="ac-timing">
        <strong className="ac-clock is-later">{t("buyer.auctionCard.opensIn", { startTime: formatLeft(auction.startTime - now) })}</strong>
        <small>{formatDateTime(auction.startTime)}</small>
      </div>
    );
  }
  return (
    <div className="ac-timing">
      <Pill tone={AUCTION_TONE[auction.status]}>{AUCTION_LABEL[auction.status]}</Pill>
      <small>{t("buyer.auctionCard.endedEndedAt", { endedAt: formatDateTime(auction.endedAt ?? auction.endTime) })}</small>
    </div>
  );
}

export function AuctionCard({ auction }: { auction: Auction }) {
  const data = useBuyerData();
  const market = useMarketPrice()(auction);
  const seller = useParty(auction.supplier);
  const track = producerProfile(auction.supplier);
  const lot = data.lots.find((item) => item.code === auction.lotCode);
  const bid = ownBid(auction, data.bids);
  const allocation = data.auctionAllocations.find((item) => item.auctionCode === auction.code && item.status === "PENDING_CONFIRMATION");
  const bidders = participantCount(auction, data.bids);
  const active = auction.status === "ACTIVE";
  const to = `/buyer/auctions/${auction.code}`;
  const cta = allocation ? t("common.confirm") : active ? (bid?.status === "SUBMITTED" ? t("buyer.common.changeBid") : t("buyer.auctionCard.bidNow")) : t("common.view");
  const verified = lot?.qualityEvidence === "DOCUMENT_VERIFIED";

  return (
    <li className={allocation ? "ac-card is-won" : "ac-card"}>
      <header className="ac-head">
        <ProductIcon crop={auction.crop} size={44} />
        <div className="ac-title">
          <h3>
            <Link to={to}>{auction.name}</Link>
          </h3>
          <p>
            {dataLabel(auction.crop)} · {dataLabel(auction.variety)} · {GRADE_LABEL[auction.grade]}
            <span className="ac-code">{auction.code}</span>
          </p>
        </div>
        <Timing auction={auction} />
      </header>

      {auction.description && <p className="ac-note">{auction.description}</p>}

      <div className="ac-body">
        <section aria-label={t("common.product")}>
          <h4>{t("common.product")}</h4>
          <dl>
            <Fact label={t("common.quality")}>
              {verified ? (
                <span className="ac-ok">
                  <BadgeCheck size={14} aria-hidden="true" /> {t("buyer.auctionCard.documentsVerified")}
                </span>
              ) : (
                t("buyer.common.selfDeclared")
              )}
            </Fact>
            <Fact label={t("common.certifications")}>
              {lot?.certifications.length ? (
                <span className="ac-chips">
                  {lot.certifications.map((cert) => (
                    <span key={cert}>{dataLabel(cert)}</span>
                  ))}
                </span>
              ) : (
                t("buyer.common.noneDeclared")
              )}
            </Fact>
            <Fact label={t("common.origin")}>{lot ? `${lot.region}` : zoneLabel(auction.zone)}</Fact>
            {lot && <Fact label={t("buyer.common.freshWindow")}>{formatDateRange(lot.availableFrom, lot.availableUntil)}</Fact>}
            {lot && (
              <Fact label={t("common.lot")}>
                {t("buyer.auctionCard.leftOf", { available: kg(lot.available), quantity: kg(lot.quantity) })}
              </Fact>
            )}
            {lot?.puc && <Fact label={t("buyer.common.growingAreaId")}>{lot.puc}</Fact>}
          </dl>
        </section>

        <section aria-label={t("common.auction")}>
          <h4>{t("common.auction")}</h4>
          <dl>
            <Fact label={t("common.startingPrice")}>
              <strong>{perKg(auction.startingPrice)}</strong> <Deal start={auction.startingPrice} market={market} />
            </Fact>
            <Fact label={t("common.quantity")}>
              {kg(auction.quantity)} <small>{t("buyer.auctionCard.minBid", { minBidQuantity: kg(auction.minBidQuantity) })}</small>
            </Fact>
            <Fact label={t("buyer.auctionCard.valueAtStart")}>{vnd(auction.quantity * auction.startingPrice)}</Fact>
            <Fact label={t("buyer.common.takingPart")}>
              <span className={bidders ? "ac-people" : "ac-people is-none"}>
                <Users size={14} aria-hidden="true" />
                {bidders === 0 ? (auction.status === "SCHEDULED" ? t("buyer.auctionCard.notOpenYet") : t("buyer.auctionCard.noBidsYet")) : t("buyer.auctionCard.biddersBuyerActivity", { bidders, pluralSuffix: bidders === 1 ? "" : "s", activity: active ? t("buyer.auctionCard.bidding") : t("buyer.auctionCard.bid") })}
              </span>
            </Fact>
            <Fact label={t("buyer.common.runs")}>
              {formatDateTime(auction.startTime)} → {formatDateTime(auction.endTime)}
              <small> · {formatLeft(auction.endTime - auction.startTime)}</small>
            </Fact>
            <Fact label={t("common.delivery")}>
              {auction.deliveryLocation}
              {auction.deliveryTerms && <small className="ac-block">{auction.deliveryTerms}</small>}
            </Fact>
          </dl>
        </section>

        <section aria-label={t("buyer.common.seller")}>
          <h4>{t("buyer.common.seller")}</h4>
          <Seller name={auction.supplier} size={40} />
          <dl className="ac-stats">
            {track ? (
              <>
                <Fact label={t("buyer.auctionCard.ordersDone")}>{track.completedOrders}</Fact>
                <Fact label={t("common.onTime")}>{track.onTimeRate}%</Fact>
                <Fact label={t("buyer.auctionCard.fulfilled")}>{track.fulfilmentRate}%</Fact>
                <Fact label={t("buyer.auctionCard.gradeAsDeclared")}>{track.gradeAccuracy}%</Fact>
                <Fact label={t("buyer.auctionCard.repliesIn")}>~{track.responseHours} h</Fact>
                <Fact label={t("buyer.auctionCard.sellerSince")}>{track.memberSince}</Fact>
              </>
            ) : (
              <>
                <Fact label={t("buyer.auctionCard.ordersDone")}>{seller?.completedOrders ?? 0}</Fact>
                <Fact label={t("buyer.auctionCard.sellerSince")}>{seller?.memberSince ?? "—"}</Fact>
              </>
            )}
          </dl>
        </section>
      </div>

      <footer className="ac-foot">
        <div className="ac-mine">
          {allocation && bid ? (
            <span className="ac-won">
              <Trophy size={14} aria-hidden="true" /> {t("buyer.auctionCard.youWon", { price: perKg(bid.price), quantity: kg(bid.quantity) })}
            </span>
          ) : bid ? (
            <>
              <span>
                {t("common.yourBid")} <strong>{perKg(bid.price)}</strong> × {kg(bid.quantity)}
              </span>
              <Pill tone={BID_TONE[bid.status]}>{BID_LABEL[bid.status]}</Pill>
            </>
          ) : (
            <span className="ac-none">{t("buyer.auctionCard.notBidAuction")}</span>
          )}
        </div>
        <Link to={to} className={cta === "View" ? "ph-btn" : "ph-btn ph-btn--primary"}>
          {cta} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </footer>
    </li>
  );
}

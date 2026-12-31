// One auction (B3.2.3 + B3.2.5): what is offered, the buyer's single bid (price + quantity) with its
// history, and the result to confirm if the supplier selects it. Other buyers' bids are not shown:
// visibility between buyers is still an open question (Q-02), so Farmora shows only your own.
import { useState } from "react";
import { ArrowLeft, FileText, MapPin, Truck } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { PartyLink } from "@/components/parties/PartyLink";
import { AUCTION_ALLOCATION_LABEL, AUCTION_LABEL, BID_LABEL, GRADE_LABEL, zoneLabel } from "./model/catalog";
import { answerAuctionAllocation, submitBid, useBuyerData, withdrawBid } from "./model/store";
import { formatClock, formatDateTime, formatLeft } from "./model/time";
import { useNow } from "@/components/orders/useNow";
import { participantCount } from "./model/auctions";
import { DetailsTabs } from "./sections/AuctionInfo";
import { Deal, useMarketPrice } from "./sections/Deal";
import type { Errors } from "./model/validation";
import { LotEvidence } from "./MarketPage";
import { ConfirmFacts, Field, FormError, GateNote, PageHead, Pill, ReasonDialog, TimeLeft } from "./ui/parts";
import { kg, perKg, useVerified, vnd } from "./ui/format";
import { AUCTION_ALLOCATION_TONE, AUCTION_TONE, BID_TONE } from "./ui/tones";
import "./styles/AuctionDetail.css";
import { dataLabel, t } from "@/i18n";

export default function AuctionDetailPage() {
  const { id } = useParams();
  const data = useBuyerData();
  const verified = useVerified();
  const auction = data.auctions.find((item) => item.code === id);
  const bid = data.bids.find((item) => item.auctionCode === id && item.status !== "WITHDRAWN");
  const withdrawn = data.bids.filter((item) => item.auctionCode === id && item.status === "WITHDRAWN");
  const allocation = data.auctionAllocations.find((item) => item.auctionCode === id && item.bidCode === bid?.code);
  const [price, setPrice] = useState(String(bid?.price ?? auction?.startingPrice ?? ""));
  const [quantity, setQuantity] = useState(String(bid?.quantity ?? auction?.minBidQuantity ?? ""));
  const [preference, setPreference] = useState(bid?.deliveryPreference ?? "");
  const [conditions, setConditions] = useState(bid?.conditions ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [declining, setDeclining] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const now = useNow(1000);
  const market = useMarketPrice();

  if (!auction) {
    return (
      <main className="ph-main">
        <Link to="/buyer/auctions" className="ph-back">
          <ArrowLeft size={16} /> {t("common.auctions")}
        </Link>
        <p className="ph-empty">{t("common.auction")} {id} {t("common.wasNotFound")}</p>
      </main>
    );
  }

  const lot = data.lots.find((item) => item.code === auction.lotCode);
  const transaction = allocation ? data.transactions.find((item) => item.sourceRef === allocation.id) : undefined;
  const bidders = participantCount(auction, data.bids);
  const active = auction.status === "ACTIVE";
  const canBid = active && (!bid || bid.status === "SUBMITTED");
  const value = Number(price) * Number(quantity);

  const send = () => {
    const result = submitBid(auction.code, { price: Number(price), quantity: Number(quantity), deliveryPreference: preference || undefined, conditions: conditions || undefined });
    if (!result.ok) {
      setErrors(result.errors);
      setMessage(null);
      return;
    }
    setErrors({});
    setMessage(bid ? t("buyer.auctionDetail.bidUpdatedSupplierSeesNewPrice") : t("buyer.auctionDetail.bidSubmittedChangeWithdrawUntilAuction"));
  };

  return (
    <main className="ph-main bf-page bf-auction-detail">
      <Link to="/buyer/auctions" className="ph-back">
        <ArrowLeft size={16} /> {t("common.auctions")}
      </Link>
      <PageHead
        eyebrow={t("common.auctionCode", { code: auction.code })}
        title={auction.name}
        summary={
          <>
            <PartyLink name={auction.supplier} role="supplier" /> · {dataLabel(auction.crop)}, {dataLabel(auction.variety)}, {GRADE_LABEL[auction.grade]}
          </>
        }
        actions={<Pill tone={AUCTION_TONE[auction.status]}>{AUCTION_LABEL[auction.status]}</Pill>}
      />

      <div className="bf-columns">
        <div className="bf-col-main">
          <section className="ph-card bf-section of">
            <div className="of-heading">
              <p className="rq-eyebrow">{t("buyer.auctionDetail.whatIsOffered")}</p>
              <h2>{dataLabel(auction.crop)}</h2>
              <p>
                {dataLabel(auction.variety)} <span>·</span> {GRADE_LABEL[auction.grade]}
              </p>
            </div>
            {lot && <LotEvidence lot={lot} />}

            <div className="of-stats">
              <div>
                <small>{t("common.quantity")}</small>
                <strong>{kg(auction.quantity)}</strong>
                <span>{t("buyer.auctionDetail.bidFrom", { minBidQuantity: kg(auction.minBidQuantity) })}</span>
              </div>
              <div>
                <small>{t("common.startingPrice")}</small>
                <strong>{perKg(auction.startingPrice)}</strong>
                <Deal start={auction.startingPrice} market={market(auction)} />
              </div>
              <div>
                <small>{t("buyer.common.takingPart")}</small>
                <strong>{bidders === 0 ? t("buyer.auctionDetail.noOneYet") : t("buyer.auctionDetail.biddersBuyer", { bidders, pluralSuffix: bidders === 1 ? "" : "s" })}</strong>
                <span>{bidders === 0 ? t("buyer.auctionDetail.bidsAreSealed") : active ? t("buyer.auctionDetail.biddingBidsSealed") : t("buyer.auctionDetail.bidBidsWereSealed")}</span>
              </div>
              <div className={active && auction.endTime - now < 3_600_000 ? "of-clock is-hot" : "of-clock"}>
                <small>{active ? t("buyer.auctionDetail.timeLeft") : auction.status === "SCHEDULED" ? t("buyer.auctionDetail.opensIn") : t("common.ended")}</small>
                <strong>
                  {active ? formatClock(auction.endTime - now) : auction.status === "SCHEDULED" ? formatLeft(auction.startTime - now) : formatDateTime(auction.endedAt ?? auction.endTime)}
                </strong>
                {auction.endReason && <span>{dataLabel(auction.endReason)}</span>}
              </div>
            </div>

            <div className="of-timeline">
              <span>
                <small>{t("common.opens")}</small>
                {formatDateTime(auction.startTime)}
              </span>
              <span className="of-track" aria-hidden="true">
                <i style={{ width: `${Math.max(0, Math.min(1, (now - auction.startTime) / (auction.endTime - auction.startTime))) * 100}%` }} />
              </span>
              <span>
                <small>{auction.endedAt ? t("common.ended") : t("buyer.auctionDetail.ends")}</small>
                {formatDateTime(auction.endedAt ?? auction.endTime)}
              </span>
            </div>

            <ul className="of-list">
              <li>
                <Truck size={16} aria-hidden="true" />
                <span>
                  <strong>{auction.deliveryLocation}</strong>
                  {auction.deliveryTerms && <small>{auction.deliveryTerms}</small>}
                </span>
              </li>
              <li>
                <MapPin size={16} aria-hidden="true" />
                <span>
                  <strong>{t("buyer.auctionDetail.shipsFrom", { zone: zoneLabel(auction.zone) })}</strong>
                  <small>
                    {t("common.supplyLot")} <Link to={`/buyer/market/${auction.lotCode}`}>{auction.lotCode}</Link>
                  </small>
                </span>
              </li>
              {auction.additionalConditions && (
                <li>
                  <FileText size={16} aria-hidden="true" />
                  <span>
                    <strong>{t("common.otherConditions")}</strong>
                    <small>{auction.additionalConditions}</small>
                  </span>
                </li>
              )}
            </ul>
          </section>

          {allocation && (
            <section className={allocation.status === "PENDING_CONFIRMATION" ? "ph-card bf-section bf-section--alert" : "ph-card bf-section"}>
              <h2>{t("common.resultForYou")}</h2>
              <p className="bf-big">
                {t("buyer.auctionDetail.quantityAtAcceptedPriceTotal", { quantity: kg(allocation.quantity), acceptedPrice: perKg(allocation.acceptedPrice), total: vnd(allocation.quantity * allocation.acceptedPrice) })}
              </p>
              <dl className="ad-facts ad-result">
                <div className="ad-fact">
                  <dt>{t("buyer.common.againstStart")}</dt>
                  <dd>
                    {allocation.acceptedPrice >= auction.startingPrice ? "+" : "−"}
                    {Math.abs(((allocation.acceptedPrice - auction.startingPrice) / auction.startingPrice) * 100).toFixed(1)}% <small>{t("buyer.common.startStartingPrice", { startingPrice: perKg(auction.startingPrice) })}</small>
                  </dd>
                </div>
                <div className="ad-fact">
                  <dt>{t("buyer.auctionDetail.shareOfAuction")}</dt>
                  <dd>{Math.round((allocation.quantity / auction.quantity) * 100)}% <small>{t("buyer.common.ofQuantity", { quantity: kg(auction.quantity) })}</small></dd>
                </div>
                <div className="ad-fact">
                  <dt>{t("common.delivery")}</dt>
                  <dd>{auction.deliveryLocation}</dd>
                </div>
              </dl>
              <p className="ph-muted">{t("buyer.auctionDetail.supplierChoseBidPriceQuantityFixed", { partialNote: allocation.quantity < (bid?.quantity ?? 0) ? t("buyer.auctionDetail.allocatedPart", { quantity: kg(allocation.quantity), bidQuantity: kg(bid!.quantity) }) : "" })}</p>
              <Pill tone={AUCTION_ALLOCATION_TONE[allocation.status]}>{AUCTION_ALLOCATION_LABEL[allocation.status]}</Pill>
              {allocation.status === "PENDING_CONFIRMATION" && (
                <>
                  <p>
                    {t("buyer.common.confirmWithin")} <TimeLeft until={allocation.deadline} passed={t("buyer.common.deadlinePassed")} />{t("buyer.auctionDetail.declineLetExpireQuantityGoesBack")}
                  </p>
                  <GateNote />
                  <FormError errors={errors} />
                  <div className="bf-actions">
                    <button type="button" className="ph-btn" disabled={!verified} onClick={() => setDeclining(true)}>
                      {t("common.decline")}
                    </button>
                    <button
                      type="button"
                      className="ph-btn ph-btn--primary"
                      disabled={!verified}
                      onClick={() => setConfirming(true)}
                    >
                      {t("buyer.common.confirmResult")}
                    </button>
                  </div>
                </>
              )}
              {allocation.status === "CONFIRMED" &&
                (() => {
                  const transaction = data.transactions.find((item) => item.sourceRef === allocation.id);
                  return transaction ? (
                    <p>
                      <Link to={`/buyer/transactions/${transaction.code}`} className="ph-link-btn">
                        {t("common.transactionCode", { code: transaction.code })}
                      </Link>
                    </p>
                  ) : null;
                })()}
            </section>
          )}

          {allocation && (
            <ReasonDialog
              open={confirming}
              noReason
              title={t("buyer.auctionDetail.confirmFromThisAuction", { quantity: kg(allocation.quantity) })}
              text={t("buyer.common.onceConfirmCannotChangeAnswer")}
              confirmLabel={t("buyer.common.yesConfirm")}
              extra={
                <ConfirmFacts
                  rows={[
                    [t("common.quantity"), kg(allocation.quantity)],
                    [t("common.price"), perKg(allocation.acceptedPrice)],
                    [t("common.totalValue"), <strong key="v">{vnd(allocation.quantity * allocation.acceptedPrice)}</strong>],
                  ]}
                  note={t("buyer.auctionDetail.transactionSupplierCreatedRightAwayPayment")}
                />
              }
              onClose={() => setConfirming(false)}
              onConfirm={() => {
                const result = answerAuctionAllocation(allocation.id, "CONFIRM");
                setErrors(result.ok ? {} : result.errors);
                return result.ok ? null : result.errors;
              }}
            />
          )}

          <DetailsTabs auction={auction} lot={lot} bid={bid} allocation={allocation} transaction={transaction} />
        </div>

        <aside className="bf-col-side">
          <section className="ph-card bf-sticky bf-bid-panel">
            <h2>{bid && bid.status !== "SUBMITTED" ? t("common.yourBid") : bid ? t("buyer.auctionDetail.changeYourBid") : t("buyer.auctionDetail.placeABid")}</h2>
            <p className="bf-sealed">
              {bidders > 0 && (active ? t("buyer.auctionDetail.buyerBidding", { bidders, pluralVerb: bidders === 1 ? " is" : "s are" }) : t("buyer.auctionDetail.buyerInThisAuction", { bidders, pluralVerb: bidders === 1 ? " is" : "s are" }))}{t("buyer.auctionDetail.otherBuyersBidsNotShownSupplier")}
            </p>
            {bid && (
              <p>
                <Pill tone={BID_TONE[bid.status]}>{BID_LABEL[bid.status]}</Pill> {perKg(bid.price)} × {kg(bid.quantity)}
              </p>
            )}
            {withdrawn.length > 0 && !bid && <p className="ph-muted">{t("buyer.auctionDetail.withdrewEarlierBidBidAgainWhile")}</p>}

            {canBid ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  send();
                }}
                noValidate
              >
                <div className="bf-grid bf-grid--1">
                  <Field label={t("buyer.auctionDetail.priceVndKg")} error={errors.price} hint={t("buyer.auctionDetail.atLeast", { startingPrice: perKg(auction.startingPrice) })}>
                    <input type="number" min={auction.startingPrice} step={100} value={price} onChange={(event) => setPrice(event.target.value)} />
                  </Field>
                  <Field label={t("common.quantityKg")} error={errors.quantity} hint={`${kg(auction.minBidQuantity)} – ${kg(auction.quantity)}`}>
                    <input type="number" min={auction.minBidQuantity} max={auction.quantity} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
                  </Field>
                  <Field label={t("buyer.auctionDetail.deliveryPreferenceOptional")}>
                    <input value={preference} onChange={(event) => setPreference(event.target.value)} />
                  </Field>
                  <Field label={t("buyer.auctionDetail.conditionsOrNoteOptional")}>
                    <input value={conditions} onChange={(event) => setConditions(event.target.value)} />
                  </Field>
                </div>
                {value > 0 && (
                  <p className="bf-auction-total">
                    <span>{t("buyer.auctionDetail.valueIfFullySelected")}</span>
                    <strong>{vnd(value)}</strong>
                  </p>
                )}
                <GateNote />
                <FormError errors={errors} />
                {message && (
                  <p className="bf-callout" role="status">
                    {message}
                  </p>
                )}
                <div className="bf-stack">
                  <button type="submit" className="ph-btn ph-btn--primary" disabled={!verified}>
                    {bid ? t("common.updateBid") : t("common.submitBid")}
                  </button>
                  {bid && (
                    <button
                      type="button"
                      className="ph-btn"
                      disabled={!verified}
                      onClick={() => {
                        const result = withdrawBid(auction.code);
                        setErrors(result.ok ? {} : result.errors);
                        setMessage(result.ok ? t("buyer.auctionDetail.bidWithdrawn") : null);
                      }}
                    >
                      {t("buyer.auctionDetail.withdrawBid")}
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <p className="ph-muted">
                {auction.status === "SCHEDULED"
                  ? t("buyer.common.biddingOpens", { startTime: formatDateTime(auction.startTime) })
                  : auction.status === "ENDED"
                    ? t("buyer.auctionDetail.biddingEndedSupplierChoosingBids")
                    : t("buyer.auctionDetail.auctionNoLongerTakesBids")}
              </p>
            )}
          </section>
        </aside>
      </div>

      {allocation && (
        <ReasonDialog
          open={declining}
          title={t("buyer.auctionDetail.declineThisResult")}
          text={t("buyer.auctionDetail.goesBackMayChooseAnotherBid", { quantity: kg(allocation.quantity), supplier: auction.supplier })}
          confirmLabel={t("buyer.auctionDetail.declineResult")}
          danger
          onClose={() => setDeclining(false)}
          onConfirm={(reason) => {
            const result = answerAuctionAllocation(allocation.id, "DECLINE", reason);
            return result.ok ? null : result.errors;
          }}
        />
      )}
    </main>
  );
}

// Buyer home: what waits for you, your figures and what is on its way. Built from the shared dashboard kit.
import { useState } from "react";
import { ArrowRight, Building2, CalendarClock, Clock, Gavel, Handshake, ListChecks, ListOrdered, MapPin, Megaphone, Package, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import { useNow } from "@/components/orders/useNow";
import { useProfile } from "@/components/profile/profileStore";
import { SHIPMENT_LABEL, useFulfilmentState, type Fulfilment } from "@/lib/fulfilmentStore";
import { Bars, DashCard, DashEmpty, DashHero, DashPage, DashRow, Kpi, KpiRow, type DotTone } from "@/components/dashboard/Dashboard";
import { SESSION_TYPE_LABEL, VERIFICATION_LABEL } from "./model/catalog";
import { answerAuctionAllocation, confirmMatch, pendingActions, tradable, upcomingSlot, useBuyerData } from "./model/store";
import { addDays, formatDate, formatLeft, formatTime, todayIso, vnDate } from "./model/time";
import type { Errors } from "./model/validation";
import { kg, perKg, vnd } from "./ui/format";
import { ConfirmFacts, FormError, Pill, ReasonDialog } from "./ui/parts";
import { dataLabel, LOCALE, t } from "@/i18n";

type Decision = {
  id: string;
  title: string;
  meta: string;
  to: string;
  deadline?: number;
  badge: string;
  tone: DotTone;
};

/** The most urgent result to confirm, answered in place, and the other things waiting for the buyer. */
function NeedsYou() {
  const data = useBuyerData();
  const now = useNow(30_000);
  const [errors, setErrors] = useState<Errors>({});
  const [confirming, setConfirming] = useState(false);
  const pending = pendingActions(data, now);

  const match = [...pending.matches].sort((a, b) => a.deadline - b.deadline)[0];
  const won = [...pending.auctionResults].sort((a, b) => a.deadline - b.deadline)[0];
  const featured = match && (!won || match.deadline <= won.deadline) ? { kind: "match" as const, match } : won ? { kind: "auction" as const, won } : undefined;

  const others: Decision[] = [
    ...pending.matches
      .filter((item) => item !== match || featured?.kind !== "match")
      .map((item) => ({ id: item.code, title: t("buyer.home.confirmQuantityCrop", { quantity: kg(item.quantity), crop: dataLabel(item.crop).toLowerCase() }), meta: `${item.code} · ${perKg(item.clearingPrice)}`, to: `/buyer/orders/${item.buyOrderCode}`, deadline: item.deadline, badge: t("buyer.home.match"), tone: "blue" as const })),
    ...pending.auctionResults
      .filter((item) => item !== won || featured?.kind !== "auction")
      .map((item) => ({ id: item.id, title: t("buyer.home.confirmWonAtAuction", { quantity: kg(item.quantity) }), meta: `${item.auctionCode} · ${perKg(item.acceptedPrice)}`, to: `/buyer/auctions/${item.auctionCode}`, deadline: item.deadline, badge: t("common.auction"), tone: "teal" as const })),
    ...pending.counters.map((item) => ({ id: item.code, title: t("buyer.home.supplierCountered", { supplier: item.supplier }), meta: t("buyer.home.codeDemandDemandCode", { code: item.code, demandCode: item.demandCode }), to: `/buyer/demands/${item.demandCode}`, badge: t("buyer.common.counter"), tone: "violet" as const })),
    ...pending.declinedAwards.map((item) => ({ id: item.id, title: t("buyer.home.replaceSupplier", { supplier: item.supplier }), meta: t("buyer.home.demandCodeQuantityReleased", { demandCode: item.demandCode, quantity: kg(item.quantity) }), to: `/buyer/demands/${item.demandCode}`, badge: t("common.declined"), tone: "rose" as const })),
    ...pending.toEvaluate.map((item) => {
      const count = data.proposals.filter((proposal) => proposal.demandCode === item.code && ["SUBMITTED", "UNDER_REVIEW"].includes(proposal.status)).length;
      return { id: item.code, title: t("buyer.home.evaluateQuantityCrop", { quantity: kg(item.quantity), crop: dataLabel(item.crop).toLowerCase() }), meta: t("buyer.home.codeCountProposals", { code: item.code, count: count }), to: `/buyer/demands/${item.code}`, badge: t("buyer.home.countProposals", { count: count }), tone: "violet" as const };
    }),
  ];

  return (
    <DashCard title={t("common.needsYou")} icon={ListChecks} action={{ label: t("buyer.home.allResults"), to: "/buyer/orders?tab=matches" }} span={7}>
      {featured &&
        (() => {
          const isMatch = featured.kind === "match";
          const auction = !isMatch ? data.auctions.find((item) => item.code === featured.won.auctionCode)! : undefined;
          const quantity = isMatch ? featured.match.quantity : featured.won.quantity;
          const price = isMatch ? featured.match.clearingPrice : featured.won.acceptedPrice;
          const deadline = isMatch ? featured.match.deadline : featured.won.deadline;
          const crop = isMatch ? featured.match.crop : auction!.crop;
          const variety = isMatch ? featured.match.variety : auction!.variety;
          const supplier = isMatch ? featured.match.supplier : auction!.supplier;
          const lotCode = isMatch ? featured.match.lotCode : auction!.lotCode;
          const review = isMatch ? `/buyer/orders/${featured.match.buyOrderCode}` : `/buyer/auctions/${auction!.code}`;
          return (
            <article className="db-feature" aria-label={t("buyer.home.mostUrgent")}>
              <header>
                <div>
                  <strong>
                    {kg(quantity)} {dataLabel(crop).toLowerCase()}
                    {variety && ` · ${dataLabel(variety)}`}
                  </strong>
                  <small>{isMatch ? t("buyer.home.matchBuyOrder", { code: featured.match.code, buyOrderCode: featured.match.buyOrderCode }) : t("buyer.home.wonAtAuction", { code: auction!.code })}</small>
                </div>
                <span className="db-due">
                  <Clock size={13} aria-hidden="true" /> {t("buyer.home.toConfirm", { deadline: formatLeft(deadline - now) })}
                </span>
              </header>
              <dl>
                <div>
                  <dt>{isMatch ? t("common.clearingPrice") : t("common.yourBid")}</dt>
                  <dd>{perKg(price)}</dd>
                </div>
                <div>
                  <dt>{t("common.total")}</dt>
                  <dd>{vnd(quantity * price)}</dd>
                </div>
                <div>
                  <dt>{t("buyer.home.supplierStatus", { status: isMatch ? (featured.match.supplierSide === "CONFIRMED" ? t("common.confirmedInline") : t("buyer.home.notConfirmedYet")) : t("buyer.home.selectedYou") })}</dt>
                  <dd>{supplier}</dd>
                  <dd>
                    <small>
                      {t("common.lot")} <Link to={`/buyer/market/${lotCode}`}>{lotCode}</Link>
                    </small>
                  </dd>
                </div>
              </dl>
              <FormError errors={errors} />
              <footer>
                <button type="button" className="ph-btn ph-btn--primary" onClick={() => setConfirming(true)}>
                  {isMatch ? t("buyer.home.confirmMatch") : t("buyer.common.confirmResult")}
                </button>
                <ReasonDialog
                  open={confirming}
                  noReason
                  title={t("buyer.home.confirmQuantityCropQuestion", { quantity: kg(quantity), crop: dataLabel(crop).toLowerCase() })}
                  text={t("buyer.common.onceConfirmCannotChangeAnswer")}
                  confirmLabel={t("buyer.common.yesConfirm")}
                  extra={
                    <ConfirmFacts
                      rows={[
                        [t("common.quantity"), kg(quantity)],
                        [t("common.price"), perKg(price)],
                        [t("common.totalValue"), <strong key="v">{vnd(quantity * price)}</strong>],
                      ]}
                      note={isMatch ? t("buyer.home.whenSupplierConfirmsTooTransactionCreated") : t("buyer.home.transactionSupplierCreatedRightAway")}
                    />
                  }
                  onClose={() => setConfirming(false)}
                  onConfirm={() => {
                    const result = isMatch ? confirmMatch(featured.match.code) : answerAuctionAllocation(featured.won.id, "CONFIRM");
                    setErrors(result.ok ? {} : result.errors);
                    return result.ok ? null : result.errors;
                  }}
                />
                <Link to={review} className="ph-link-btn">
                  {isMatch ? t("buyer.home.reviewOrReject") : t("buyer.home.reviewOrDecline")} <ArrowRight size={14} />
                </Link>
              </footer>
            </article>
          );
        })()}

      {others.length > 0 && (
        <ul className="db-list">
          {others.slice(0, 5).map((item) => (
            <DashRow
              key={item.id}
              to={item.to}
              tone={item.tone}
              title={item.title}
              sub={item.meta}
              wait={
                item.deadline && (
                  <span className="db-wait">
                    <Clock size={13} aria-hidden="true" /> {formatLeft(item.deadline - now)}
                  </span>
                )
              }
              badge={<Pill tone="info">{item.badge}</Pill>}
            />
          ))}
        </ul>
      )}
      {others.length > 5 && (
        <Link to="/buyer/demands" className="db-card-link">
          {t("buyer.home.othersMore", { others: others.length - 5 })} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      )}
      {!featured && others.length === 0 && <DashEmpty>{t("buyer.home.nothingWaitsAnswer")}</DashEmpty>}
    </DashCard>
  );
}

/** Every order of the buyer by where it stands, from placed to received. Each row opens the list. */
function OrderPipeline() {
  const data = useBuyerData();
  const now = useNow(30_000);
  const pending = pendingActions(data, now);
  const live = data.buyOrders.filter((order) => order.status === "OPEN" || order.status === "PARTIALLY_FILLED");
  const openDemands = data.demands.filter((demand) => ["PUBLISHED", "CLOSED", "UNDER_EVALUATION"].includes(demand.status));
  const bids = data.bids.filter((bid) => bid.status === "SUBMITTED");
  const tx = data.transactions.filter((item) => item.status !== "CANCELLED");
  const { records } = useFulfilmentState();
  const onRoad = tx.filter((item) => records[item.code]?.shipment.status === "DEPARTED");
  const rows = [
    { label: t("buyer.home.waitingToMatch"), value: live.length + openDemands.length + bids.length, to: "/buyer/orders" },
    { label: t("buyer.common.toConfirm"), value: pending.matches.length + pending.auctionResults.length, to: "/buyer/orders?tab=matches" },
    { label: t("buyer.home.termSheetContract"), value: tx.filter((item) => ["CONFIRMED", "PENDING_TERM_SHEET", "PENDING_CONTRACT"].includes(item.status)).length, to: "/buyer/transactions" },
    { label: t("common.onTheRoad"), value: onRoad.length, to: "/buyer/transactions" },
    { label: t("common.received"), value: tx.filter((item) => item.status === "COMPLETED").length, to: "/buyer/transactions" },
  ];
  return (
    <DashCard title={t("buyer.home.myOrders")} icon={Handshake} action={{ label: t("common.transactions"), to: "/buyer/transactions" }} span={5}>
      <Bars unit={t("buyer.common.orders")} rows={rows} />
    </DashCard>
  );
}

function CompanyCard() {
  const data = useBuyerData();
  const now = useNow(30_000);
  const slot = upcomingSlot(now, data);
  const main = data.addresses[0];
  return (
    <DashCard title={t("buyer.home.yourCompany")} icon={Building2} action={{ label: t("buyer.common.businessProfile"), to: "/buyer/company" }} span={5}>
      <div className="db-about">
        <strong>{data.profile.businessName}</strong>
        <Pill tone={data.profile.status === "VERIFIED" ? "good" : "warn"}>{VERIFICATION_LABEL[data.profile.status]}</Pill>
      </div>
      {main && (
        <p className="db-line">
          <MapPin size={14} aria-hidden="true" /> {main.label}, {main.district}
          {data.addresses.length > 1 && t("buyer.home.addressesMore", { addresses: data.addresses.length - 1 })}
        </p>
      )}
      <p className="db-line">
        <CalendarClock size={14} aria-hidden="true" /> {t("buyer.home.nextSession", { scheduled: formatTime(slot.scheduled) })}
        {slot.date !== todayIso() && t("common.tomorrowSuffix")} {t("buyer.home.bookClosesIn", { sessionType: SESSION_TYPE_LABEL[slot.type].toLowerCase(), cutoff: formatLeft(slot.cutoff - now) })}
      </p>
      {data.profile.procurementCategories.length > 0 && (
        <ul className="db-tags">
          {data.profile.procurementCategories.map((product) => (
            <li key={product}>{product}</li>
          ))}
        </ul>
      )}
    </DashCard>
  );
}

/** The buyer's transactions whose goods are planned to move or on the road (B5–B6). */
function useMyShipments(): Fulfilment[] {
  const { records } = useFulfilmentState();
  return Object.values(records)
    .filter((record) => record.self === "BUYER" && record.plan?.status === "CONFIRMED" && record.shipment.status !== "ARRIVED")
    .sort((a, b) => (a.plan?.etaAt ?? 0) - (b.plan?.etaAt ?? 0));
}

/** Shipments of confirmed trades planned or on their way. */
function OnTheWay() {
  const active = useMyShipments();
  return (
    <DashCard title={t("buyer.home.onTheWayToYou")} icon={Truck} action={{ label: t("common.transactions"), to: "/buyer/transactions" }} span={5}>
      {active.length === 0 ? (
        <p className="db-muted">{t("buyer.home.nothingRoadRightNow")}</p>
      ) : (
        <ul className="db-list">
          {active.slice(0, 5).map((record) => (
            <DashRow
              key={record.tx.code}
              to={`/buyer/transactions/${record.tx.code}`}
              tone="green"
              title={t("buyer.home.quantityCropFromSupplier", { quantity: kg(record.tx.quantity), crop: dataLabel(record.tx.crop).toLowerCase(), supplier: record.tx.supplier })}
              sub={`${SHIPMENT_LABEL[record.shipment.status]} · ${record.plan?.carrierName ?? ""}`}
              wait={<span className="db-wait">{t("buyer.home.etaEtaAt", { etaAt: record.plan ? formatTime(record.plan.etaAt) : "—" })}</span>}
            />
          ))}
        </ul>
      )}
    </DashCard>
  );
}

type WeekItem = { id: string; kind: "due" | "arrives"; title: string; detail: string; to: string };

const weekday = new Intl.DateTimeFormat(LOCALE, { weekday: "short", timeZone: "UTC" });

/** The next seven days: delivery windows of orders and demands, and shipments arriving. */
function WeekAhead() {
  const data = useBuyerData();
  const shipments = useMyShipments();
  const today = todayIso();
  const days = Array.from({ length: 7 }, (_, index) => ({ date: addDays(today, index), items: [] as WeekItem[] }));
  const put = (date: string, item: WeekItem) => days.find((day) => day.date === date)?.items.push(item);

  for (const order of data.buyOrders) {
    if (order.status !== "OPEN" && order.status !== "PARTIALLY_FILLED") continue;
    put(order.deliveryStart >= today ? order.deliveryStart : today, { id: order.code, kind: "due", title: order.code, detail: `${kg(order.remaining)} ${order.crop.toLowerCase()}`, to: `/buyer/orders/${order.code}` });
  }
  for (const demand of data.demands) {
    if (!["PUBLISHED", "CLOSED", "UNDER_EVALUATION", "AWARDED"].includes(demand.status)) continue;
    put(demand.deliveryFrom, { id: demand.code, kind: "due", title: demand.code, detail: `${kg(demand.quantity)} ${demand.crop.toLowerCase()}`, to: `/buyer/demands/${demand.code}` });
  }
  for (const record of shipments) {
    if (!record.plan) continue;
    put(vnDate(record.plan.etaAt), { id: record.tx.code, kind: "arrives", title: t("buyer.home.codeArrives", { code: record.tx.code }), detail: `${kg(record.tx.quantity)} ${record.tx.crop.toLowerCase()}`, to: `/buyer/transactions/${record.tx.code}` });
  }

  return (
    <DashCard title={t("buyer.common.thisWeek")} icon={CalendarClock} span={7}>
      <ul className="db-legend" aria-hidden="true">
        <li>
          <CalendarClock size={13} /> {t("buyer.home.deliveryWindow")}
        </li>
        <li>
          <Truck size={13} /> {t("buyer.home.arriving")}
        </li>
      </ul>
      {days.every((day) => day.items.length === 0) ? (
        <p className="db-muted">{t("buyer.home.nothingScheduledNext7Days")}</p>
      ) : (
        <ol className="bf-agenda">
          {days
            .map((day, index) => ({ ...day, index }))
            .filter((day) => day.items.length > 0)
            .map((day) => (
              <li key={day.date} className={day.index === 0 ? "is-today" : undefined}>
                <span className="bf-agenda-date">
                  <small>{day.index === 0 ? t("common.today") : day.index === 1 ? t("common.tomorrow") : weekday.format(new Date(`${day.date}T12:00:00Z`))}</small>
                  <strong>{Number(day.date.slice(8))}</strong>
                </span>
                <span className="bf-agenda-items">
                  {day.items.map((item) => (
                    <Link key={item.id} to={item.to} className={`bf-agenda-item bf-agenda-item--${item.kind}`}>
                      {item.kind === "due" ? <CalendarClock size={14} aria-hidden="true" /> : <Truck size={14} aria-hidden="true" />}
                      <strong>{item.title}</strong>
                      <span>{item.detail}</span>
                    </Link>
                  ))}
                </span>
              </li>
            ))}
        </ol>
      )}
    </DashCard>
  );
}

/** Lots of what the buyer usually buys, with the last clearing price for the same product. */
function OnTheMarket() {
  const data = useBuyerData();
  const usual = data.profile.procurementCategories;
  const lots = data.lots
    .filter((lot) => tradable(lot) && (usual.length === 0 || usual.includes(lot.crop)))
    .sort((a, b) => a.availableFrom.localeCompare(b.availableFrom))
    .slice(0, 4);
  return (
    <DashCard title={t("common.onTheMarket")} icon={Package} action={{ label: t("common.market"), to: "/buyer/market" }} span={7}>
      <p className="db-muted">{lots.length > 0 ? t("buyer.home.usuallyBuySoonestAvailableFirst") : t("buyer.home.noLotUsuallyBuyOfferRight")}</p>
      <ul className="bu-market-grid">
        {lots.map((lot) => {
          const price = [...data.prices].filter((item) => item.crop === lot.crop).sort((a, b) => b.at - a.at)[0];
          return (
            <li key={lot.code}>
              <Link to={`/buyer/market/${lot.code}`} className="bu-market-card">
                <span className="bu-market-top">
                  <strong>
                    {dataLabel(lot.crop)} <span>{dataLabel(lot.variety)}</span>
                  </strong>
                  <span className="bu-market-grade">{t("buyer.home.grade", { grade: lot.grade })}</span>
                </span>
                <span className="bu-market-kg">{kg(lot.available)}</span>
                <span className="bu-market-meta">
                  {lot.availableFrom <= todayIso() ? t("buyer.common.availableNow") : t("buyer.home.fromAvailableFrom", { availableFrom: formatDate(lot.availableFrom) })} · {lot.supplier}
                </span>
                <span className={price ? "bu-market-fit bu-market-fit--yes" : "bu-market-fit"}>{price ? t("buyer.home.lastClearedAt", { price: perKg(price.price) }) : t("buyer.home.noClearingPriceYet")}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </DashCard>
  );
}

export default function BuyerHome() {
  const data = useBuyerData();
  const profile = useProfile("buyer");
  const shipments = useMyShipments();
  const now = useNow(30_000);
  const pending = pendingActions(data, now);
  const toConfirm = pending.matches.length + pending.auctionResults.length;
  const decisions = toConfirm + pending.counters.length + pending.toEvaluate.length + pending.declinedAwards.length;
  const orders = data.buyOrders.filter((order) => order.status === "OPEN" || order.status === "PARTIALLY_FILLED");
  const demands = data.demands.filter((demand) => ["PUBLISHED", "CLOSED", "UNDER_EVALUATION"].includes(demand.status));
  const bids = data.bids.filter((bid) => bid.status === "SUBMITTED");
  const trades = data.transactions.filter((item) => item.status !== "CANCELLED");
  const openTrades = trades.filter((item) => item.status !== "COMPLETED");
  return (
    <DashPage>
      <DashHero
        name={profile.name.split(" ").at(-1) ?? profile.name}
        summary={t("buyer.home.wayNextSession", { decisions, decisionsWait: decisions === 1 ? "decision waits" : "decisions wait", shipments: shipments.length, scheduled: formatTime(upcomingSlot(now, data).scheduled) })}
        actions={[
          { label: t("buyer.common.placeABuyOrder"), to: "/buyer/orders/new", icon: ListOrdered },
          { label: t("buyer.common.postADemand"), to: "/buyer/demands/new", icon: Megaphone },
          { label: t("buyer.home.bidInAnAuction"), to: "/buyer/auctions", icon: Gavel },
        ]}
      />

      <KpiRow>
        <Kpi icon={ListChecks} todo value={toConfirm} label={t("common.resultsToConfirm")} sub={t("buyer.home.matchesAndAuctionsWon")} to="/buyer/orders?tab=matches" />
        <Kpi icon={ListOrdered} value={orders.length} label={t("buyer.home.openBuyOrders")} sub={t("buyer.home.leftToMatch", { quantity: kg(orders.reduce((sum, order) => sum + order.remaining, 0)) })} to="/buyer/orders" />
        <Kpi icon={Megaphone} value={demands.length} label={t("common.openDemands")} sub={t("buyer.home.toEvaluate", { toEvaluate: pending.toEvaluate.length })} to="/buyer/demands" />
        <Kpi icon={Gavel} value={bids.length} label={t("buyer.home.activeBids")} sub={t("buyer.home.inSupplierAuctions")} to="/buyer/auctions" />
        <Kpi icon={Truck} value={shipments.length} label={t("common.onTheWay")} sub={t("buyer.home.plannedOrInTransit")} to="/buyer/transactions" />
        <Kpi icon={Handshake} value={openTrades.length} label={t("common.tradesInProgress")} sub={t("buyer.home.inTotal", { trades: trades.length })} to="/buyer/transactions" />
      </KpiRow>

      <div className="db-grid">
        <NeedsYou />
        <OrderPipeline />
        <WeekAhead />
        <OnTheWay />
        <OnTheMarket />
        <CompanyCard />
      </div>
    </DashPage>
  );
}

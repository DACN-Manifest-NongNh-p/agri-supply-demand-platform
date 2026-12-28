// Buyer home: what waits for you, your figures and what is on its way. Built from the shared dashboard kit.
import { useState } from "react";
import { ArrowRight, Building2, CalendarClock, Clock, Gavel, Handshake, ListChecks, ListOrdered, MapPin, Megaphone, Package, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import { useNow } from "@/components/orders/useNow";
import { useProfile } from "@/components/profile/profileStore";
import { SHIPMENT_LABEL, useFulfilmentState, type Fulfilment } from "@/lib/fulfilmentStore";
import { Bars, DashCard, DashEmpty, DashHero, DashPage, DashRow, Kpi, type DotTone } from "@/components/dashboard/Dashboard";
import { SESSION_TYPE_LABEL, VERIFICATION_LABEL } from "./model/catalog";
import { answerAuctionAllocation, confirmMatch, pendingActions, tradable, upcomingSlot, useBuyerData } from "./model/store";
import { addDays, formatDate, formatLeft, formatTime, todayIso, vnDate } from "./model/time";
import type { Errors } from "./model/validation";
import { kg, perKg, vnd } from "./ui/format";
import { ConfirmFacts, FormError, Pill, ReasonDialog } from "./ui/parts";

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
      .map((item) => ({ id: item.code, title: `Confirm ${kg(item.quantity)} ${item.crop.toLowerCase()}`, meta: `${item.code} · ${perKg(item.clearingPrice)}`, to: `/buyer/orders/${item.buyOrderCode}`, deadline: item.deadline, badge: "Match", tone: "blue" as const })),
    ...pending.auctionResults
      .filter((item) => item !== won || featured?.kind !== "auction")
      .map((item) => ({ id: item.id, title: `Confirm ${kg(item.quantity)} won at auction`, meta: `${item.auctionCode} · ${perKg(item.acceptedPrice)}`, to: `/buyer/auctions/${item.auctionCode}`, deadline: item.deadline, badge: "Auction", tone: "teal" as const })),
    ...pending.counters.map((item) => ({ id: item.code, title: `${item.supplier} countered`, meta: `${item.code} · demand ${item.demandCode}`, to: `/buyer/demands/${item.demandCode}`, badge: "Counter", tone: "violet" as const })),
    ...pending.declinedAwards.map((item) => ({ id: item.id, title: `Replace ${item.supplier}`, meta: `${item.demandCode} · ${kg(item.quantity)} released`, to: `/buyer/demands/${item.demandCode}`, badge: "Declined", tone: "rose" as const })),
    ...pending.toEvaluate.map((item) => {
      const count = data.proposals.filter((proposal) => proposal.demandCode === item.code && ["SUBMITTED", "UNDER_REVIEW"].includes(proposal.status)).length;
      return { id: item.code, title: `Evaluate ${kg(item.quantity)} ${item.crop.toLowerCase()}`, meta: `${item.code} · ${count} proposals`, to: `/buyer/demands/${item.code}`, badge: `${count} proposals`, tone: "violet" as const };
    }),
  ];

  return (
    <DashCard title="Needs you" icon={ListChecks} action={{ label: "All results", to: "/buyer/orders?tab=matches" }} span={7} photo="harvest">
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
            <article className="db-feature" aria-label="Most urgent">
              <header>
                <div>
                  <strong>
                    {kg(quantity)} {crop.toLowerCase()}
                    {variety && ` · ${variety}`}
                  </strong>
                  <small>{isMatch ? `Match ${featured.match.code} · buy order ${featured.match.buyOrderCode}` : `Won at auction ${auction!.code}`}</small>
                </div>
                <span className="db-due">
                  <Clock size={13} aria-hidden="true" /> {formatLeft(deadline - now)} to confirm
                </span>
              </header>
              <dl>
                <div>
                  <dt>{isMatch ? "Clearing price" : "Your bid"}</dt>
                  <dd>{perKg(price)}</dd>
                </div>
                <div>
                  <dt>Total</dt>
                  <dd>{vnd(quantity * price)}</dd>
                </div>
                <div>
                  <dt>Supplier · {isMatch ? (featured.match.supplierSide === "CONFIRMED" ? "confirmed" : "not confirmed yet") : "selected you"}</dt>
                  <dd>{supplier}</dd>
                  <dd>
                    <small>
                      Lot <Link to={`/buyer/market/${lotCode}`}>{lotCode}</Link>
                    </small>
                  </dd>
                </div>
              </dl>
              <FormError errors={errors} />
              <footer>
                <button type="button" className="ph-btn ph-btn--primary" onClick={() => setConfirming(true)}>
                  {isMatch ? "Confirm match" : "Confirm result"}
                </button>
                <ReasonDialog
                  open={confirming}
                  noReason
                  title={`Confirm ${kg(quantity)} ${crop.toLowerCase()}?`}
                  text="Once you confirm, you cannot change your answer."
                  confirmLabel="Yes, confirm"
                  extra={
                    <ConfirmFacts
                      rows={[
                        ["Quantity", kg(quantity)],
                        ["Price", perKg(price)],
                        ["Total value", <strong key="v">{vnd(quantity * price)}</strong>],
                      ]}
                      note={isMatch ? "When the supplier confirms too, a transaction is created." : "A transaction with the supplier is created right away."}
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
                  {isMatch ? "Review or reject" : "Review or decline"} <ArrowRight size={14} />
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
          {others.length - 5} more <ArrowRight size={14} aria-hidden="true" />
        </Link>
      )}
      {!featured && others.length === 0 && <DashEmpty>Nothing waits for your answer.</DashEmpty>}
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
    { label: "Waiting to match", value: live.length + openDemands.length + bids.length, to: "/buyer/orders" },
    { label: "To confirm", value: pending.matches.length + pending.auctionResults.length, to: "/buyer/orders?tab=matches" },
    { label: "Term sheet & contract", value: tx.filter((item) => ["CONFIRMED", "PENDING_TERM_SHEET", "PENDING_CONTRACT"].includes(item.status)).length, to: "/buyer/transactions" },
    { label: "On the road", value: onRoad.length, to: "/buyer/transactions" },
    { label: "Received", value: tx.filter((item) => item.status === "COMPLETED").length, to: "/buyer/transactions" },
  ];
  return (
    <DashCard title="My orders" icon={Handshake} action={{ label: "Transactions", to: "/buyer/transactions" }} span={5} photo="port">
      <Bars unit="orders" rows={rows} />
    </DashCard>
  );
}

function CompanyCard() {
  const data = useBuyerData();
  const now = useNow(30_000);
  const slot = upcomingSlot(now, data);
  const main = data.addresses[0];
  return (
    <DashCard title="Your company" icon={Building2} action={{ label: "Business profile", to: "/buyer/company" }} span={5} photo="people">
      <div className="db-about">
        <strong>{data.profile.businessName}</strong>
        <Pill tone={data.profile.status === "VERIFIED" ? "good" : "warn"}>{VERIFICATION_LABEL[data.profile.status]}</Pill>
      </div>
      {main && (
        <p className="db-line">
          <MapPin size={14} aria-hidden="true" /> {main.label}, {main.district}
          {data.addresses.length > 1 && ` +${data.addresses.length - 1} more`}
        </p>
      )}
      <p className="db-line">
        <CalendarClock size={14} aria-hidden="true" /> Next session {formatTime(slot.scheduled)}
        {slot.date !== todayIso() && " tomorrow"} ({SESSION_TYPE_LABEL[slot.type].toLowerCase()}) · book closes in {formatLeft(slot.cutoff - now)}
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
    <DashCard title="On the way to you" icon={Truck} action={{ label: "Transactions", to: "/buyer/transactions" }} span={5} photo="transport">
      {active.length === 0 ? (
        <p className="db-muted">Nothing on the road right now.</p>
      ) : (
        <ul className="db-list">
          {active.slice(0, 5).map((record) => (
            <DashRow
              key={record.tx.code}
              to={`/buyer/transactions/${record.tx.code}`}
              tone="green"
              title={`${kg(record.tx.quantity)} ${record.tx.crop.toLowerCase()} from ${record.tx.supplier}`}
              sub={`${SHIPMENT_LABEL[record.shipment.status]} · ${record.plan?.carrierName ?? ""}`}
              wait={<span className="db-wait">ETA {record.plan ? formatTime(record.plan.etaAt) : "—"}</span>}
            />
          ))}
        </ul>
      )}
    </DashCard>
  );
}

type WeekItem = { id: string; kind: "due" | "arrives"; title: string; detail: string; to: string };

const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });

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
    put(vnDate(record.plan.etaAt), { id: record.tx.code, kind: "arrives", title: `${record.tx.code} arrives`, detail: `${kg(record.tx.quantity)} ${record.tx.crop.toLowerCase()}`, to: `/buyer/transactions/${record.tx.code}` });
  }

  return (
    <DashCard title="This week" icon={CalendarClock} span={7} photo="fields">
      <ul className="db-legend" aria-hidden="true">
        <li>
          <CalendarClock size={13} /> Delivery window
        </li>
        <li>
          <Truck size={13} /> Arriving
        </li>
      </ul>
      {days.every((day) => day.items.length === 0) ? (
        <p className="db-muted">Nothing scheduled in the next 7 days.</p>
      ) : (
        <ol className="bf-agenda">
          {days
            .map((day, index) => ({ ...day, index }))
            .filter((day) => day.items.length > 0)
            .map((day) => (
              <li key={day.date} className={day.index === 0 ? "is-today" : undefined}>
                <span className="bf-agenda-date">
                  <small>{day.index === 0 ? "Today" : day.index === 1 ? "Tomorrow" : weekday.format(new Date(`${day.date}T12:00:00Z`))}</small>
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
    <DashCard title="On the market" icon={Package} action={{ label: "Market", to: "/buyer/market" }} span={7} photo="market">
      <p className="db-muted">{lots.length > 0 ? "What you usually buy, soonest available first." : "No lot of what you usually buy is on offer right now."}</p>
      <ul className="bu-market-grid">
        {lots.map((lot) => {
          const price = [...data.prices].filter((item) => item.crop === lot.crop).sort((a, b) => b.at - a.at)[0];
          return (
            <li key={lot.code}>
              <Link to={`/buyer/market/${lot.code}`} className="bu-market-card">
                <span className="bu-market-top">
                  <strong>
                    {lot.crop} <span>{lot.variety}</span>
                  </strong>
                  <span className="bu-market-grade">Grade {lot.grade}</span>
                </span>
                <span className="bu-market-kg">{kg(lot.available)}</span>
                <span className="bu-market-meta">
                  {lot.availableFrom <= todayIso() ? "Available now" : `From ${formatDate(lot.availableFrom)}`} · {lot.supplier}
                </span>
                <span className={price ? "bu-market-fit bu-market-fit--yes" : "bu-market-fit"}>{price ? `Last cleared at ${perKg(price.price)}` : "No clearing price yet"}</span>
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
        summary={`${decisions} ${decisions === 1 ? "decision waits" : "decisions wait"} for you · ${shipments.length} on the way · next session ${formatTime(upcomingSlot(now, data).scheduled)}`}
        actions={[
          { label: "Place a buy order", to: "/buyer/orders/new", icon: ListOrdered },
          { label: "Post a demand", to: "/buyer/demands/new", icon: Megaphone },
          { label: "Bid in an auction", to: "/buyer/auctions", icon: Gavel },
        ]}
      />

      <section className="db-kpis">
        <Kpi icon={ListChecks} tone="rose" value={toConfirm} label="Results to confirm" sub="Matches and auctions won" to="/buyer/orders?tab=matches" />
        <Kpi icon={ListOrdered} tone="blue" value={orders.length} label="Open buy orders" sub={`${kg(orders.reduce((sum, order) => sum + order.remaining, 0))} left to match`} to="/buyer/orders" />
        <Kpi icon={Megaphone} tone="violet" value={demands.length} label="Open demands" sub={`${pending.toEvaluate.length} to evaluate`} to="/buyer/demands" />
        <Kpi icon={Gavel} tone="orange" value={bids.length} label="Active bids" sub="In supplier auctions" to="/buyer/auctions" />
        <Kpi icon={Truck} tone="teal" value={shipments.length} label="On the way" sub="Planned or in transit" to="/buyer/transactions" />
        <Kpi icon={Handshake} tone="green" value={openTrades.length} label="Trades in progress" sub={`${trades.length} in total`} to="/buyer/transactions" />
      </section>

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

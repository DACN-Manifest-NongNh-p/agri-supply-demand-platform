// B3.3 Agricultural Order Matching, the main channel: the buyer's buy orders, the sessions they join,
// and the match results waiting for confirmation.
import { CalendarClock, Check, Inbox, ListOrdered, Lock, Plus, Zap } from "lucide-react";
import { MatchingDemo } from "../LandingPage/sections/Demos";
import { Link, useSearchParams } from "react-router-dom";
import { useNow } from "@/components/orders/useNow";
import { GRADE_LABEL, ORDER_LABEL, SESSION_TYPE_LABEL } from "./model/catalog";
import { demoRunNextSession, orderLocked, pendingActions, upcomingSlot, useBuyerData } from "./model/store";
import { addDays, formatDate, formatDateRange, formatLeft, formatTime, slotsOn, todayIso } from "./model/time";
import type { BuyOrder } from "./model/types";
import { MatchCard } from "./sections/MatchCard";
import { PageHead, Pill } from "./ui/parts";
import { kg } from "./ui/format";
import { ORDER_TONE } from "./ui/tones";
import { dataLabel, LOCALE, t } from "@/i18n";

type Tab = "live" | "matches" | "closed";

export function FillBar({ order }: { order: BuyOrder }) {
  const filled = order.requested - order.remaining;
  return (
    <span className="bf-fill" aria-label={t("buyer.buyOrders.ofMatched", { filled: kg(filled), requested: kg(order.requested) })}>
      <span className="bf-meter">
        <span style={{ width: `${(filled / order.requested) * 100}%` }} />
      </span>
      <small>
        {kg(filled)} / {kg(order.requested)}
      </small>
    </span>
  );
}

/** One line for the sessions: what comes next, today's three slots, and the demo shortcut. */
function dayName(date: string) {
  if (date === todayIso()) return t("common.today");
  if (date === addDays(todayIso(), 1)) return t("common.tomorrow");
  return formatDate(date);
}

/** The matching schedule in plain words: the next session, when orders close, and the day's three sessions. */
function SessionBar() {
  const now = useNow(1000);
  const data = useBuyerData();
  const slot = upcomingSlot(now, data);
  const ran = new Set(data.sessions.map((session) => session.code));
  const closed = now >= slot.cutoff;
  return (
    <div className="bo-session">
      <span className="bo-session-next">
        <CalendarClock size={18} aria-hidden="true" />
        <span>
          {t("buyer.buyOrders.nextMatching")}
          <strong>
            {dayName(slot.date)} {formatTime(slot.scheduled)}
          </strong>
          <small>{closed ? t("buyer.buyOrders.ordersClosedMatchingNow") : t("buyer.buyOrders.ordersCloseAtIn", { cutoff: formatTime(slot.cutoff), timeLeft: formatLeft(slot.cutoff - now) })}</small>
        </span>
      </span>
      <ol className="bo-slots" aria-label={t("buyer.buyOrders.dateSessions", { date: dayName(slot.date) })}>
        {slotsOn(slot.date).map((item) => {
          const done = ran.has(item.code);
          const next = item.code === slot.code;
          return (
            <li key={item.code} className={done ? "is-done" : next ? "is-next" : undefined}>
              <i aria-hidden="true">{done && <Check size={10} />}</i>
              <span>
                {SESSION_TYPE_LABEL[item.type]} {formatTime(item.scheduled)}
                <small>{done ? t("buyer.common.done") : next ? t("common.next") : t("buyer.buyOrders.later")}</small>
              </span>
            </li>
          );
        })}
      </ol>
      <button type="button" className="bo-demo" onClick={demoRunNextSession} title={t("buyer.buyOrders.demoOnlyRunExtraMatchingSession")}>
        <Zap size={13} /> {t("buyer.buyOrders.matchNowDemo")}
      </button>
    </div>
  );
}

function OrderRow({ order }: { order: BuyOrder }) {
  const now = useNow(5000);
  const data = useBuyerData();
  const live = order.status === "OPEN" || order.status === "PARTIALLY_FILLED";
  const locked = orderLocked(order, now);
  const filled = order.requested - order.remaining;
  const toConfirm = data.matches.some((match) => match.buyOrderCode === order.code && match.buyer === "PENDING" && ["PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"].includes(match.status));
  const to = `/buyer/orders/${order.code}`;
  return (
    <tr className={toConfirm ? "is-attention" : undefined}>
      <td>
        <Link to={to} className="at-product">
          <strong>
            {dataLabel(order.crop)}
            {order.variety && ` · ${dataLabel(order.variety)}`}
          </strong>
          <span>
            {t("buyer.buyOrders.orBetter", { grade: GRADE_LABEL[order.grade], code: order.code })}
          </span>
        </Link>
      </td>
      <td className="at-num">
        <strong>{order.maxPrice.toLocaleString(LOCALE)}</strong> <small>{t("common.dongPerKg")}</small>
      </td>
      <td className="at-plain">{formatDateRange(order.deliveryStart, order.deliveryEnd)}</td>
      <td>
        <span className="at-fill">
          <span className="bf-meter">
            <span style={{ width: `${(filled / order.requested) * 100}%` }} />
          </span>
          <small>
            {kg(filled)} / {kg(order.requested)}
          </small>
        </span>
      </td>
      <td>
        {locked ? (
          <span className="at-time is-later">
            <Lock size={12} aria-hidden="true" /> {t("buyer.buyOrders.locked")}
          </span>
        ) : (
          <Pill tone={ORDER_TONE[order.status]}>{ORDER_LABEL[order.status]}</Pill>
        )}
      </td>
      <td className="at-action">
        <Link to={toConfirm ? `${to}#matches-title` : to} className={toConfirm ? "ph-btn ph-btn--primary" : "ph-btn"}>
          {toConfirm ? t("common.confirm") : live ? t("buyer.buyOrders.manage") : t("common.view")}
        </Link>
      </td>
    </tr>
  );
}

export default function BuyOrdersPage() {
  const data = useBuyerData();
  const [params, setParams] = useSearchParams();
  const tab = (["live", "matches", "closed"].includes(params.get("tab") ?? "") ? params.get("tab") : "live") as Tab;
  const pending = pendingActions(data);
  const live = data.buyOrders.filter((order) => order.status === "OPEN" || order.status === "PARTIALLY_FILLED");
  const closed = data.buyOrders.filter((order) => !live.includes(order));
  const matches = [...data.matches].sort((a, b) => Number(b.buyer === "PENDING") - Number(a.buyer === "PENDING") || b.matchedAt - a.matchedAt);
  const tabs: { id: Tab; label: string; count: number; alert?: boolean }[] = [
    { id: "live", label: t("common.open"), count: live.length },
    { id: "matches", label: t("buyer.common.toConfirm"), count: pending.matches.length, alert: true },
    { id: "closed", label: t("buyer.common.done"), count: closed.length },
  ];
  const rows = tab === "live" ? live : closed;

  return (
    <main className="ph-main bf-page">
      <PageHead
        icon={ListOrdered}
        title={t("common.buyOrders")}
        demo={<MatchingDemo />}
        help={t("buyer.buyOrders.setMostPay080011")}
        actions={
          <Link to="/buyer/orders/new" className="ph-btn ph-btn--primary ph-btn--large">
            <Plus size={18} /> {t("buyer.common.placeABuyOrder")}
          </Link>
        }
      />

      <SessionBar />

      <section className="ph-card bo-panel">
        <div className="bo-tabs" role="tablist" aria-label={t("buyer.common.show")}>
          {tabs.map((item) => (
            <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setParams({ tab: item.id }, { replace: true })}>
              {item.label}
              {item.count > 0 && <span className={item.alert ? "ph-count-badge is-alert" : "ph-count-badge"}>{item.count}</span>}
            </button>
          ))}
        </div>

        {tab === "matches" ? (
          matches.length === 0 ? (
            <div className="bo-empty">
              <Inbox size={28} aria-hidden="true" />
              <p>{t("buyer.buyOrders.nothingConfirmResultsAppearAfterSession")}</p>
            </div>
          ) : (
            <ul className="bf-list bo-matches">
              {matches.map((match) => (
                <MatchCard key={match.code} match={match} />
              ))}
            </ul>
          )
        ) : rows.length === 0 ? (
          <div className="bo-empty">
            <Inbox size={28} aria-hidden="true" />
            <p>{tab === "live" ? t("buyer.buyOrders.noOpenBuyOrders") : t("buyer.buyOrders.nothingFilledClosedYet")}</p>
            {tab === "live" && (
              <Link to="/buyer/orders/new" className="ph-btn ph-btn--primary">
                <Plus size={16} /> {t("buyer.common.placeABuyOrder")}
              </Link>
            )}
          </div>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>{t("common.product")}</th>
                  <th className="at-num">{t("common.maxPrice")}</th>
                  <th>{t("buyer.buyOrders.receive")}</th>
                  <th>{t("buyer.common.matched")}</th>
                  <th>{t("common.status")}</th>
                  <th aria-label={t("common.action")} />
                </tr>
              </thead>
              <tbody>
                {rows.map((order) => (
                  <OrderRow key={order.code} order={order} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

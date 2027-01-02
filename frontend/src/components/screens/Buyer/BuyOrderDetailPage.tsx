// One buy order: its terms, how much has matched, its match results and its history (FR-B3.3-05).
import { useState } from "react";
import { ArrowLeft, Lock, Pencil } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useNow } from "@/components/orders/useNow";
import { GRADE_LABEL, ORDER_LABEL, SESSION_TYPE_LABEL, zoneLabel } from "./model/catalog";
import { cancelBuyOrder, compatibleLots, orderLocked, upcomingSlot, useBuyerData } from "./model/store";
import { formatDate, formatDateRange, formatDateTime, formatTime, vnDate } from "./model/time";
import type { Errors } from "./model/validation";
import { FillBar } from "./BuyOrdersPage";
import { MatchCard } from "./sections/MatchCard";
import { Facts, FormError, GateNote, History, PageHead, Pill, ReasonDialog } from "./ui/parts";
import { kg, perKg, useVerified } from "./ui/format";
import { ORDER_TONE } from "./ui/tones";
import { dataLabel, t } from "@/i18n";

export default function BuyOrderDetailPage() {
  const { code } = useParams();
  const data = useBuyerData();
  const now = useNow(5000);
  const verified = useVerified();
  const [cancelling, setCancelling] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const order = data.buyOrders.find((item) => item.code === code);

  if (!order) {
    return (
      <main className="ph-main">
        <Link to="/buyer/orders" className="ph-back">
          <ArrowLeft size={16} /> {t("common.buyOrders")}
        </Link>
        <p className="ph-empty">{t("common.buyOrder")} {code} {t("common.wasNotFound")}</p>
      </main>
    );
  }

  const live = order.status === "OPEN" || order.status === "PARTIALLY_FILLED";
  const locked = orderLocked(order, now);
  const slot = upcomingSlot(now, data);
  const matches = data.matches.filter((match) => match.buyOrderCode === order.code);
  const pendingKg = matches.filter((match) => match.status === "PENDING_CONFIRMATION" || match.status === "PARTIALLY_CONFIRMED").reduce((sum, match) => sum + match.quantity, 0);
  const confirmedKg = matches.filter((match) => match.status === "CONFIRMED").reduce((sum, match) => sum + match.quantity, 0);
  const lots = live ? compatibleLots(order) : [];

  return (
    <main className="ph-main bf-page">
      <Link to="/buyer/orders" className="ph-back">
        <ArrowLeft size={16} /> {t("common.buyOrders")}
      </Link>
      <PageHead
        eyebrow={t("buyer.buyOrderDetail.buyOrder", { code: order.code })}
        title={
          <>
            {kg(order.requested)} {dataLabel(order.crop).toLowerCase()}
            {order.variety && ` · ${dataLabel(order.variety)}`}
          </>
        }
        summary={t("buyer.buyOrderDetail.orBetterAtMost", { grade: GRADE_LABEL[order.grade], maxPrice: perKg(order.maxPrice), validity: order.timeInForce === "DAY" ? t("buyer.buyOrderDetail.dayOrder", { createdAt: formatDate(vnDate(order.createdAt)) }) : t("buyer.buyOrderDetail.goodTill", { validUntil: formatDate(order.validUntil!) }) })}
        actions={<Pill tone={ORDER_TONE[order.status]}>{ORDER_LABEL[order.status]}</Pill>}
      />

      <div className="bf-columns">
        <div className="bf-col-main">
          <section className="ph-card bf-section">
            <h2>{t("common.progress")}</h2>
            <FillBar order={order} />
            <Facts
              items={[
                [t("buyer.buyOrderDetail.stillWaitingToMatch"), kg(order.remaining)],
                [t("buyer.buyOrderDetail.matchedWaitingForConfirmation"), pendingKg ? kg(pendingKg) : undefined],
                [t("buyer.buyOrderDetail.confirmedIntoTransactions"), confirmedKg ? kg(confirmedKg) : undefined],
                [t("buyer.buyOrderDetail.timePrioritySince"), formatDateTime(order.priorityTime)],
              ]}
            />
            {live && (
              <p className={locked ? "bf-callout bf-callout--warn" : "bf-callout"}>
                {locked ? (
                  <>
                    <Lock size={14} aria-hidden="true" /> {t("buyer.buyOrderDetail.sessionsSnapshotCannotChangedCancelledUntil", { sessionType: SESSION_TYPE_LABEL[slot.type].toLowerCase(), scheduled: formatTime(slot.scheduled) })}
                  </>
                ) : (
                  <>
                    {t("buyer.buyOrderDetail.joinsTheSessionAt", { sessionType: SESSION_TYPE_LABEL[slot.type].toLowerCase(), scheduled: formatTime(slot.scheduled) })}
                    {slot.date !== vnDate(now) && t("buyer.buyOrderDetail.onDate", { date: formatDate(slot.date) })}{t("buyer.buyOrderDetail.publishedLotsFitConditions", { lots: lots.length, pluralSuffix: lots.length === 1 ? "" : "s" })}
                  </>
                )}
              </p>
            )}
          </section>

          <section className="bf-section" aria-labelledby="matches-title">
            <h2 id="matches-title" className="bf-h2">
              {t("common.matchResults")}
            </h2>
            {matches.length === 0 ? (
              <p className="ph-card ph-empty">{t("buyer.buyOrderDetail.noMatchYetEachSessionFills")}</p>
            ) : (
              <ul className="bf-list">
                {matches.map((match) => (
                  <MatchCard key={match.code} match={match} showOrder={false} />
                ))}
              </ul>
            )}
          </section>

          <History entries={order.history} title={t("buyer.buyOrderDetail.orderHistory")} />
        </div>

        <aside className="bf-col-side">
          <section className="ph-card bf-sticky">
            <h2>{t("common.terms")}</h2>
            <Facts
              items={[
                [t("common.product"), `${dataLabel(order.crop)}${order.variety ? ` · ${dataLabel(order.variety)}` : t("buyer.common.anyVarietySuffix")}`],
                [t("common.grade"), t("buyer.common.orBetter", { grade: GRADE_LABEL[order.grade] })],
                [t("common.certifications"), order.certifications.join(", ") || t("buyer.buyOrderDetail.noneRequired")],
                [t("common.quality"), order.qualityRequirements],
                [t("common.maximumPrice"), perKg(order.maxPrice)],
                [t("buyer.common.deliverTo"), order.deliveryLocation],
                [t("common.zone"), zoneLabel(order.zone)],
                [t("common.window"), formatDateRange(order.deliveryStart, order.deliveryEnd)],
                [t("buyer.common.deliveryConditions"), order.deliveryConditions],
                [t("common.otherConditions"), order.additionalConditions],
              ]}
            />
            {live && (
              <>
                <GateNote />
                <FormError errors={errors} />
                <div className="bf-stack">
                  {verified && !locked ? (
                    <Link to={`/buyer/orders/${order.code}/edit`} className="ph-btn">
                      <Pencil size={15} /> {t("buyer.buyOrderDetail.changeOrder")}
                    </Link>
                  ) : (
                    <button type="button" className="ph-btn" disabled>
                      <Pencil size={15} /> {t("buyer.buyOrderDetail.changeOrder")}
                    </button>
                  )}
                  <button type="button" className="ph-btn ph-btn--warn" disabled={!verified || locked} onClick={() => setCancelling(true)}>
                    {t("buyer.buyOrderDetail.cancelRemaining", { remaining: kg(order.remaining) })}
                  </button>
                </div>
              </>
            )}
          </section>
        </aside>
      </div>

      <ReasonDialog
        open={cancelling}
        title={t("buyer.common.cancelCode", { code: order.code })}
        text={t("buyer.buyOrderDetail.notYetMatchedLeavesBookResults", { remaining: kg(order.remaining) })}
        confirmLabel={t("buyer.buyOrderDetail.cancelOrder")}
        danger
        noReason
        onClose={() => setCancelling(false)}
        onConfirm={() => {
          const result = cancelBuyOrder(order.code);
          setErrors(result.ok ? {} : result.errors);
          return null;
        }}
      />
    </main>
  );
}

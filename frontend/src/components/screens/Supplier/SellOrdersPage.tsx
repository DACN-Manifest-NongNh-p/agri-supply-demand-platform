// B3.3 order matching, supplier side: sell orders from a lot go into the book; three sessions a day
// match them with buy orders at one clearing price per group. Each match result must be confirmed by
// both sides within the confirmation window; then it becomes a transaction.
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarClock, ListOrdered, Plus, Zap } from "lucide-react";
import { useNow } from "@/components/orders/useNow";
import { Field, PageHead, Pill, ReasonDialog, Tabs, TimeLeft } from "../Buyer/ui/parts";
import { kg, perKg, vnd } from "../Buyer/ui/format";
import { MATCH_LABEL, ORDER_LABEL, SESSION_TYPE_LABEL } from "../Buyer/model/catalog";
import { addDays, formatDate, formatTime, todayIso } from "../Buyer/model/time";
import { MATCH_TONE, ORDER_TONE } from "../Buyer/ui/tones";
import { RULES } from "@/lib/site";
import { cancelSellOrder, confirmMatch, demoMatchNow, lotAvailable, lotTradable, placeSellOrder, rejectMatch, sellLocked, upcomingSlot, useSupplierData, type SellDraft } from "./model/store";
import { FormProblem, SellingGate } from "./ui";
import { codeLabel, dataLabel, t } from "@/i18n";

export default function SellOrdersPage() {
  const data = useSupplierData();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") ?? "orders") as "orders" | "results";
  const [placing, setPlacing] = useState(!!params.get("lot"));
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [problem, setProblem] = useState<Record<string, string>>({});
  const now = useNow(1000);
  const slot = upcomingSlot(now);
  const waiting = data.matches.filter((match) => match.supplier === "PENDING" && ["PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"].includes(match.status));

  return (
    <main className="ph-main bf-page">
      <PageHead
        icon={ListOrdered}
        title={t("supplier.common.sellOrders")}
        summary={t("supplier.sellOrders.bookResultsConfirm", { sellOrders: data.sellOrders.filter((order) => ["OPEN", "PARTIALLY_FILLED"].includes(order.status)).length, waiting: waiting.length })}
        help={t("supplier.sellOrders.placeSellOrderPublishedLotLowest", { confirmationHours: RULES.confirmationHours })}
        actions={
          !placing ? (
            <button type="button" className="ph-btn ph-btn--primary" onClick={() => setPlacing(true)}>
              <Plus size={15} /> {t("supplier.sellOrders.newSellOrder")}
            </button>
          ) : undefined
        }
      />
      <section className="ph-card bf-sessions">
        <div className="bf-sessions-next">
          <CalendarClock size={18} aria-hidden="true" />
          <p>
            <strong>
              {t("common.sessionTypeSessionScheduled", { sessionType: SESSION_TYPE_LABEL[slot.type], scheduled: formatTime(slot.scheduled) })}
              {slot.date !== todayIso() && t("common.tomorrowSuffix")}
            </strong>
            <span>{now >= slot.cutoff ? <>{t("common.bookClosedMatchingAt", { scheduled: formatTime(slot.scheduled) })}</> : <>{t("common.bookClosesIn")} <TimeLeft until={slot.cutoff} /></>}</span>
          </p>
          <button type="button" className="ph-btn" onClick={() => demoMatchNow()} title={t("supplier.sellOrders.demoRunMatchingSessionNow")}>
            <Zap size={14} /> {t("supplier.sellOrders.runSessionNowDemo")}
          </button>
        </div>
      </section>
      {placing && <SellForm lotCode={params.get("lot") ?? ""} onDone={() => setPlacing(false)} />}

      <section className="ph-card bo-panel">
        <Tabs
          panel
          label={t("common.view")}
          value={tab}
          onChange={(id) => setParams(id === "orders" ? {} : { tab: id }, { replace: true })}
          tabs={[
            { id: "orders", label: t("supplier.common.sellOrders"), count: data.sellOrders.length },
            { id: "results", label: t("common.matchResults"), count: waiting.length, alert: true },
          ]}
        />
        <FormProblem errors={problem} />
        {tab === "orders" ? (
          data.sellOrders.length === 0 ? (
            <p className="ph-empty">{t("supplier.sellOrders.noSellOrdersYet")}</p>
          ) : (
            <div className="ph-table-scroll">
              <table className="at-table">
                <thead>
                  <tr>
                    <th>{t("supplier.sellOrders.order")}</th>
                    <th className="at-num">{t("supplier.sellOrders.remaining")}</th>
                    <th className="at-num">{t("supplier.sellOrders.minPrice")}</th>
                    <th>{t("common.window")}</th>
                    <th>{t("common.status")}</th>
                    <th aria-label={t("common.action")} />
                  </tr>
                </thead>
                <tbody>
                  {data.sellOrders.map((order) => (
                    <tr key={order.code}>
                      <td className="at-product">
                        <strong>{order.code}</strong>
                        <span>
                          {t("supplier.sellOrders.cropVarietyGrade", { crop: dataLabel(order.crop), variety: dataLabel(order.variety), grade: order.grade })} <Link to={`/supplier/lots/${order.lotCode}`}>{order.lotCode}</Link>
                        </span>
                      </td>
                      <td className="at-num">
                        {kg(order.remaining)} <small>{t("supplier.sellOrders.ofOffered", { offered: kg(order.offered) })}</small>
                      </td>
                      <td className="at-num">{perKg(order.minPrice)}</td>
                      <td className="at-plain">
                        {formatDate(order.availableFrom, false)} – {formatDate(order.availableUntil, false)} · {order.timeInForce === "GTC" ? t("supplier.sellOrders.untilValidUntil", { validUntil: order.validUntil }) : t("supplier.sellOrders.thisSession")}
                      </td>
                      <td>
                        <Pill tone={ORDER_TONE[order.status]}>{ORDER_LABEL[order.status]}</Pill>
                      </td>
                      <td className="at-action">
                        {["OPEN", "PARTIALLY_FILLED"].includes(order.status) && (
                          <button
                            type="button"
                            className="ph-btn"
                            disabled={!!sellLocked(now)}
                            title={sellLocked(now) ? t("supplier.sellOrders.bookClosedUntilSessionRuns") : undefined}
                            onClick={() => {
                              const result = cancelSellOrder(order.code);
                              setProblem(result.ok ? {} : result.errors);
                            }}
                          >
                            {t("common.cancel")}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : data.matches.length === 0 ? (
          <p className="ph-empty">{t("supplier.sellOrders.noMatchResultsYetAppearAfter")}</p>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>{t("common.result")}</th>
                  <th>{t("common.buyer")}</th>
                  <th className="at-num">{t("common.value")}</th>
                  <th>{t("common.confirmations")}</th>
                  <th>{t("common.status")}</th>
                  <th aria-label={t("common.action")} />
                </tr>
              </thead>
              <tbody>
                {data.matches.map((match) => {
                  const mine = match.supplier === "PENDING" && ["PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"].includes(match.status) && now <= match.deadline;
                  return (
                    <tr key={match.code}>
                      <td className="at-product">
                        <strong>
                          {match.code} · {kg(match.quantity)}
                        </strong>
                        <span>
                          {dataLabel(match.crop)} {dataLabel(match.variety)} · {perKg(match.clearingPrice)} · {match.sessionCode} · {match.deliveryLocation}, {match.deliveryWindow}
                        </span>
                      </td>
                      <td className="at-plain">{match.buyer}</td>
                      <td className="at-num">{vnd(match.total)}</td>
                      <td className="at-plain">
                        {t("supplier.sellOrders.buyerYou", { buyerSide: codeLabel(match.buyerSide), supplier: codeLabel(match.supplier) })}
                        {mine && (
                          <small>
                            {" "}
                            · <TimeLeft until={match.deadline} prefix="" /> {t("supplier.sellOrders.left")}
                          </small>
                        )}
                      </td>
                      <td>
                        <Pill tone={MATCH_TONE[match.status]}>{MATCH_LABEL[match.status]}</Pill>
                        {match.reason && <small> {match.reason}</small>}
                      </td>
                      <td className="at-action">
                        {mine && (
                          <span className="lc-inline-actions">
                            <button
                              type="button"
                              className="ph-btn ph-btn--primary"
                              onClick={() => {
                                const result = confirmMatch(match.code);
                                setProblem(result.ok ? {} : result.errors);
                              }}
                            >
                              {t("common.confirm")}
                            </button>
                            <button type="button" className="ph-btn" onClick={() => setRejecting(match.code)}>
                              {t("common.reject")}
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <ReasonDialog
        open={!!rejecting}
        title={t("supplier.sellOrders.rejectRejecting", { rejecting })}
        text={t("supplier.sellOrders.kilogramsGoBackSellOrderLot")}
        confirmLabel={t("common.rejectResult")}
        danger
        onClose={() => setRejecting(null)}
        onConfirm={(reason) => {
          const result = rejectMatch(rejecting!, reason);
          return result.ok ? null : result.errors;
        }}
      />
    </main>
  );
}

function SellForm({ lotCode, onDone }: { lotCode: string; onDone: () => void }) {
  const data = useSupplierData();
  const lots = data.lots.filter(lotTradable);
  const [draft, setDraft] = useState<SellDraft>({ lotCode: lotCode || lots[0]?.code || "", quantity: 0, minPrice: 0, availableFrom: todayIso(), availableUntil: addDays(todayIso(), 5), timeInForce: "DAY", deliveryTerms: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof SellDraft>(key: K, value: SellDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const lot = data.lots.find((item) => item.code === draft.lotCode);
  return (
    <form
      className="ph-card bf-section lc-form"
      onSubmit={(event) => {
        event.preventDefault();
        const result = placeSellOrder(draft);
        if (result.ok) onDone();
        else setErrors(result.errors);
      }}
    >
      <h2>{t("supplier.sellOrders.newSellOrder")}</h2>
      <SellingGate />
      <div className="bf-grid">
        <Field label={t("common.supplyLot")} error={errors.lotCode}>
          <select value={draft.lotCode} onChange={(e) => set("lotCode", e.target.value)}>
            <option value="">{t("common.choose")}</option>
            {lots.map((item) => <option key={item.code} value={item.code}>{t("supplier.common.codeCropVarietyItemFree", { code: item.code, crop: dataLabel(item.crop), variety: dataLabel(item.variety), item: kg(lotAvailable(item)) })}</option>)}
          </select>
        </Field>
        <Field label={t("common.quantityKg")} error={errors.quantity} hint={lot ? t("supplier.sellOrders.freeOnTheLot", { lot: kg(lotAvailable(lot)) }) : undefined}>
          <input type="number" min={0} value={draft.quantity || ""} onChange={(e) => set("quantity", Number(e.target.value))} />
        </Field>
        <Field label={t("supplier.sellOrders.lowestPriceAcceptPerKg")} error={errors.minPrice}>
          <input type="number" min={0} value={draft.minPrice || ""} onChange={(e) => set("minPrice", Number(e.target.value))} />
        </Field>
        <Field label={t("supplier.sellOrders.supplyFrom")} error={errors.availableFrom}>
          <input type="date" value={draft.availableFrom} onChange={(e) => set("availableFrom", e.target.value)} />
        </Field>
        <Field label={t("supplier.sellOrders.supplyUntil")}>
          <input type="date" value={draft.availableUntil} onChange={(e) => set("availableUntil", e.target.value)} />
        </Field>
        <Field label={t("supplier.sellOrders.staysInTheBook")}>
          <select value={draft.timeInForce} onChange={(e) => set("timeInForce", e.target.value as SellDraft["timeInForce"])}>
            <option value="DAY">{t("supplier.sellOrders.nextSessionOnly")}</option>
            <option value="GTC">{t("common.untilADate")}</option>
          </select>
        </Field>
        {draft.timeInForce === "GTC" && (
          <Field label={t("common.until")} error={errors.validUntil}>
            <input type="date" value={draft.validUntil ?? ""} onChange={(e) => set("validUntil", e.target.value)} />
          </Field>
        )}
        <Field label={t("supplier.sellOrders.deliveryTermsOptional")} wide>
          <input value={draft.deliveryTerms ?? ""} onChange={(e) => set("deliveryTerms", e.target.value)} />
        </Field>
      </div>
      <FormProblem errors={errors} />
      <div className="bf-actions">
        <button type="button" className="ph-btn" onClick={onDone}>
          {t("common.cancel")}
        </button>
        <button type="submit" className="ph-btn ph-btn--primary">
          {t("supplier.sellOrders.placeSellOrder")}
        </button>
      </div>
    </form>
  );
}

// Market board: a price board in the style of a stock exchange. Overview charts on top; below, one
// row per sell order (a seller's offer at an asking price), filtered by product. Nothing on a row
// navigates except its Buy button, which opens the buy-order form prefilled from the row. A buy
// order joins the next matching session; a bid at or above the ask can match, and trades happen at
// the session's clearing price (see model/engine.ts).
import { useMemo, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUp, BadgeCheck, Gavel } from "lucide-react";
import { Link } from "react-router-dom";
import { useNow } from "@/components/orders/useNow";
import { GRADE_LABEL, zoneLabel } from "../model/catalog";
import type { AskRow, CropStat } from "../model/prices";
import { upcomingSlot } from "../model/store";
import { formatTime } from "../model/time";
import { kg } from "../ui/format";
import { Seller } from "../ui/Seller";
import { MarketOverview } from "./MarketOverview";
import "../styles/MarketBoard.css";
import { dataLabel, LOCALE, t } from "@/i18n";

type SortKey = "product" | "ask" | "vs" | "qty" | "days";
type Sort = { key: SortKey; dir: 1 | -1 };

const SESSION_NAME = { MORNING: t("buyer.common.morning"), MIDDAY: t("buyer.common.midday"), AFTERNOON: t("buyer.common.afternoon") } as const;
const money = (value: number) => value.toLocaleString(LOCALE);
const signed = (value: number, digits = 2) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}%`;
const toneOf = (value?: number) => (value === undefined || Math.abs(value) < 0.005 ? "flat" : value > 0 ? "up" : "down");
const productName = (row: Pick<AskRow, "crop" | "variety">) => [dataLabel(row.crop), row.variety && dataLabel(row.variety)].filter(Boolean).join(" · ");

function clock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60].map((part) => String(part).padStart(2, "0")).join(":");
}

/** Counts down to when the next session stops taking orders. Its own component: it ticks every second. */
function NextSession() {
  const now = useNow(1000);
  const slot = upcomingSlot(now);
  const left = slot.cutoff - now;
  return (
    <div>
      <dt>{t("buyer.marketBoard.nextSession", { sessionName: SESSION_NAME[slot.type] })}</dt>
      <dd>
        {left > 0 ? (
          <>
            {t("buyer.marketBoard.ordersCloseIn")} <span className="is-flat">{clock(left)}</span>
          </>
        ) : (
          <>{t("buyer.marketBoard.matchingAt", { scheduled: formatTime(slot.scheduled) })}</>
        )}
      </dd>
    </div>
  );
}

function SortHead({ label, sortKey, sort, onSort, left }: { label: string; sortKey: SortKey; sort: Sort; onSort: (key: SortKey) => void; left?: boolean }) {
  const active = sort.key === sortKey;
  return (
    <th scope="col" className={left ? "mb-left" : undefined} aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
      <button type="button" className={active ? "mb-sort is-active" : "mb-sort"} onClick={() => onSort(sortKey)}>
        {label}
        {active && (sort.dir === 1 ? <ArrowUp size={11} aria-hidden="true" /> : <ArrowDown size={11} aria-hidden="true" />)}
      </button>
    </th>
  );
}

export function MarketBoard({
  rows,
  stats,
  crop,
  onCrop,
  position,
}: {
  rows: AskRow[];
  stats: CropStat[];
  /** Selected product, or "" for all. */
  crop: string;
  onCrop: (crop: string) => void;
  /** The signed-in buyer's own open buy orders for the selected product. */
  position?: { orders: number; kg: number };
}) {
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sort, setSort] = useState<Sort>({ key: "product", dir: 1 });

  const totals = useMemo(() => {
    const supply = stats.reduce((sum, stat) => sum + stat.supply, 0);
    const demand = stats.reduce((sum, stat) => sum + stat.demand, 0);
    const up = stats.filter((stat) => toneOf(stat.changePct) === "up").length;
    const down = stats.filter((stat) => toneOf(stat.changePct) === "down").length;
    return { supply, demand, up, down, flat: stats.length - up - down };
  }, [stats]);

  const shown = useMemo(() => {
    const order = new Map(stats.map((stat, index) => [stat.crop, index]));
    const pick: Record<SortKey, (row: AskRow) => number> = {
      product: (row) => order.get(row.crop) ?? 99,
      ask: (row) => row.ask,
      vs: (row) => row.vsReference ?? Number.POSITIVE_INFINITY,
      qty: (row) => row.remaining,
      days: (row) => row.daysLeft,
    };
    return rows
      .filter((row) => (!crop || row.crop === crop) && (!verifiedOnly || row.verified))
      .sort((a, b) => (pick[sort.key](a) - pick[sort.key](b)) * sort.dir || a.ask - b.ask || a.priorityTime - b.priorityTime);
  }, [rows, stats, crop, verifiedOnly, sort]);

  const onSort = (key: SortKey) => setSort((current) => (current.key === key ? { key, dir: current.dir === 1 ? -1 : 1 } : { key, dir: 1 }));

  return (
    <section className="mb-board" aria-labelledby="mb-title">
      <header className="mb-strip">
        <div className="mb-strip-title">
          <h2 id="mb-title">{t("buyer.marketBoard.marketBoard")}</h2>
          <small>{t("buyer.marketBoard.sellersAskingPricesMatchedSessions")}</small>
        </div>
        <dl className="mb-stats">
          <div>
            <dt>{t("buyer.marketBoard.offered")}</dt>
            <dd>{kg(totals.supply)}</dd>
          </div>
          <div>
            <dt>{t("buyer.marketBoard.waitingToBuy")}</dt>
            <dd>{kg(totals.demand)}</dd>
          </div>
          <div>
            <dt>{t("buyer.marketBoard.products")}</dt>
            <dd>
              <span className="is-up">{totals.up}</span> / <span className="is-flat">{totals.flat}</span> / <span className="is-down">{totals.down}</span>
            </dd>
          </div>
          <NextSession />
        </dl>
      </header>

      <MarketOverview stats={stats} onPick={onCrop} />

      <div className="mb-toolbar">
        <div className="mb-chips" role="group" aria-label={t("common.product")}>
          <button type="button" className={!crop ? "mb-chip is-active" : "mb-chip"} onClick={() => onCrop("")}>
            {t("common.all")} <span>{rows.length}</span>
          </button>
          {stats
            .filter((stat) => stat.offers > 0 || stat.crop === crop)
            .map((stat) => (
              <button key={stat.crop} type="button" className={crop === stat.crop ? "mb-chip is-active" : "mb-chip"} onClick={() => onCrop(stat.crop)}>
                {dataLabel(stat.crop)} <span>{stat.offers}</span>
              </button>
            ))}
        </div>
        <label className="mb-check">
          <input type="checkbox" checked={verifiedOnly} onChange={(event) => setVerifiedOnly(event.target.checked)} /> {t("buyer.marketBoard.verifiedQualityOnly")}
        </label>
      </div>

      {crop && position && position.orders > 0 && (
        <p className="mb-position">
          {t("buyer.marketBoard.openBuyOrders")} <strong>{dataLabel(crop)}</strong>: <strong>{kg(position.kg)}</strong> {t("buyer.marketBoard.inOrders", { orders: position.orders, pluralSuffix: position.orders === 1 ? "" : "s" })}
          <Link to="/buyer/orders">{t("buyer.marketBoard.manageOrders")}</Link>
        </p>
      )}

      <div className="mb-table-wrap">
        <table className="mb-table">
          <thead>
            <tr>
              <th scope="col" className="mb-left">{t("buyer.common.seller")}</th>
              <SortHead label={t("common.product")} sortKey="product" sort={sort} onSort={onSort} left />
              <SortHead label={t("buyer.marketBoard.askPerKg")} sortKey="ask" sort={sort} onSort={onSort} />
              <SortHead label={t("buyer.marketBoard.vsLast")} sortKey="vs" sort={sort} onSort={onSort} />
              <SortHead label={t("buyer.marketBoard.qtyKg")} sortKey="qty" sort={sort} onSort={onSort} />
              <SortHead label={t("buyer.marketBoard.freshFor")} sortKey="days" sort={sort} onSort={onSort} />
              <th scope="col" className="mb-left">{t("common.quality")}</th>
              <th scope="col" className="mb-left">{t("buyer.common.shipsFrom")}</th>
              <th scope="col"><span className="mb-sr">{t("common.buy")}</span></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => {
              const tone = toneOf(row.vsReference);
              const buy = new URLSearchParams({ crop: row.crop, grade: row.grade, price: String(row.ask), qty: String(row.remaining), ...(row.variety ? { variety: row.variety } : {}) });
              return (
                <tr key={row.code} className="mb-row">
                  <th scope="row" className="mb-left">
                    <Seller name={row.seller} />
                  </th>
                  <td className="mb-left">
                    <span className="mb-name">{productName(row)}</span>
                    <small>{GRADE_LABEL[row.grade]}</small>
                  </td>
                  <td className="mb-last">{money(row.ask)}</td>
                  <td className={`is-${tone}`} title={row.reference ? t("buyer.marketBoard.lastSessionPerKg", { reference: money(row.reference) }) : t("buyer.marketBoard.noSessionPriceProductYet")}>
                    {row.vsReference === undefined ? "—" : signed(row.vsReference)}
                  </td>
                  <td>{money(row.remaining)}</td>
                  <td className={row.daysLeft <= 1 ? "is-down" : row.daysLeft <= 3 ? "is-flat" : undefined}>{row.daysLeft <= 0 ? t("common.today") : t("buyer.marketBoard.countDays", { count: row.daysLeft })}</td>
                  <td className="mb-left">
                    <span className="mb-tags">
                      {row.verified && (
                        <span className="mb-tag is-verified" title={t("buyer.marketBoard.qualityDocumentsChecked")}>
                          <BadgeCheck size={12} aria-hidden="true" /> {t("common.verified")}
                        </span>
                      )}
                      {row.certifications.map((cert) => (
                        <span key={cert} className="mb-tag">{dataLabel(cert)}</span>
                      ))}
                      {row.auctionCode && (
                        <span className="mb-tag is-auction" title={t("buyer.marketBoard.lotAlsoUpAuction")}>
                          <Gavel size={12} aria-hidden="true" /> {t("common.auction")}
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="mb-left mb-muted">{zoneLabel(row.zone)}</td>
                  <td>
                    <Link
                      to={`/buyer/orders/new?${buy.toString()}`}
                      className="mb-buy"
                      data-agent={`Buy ${productName(row)} from ${row.seller}`}
                      title={t("buyer.marketBoard.placeBuyOrderPrefilledAsk", { row: productName(row) })}
                    >
                      {t("common.buy")} <ArrowRight size={13} />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {shown.length === 0 && (
          <p className="mb-empty">
            {t("buyer.marketBoard.placeBuyOrderWaitsBookMatches", { emptyNote: crop ? t("buyer.marketBoard.noSellerOfferingRightNow", { crop: dataLabel(crop) }) : t("buyer.marketBoard.noSellerOfferingAnythingRightNow") })}
          </p>
        )}
      </div>
      <p className="mb-foot">
        {t("buyer.marketBoard.askLowestPriceSellerTakeBuy")}
      </p>
    </section>
  );
}

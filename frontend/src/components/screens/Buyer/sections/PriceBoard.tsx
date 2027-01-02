// Market prices published after each matching session (FR-B3.3-22): the latest clearing price per
// product group, how it moved since the previous session, the recent trend, and a one-click buy order.
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus } from "lucide-react";
import { Link } from "react-router-dom";
import { Sparkline } from "@/components/market/Sparkline";
import { GRADE_LABEL } from "../model/catalog";
import { formatDateTime } from "../model/time";
import type { ClearingPrice } from "../model/types";
import { kg } from "../ui/format";
import { dataLabel, LOCALE, t } from "@/i18n";

type Group = { key: string; latest: ClearingPrice; history: ClearingPrice[]; change?: number };

function groupPrices(prices: ClearingPrice[]): Group[] {
  const groups = new Map<string, ClearingPrice[]>();
  for (const price of [...prices].sort((a, b) => a.at - b.at)) {
    const key = [price.crop, price.variety ?? "*", price.grade, price.zone].join("|");
    groups.set(key, [...(groups.get(key) ?? []), price]);
  }
  return [...groups.entries()]
    .map(([key, history]) => {
      const latest = history[history.length - 1];
      const previous = history[history.length - 2];
      return { key, latest, history: history.slice(-8), change: previous ? latest.price - previous.price : undefined };
    })
    .sort((a, b) => b.latest.at - a.latest.at);
}

export function PriceTable({ prices, limit }: { prices: ClearingPrice[]; limit?: number }) {
  const groups = groupPrices(prices).slice(0, limit);
  if (groups.length === 0) return <p className="ph-empty">{t("buyer.priceBoard.noSessionPublishedPriceYet")}</p>;
  return (
    <ul className="pb-list">
      {groups.map(({ key, latest, history, change }) => {
        const tone = change === undefined || change === 0 ? "flat" : change > 0 ? "up" : "down";
        const Icon = tone === "up" ? ArrowUpRight : tone === "down" ? ArrowDownRight : Minus;
        const buy = new URLSearchParams({ crop: latest.crop, grade: latest.grade, price: String(latest.price), ...(latest.variety ? { variety: latest.variety } : {}) });
        return (
          <li key={key} className="pb-row">
            <span className="pb-product">
              <strong>{dataLabel(latest.crop)}</strong>
              <small>
                {[latest.variety, GRADE_LABEL[latest.grade]].filter(Boolean).join(" · ")}
              </small>
            </span>
            <span className="pb-price">
              <strong>{latest.price.toLocaleString(LOCALE)}</strong>
              <small>{t("common.dongPerKg")}</small>
            </span>
            <span className={`pb-change pb-change--${tone}`}>
              <Icon size={14} aria-hidden="true" />
              {change === undefined ? t("common.new") : change === 0 ? t("buyer.priceBoard.noChange") : `${change > 0 ? "+" : "−"}${Math.abs(change).toLocaleString(LOCALE)}`}
            </span>
            <Sparkline values={history.map((item) => item.price)} />
            <span className="pb-meta">
              {kg(latest.volume)}
              <small>{formatDateTime(latest.at)}</small>
            </span>
            <Link to={`/buyer/orders/new?${buy.toString()}`} className="ph-btn pb-buy" title={t("buyer.priceBoard.placeBuyOrderUpPerKg", { price: latest.price.toLocaleString(LOCALE) })}>
              {t("common.buy")} <ArrowRight size={14} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

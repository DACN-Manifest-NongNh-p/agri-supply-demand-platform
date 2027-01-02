// The price block of a home page: the latest clearing price of a product and its line over the last sessions.
import { useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { zoneLabel } from "@/components/screens/Buyer/model/catalog";
import { formatDateTime, formatDayMonth, formatKg, formatNumber } from "@/lib/format";
import type { PriceTrend as Trend } from "@/lib/prices";
import { cn } from "@/lib/utils";
import { dataLabel, t } from "@/i18n";
import { DashEmpty } from "./Dashboard";

const STEP = 500;
const nameOf = ({ crop, variety, grade }: Trend) => `${[crop, variety].flatMap((name) => (name ? dataLabel(name) : [])).join(" ")}, ${grade}`;

export function PriceTrend({ trends }: { trends: Trend[] }) {
  const [picked, setPicked] = useState(0);
  const trend = trends[picked] ?? trends[0];
  if (!trend) return <DashEmpty>{t("supplier.home.noPrices")}</DashEmpty>;

  const { points } = trend;
  const last = points.at(-1)!;
  const before = points.at(-2);
  const change = before ? last.price - before.price : 0;
  return (
    <>
      {trends.length > 1 && (
        <ToggleGroup type="single" variant="outline" aria-label={t("supplier.home.produce")} className="flex-wrap gap-2" value={trend.key} onValueChange={(key) => key && setPicked(trends.findIndex((item) => item.key === key))}>
          {trends.map((item) => (
            <ToggleGroupItem key={item.key} value={item.key} className="rounded-full border-border px-3.5 data-[state=on]:border-primary data-[state=on]:bg-secondary data-[state=on]:text-primary">
              {nameOf(item)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <div className="grid flex-1 gap-4 sm:grid-cols-[9.5rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-3 max-sm:flex-row max-sm:flex-wrap max-sm:justify-between">
          <p>
            <strong className="tabular block font-heading text-3xl font-normal text-primary">{formatNumber(last.price)}</strong>
            <span className="text-sm text-muted-foreground">{t("supplier.home.latestSession")}</span>
          </p>
          {before && (
            <p>
              <strong className="tabular block font-semibold">
                {change > 0 && "+"}
                {formatNumber(change)} ({formatNumber(Math.round((Math.abs(change) / before.price) * 1000) / 10)}%)
              </strong>
              <span className="text-sm text-muted-foreground">{t("supplier.home.versusPrevious")}</span>
            </p>
          )}
          <p className="text-sm text-muted-foreground max-sm:w-full">{t("supplier.home.deliveredIn", { zone: zoneLabel(trend.zone) })}</p>
        </div>
        <PriceLine points={points} />
      </div>
    </>
  );
}

/** The axis does not start at zero, so its ends and middle are written. */
function PriceLine({ points }: { points: Trend["points"] }) {
  const prices = points.map((point) => point.price);
  const low = Math.floor(Math.min(...prices) / STEP) * STEP;
  const top = Math.ceil(Math.max(...prices) / STEP) * STEP;
  const high = top === low ? low + STEP : top;
  const x = (index: number) => ((index + 0.5) / points.length) * 100;
  const y = (price: number) => ((high - price) / (high - low)) * 100;
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-sm text-muted-foreground">
      <div className="tabular flex h-40 flex-col justify-between text-right *:h-0 *:leading-0">
        {[high, (high + low) / 2, low].map((price) => (
          <span key={price}>{formatNumber(price)}</span>
        ))}
      </div>
      <div className="relative h-40">
        {[0, 50, 100].map((at) => (
          <span key={at} aria-hidden="true" className="absolute inset-x-0 border-t" style={{ top: `${at}%` }} />
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
          <polyline points={points.map((point, index) => `${x(index)},${y(point.price)}`).join(" ")} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <TooltipProvider>
          {points.map((point, index) => (
            <Tooltip key={point.at}>
              <TooltipTrigger
                type="button"
                aria-label={`${formatDateTime(point.at)}: ${formatNumber(point.price)} ${t("common.dongPerKg")}, ${formatKg(point.volume)}`}
                className="group/point absolute inset-y-0 rounded-sm outline-none"
                style={{ left: `${(index / points.length) * 100}%`, width: `${100 / points.length}%` }}
              >
                <span
                  className={cn("absolute left-1/2 size-2.5 -translate-1/2 rounded-full border-2 border-primary bg-card group-hover/point:bg-primary group-focus-visible/point:ring-3 group-focus-visible/point:ring-ring/60", index === points.length - 1 && "size-3 bg-primary")}
                  style={{ top: `${y(point.price)}%` }}
                />
              </TooltipTrigger>
              <TooltipContent className="tabular block">
                <b className="block font-semibold">
                  {formatNumber(point.price)} {t("common.dongPerKg")}
                </b>
                {formatDateTime(point.at)}
                <span className="block">{formatKg(point.volume)}</span>
              </TooltipContent>
            </Tooltip>
          ))}
        </TooltipProvider>
      </div>
      <div className="col-start-2 mt-2.5 flex" aria-hidden="true">
        {points.map((point, index) => {
          const day = formatDayMonth(point.at);
          return (
            <span key={point.at} className="tabular min-w-0 flex-1 text-center whitespace-nowrap max-sm:text-xs max-sm:tracking-tighter">
              {index === 0 || day !== formatDayMonth(points[index - 1].at) ? day : ""}
            </span>
          );
        })}
      </div>
    </div>
  );
}

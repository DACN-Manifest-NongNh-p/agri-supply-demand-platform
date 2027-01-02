import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { formatNumber } from "@/lib/format";
import type { Units } from "@/lib/units";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** How a clearing price moved since the session before: an arrow and a sign, never colour alone. */
export function PriceChange({ price, previous, units }: { price: number; previous?: number; units: Units }) {
  if (previous === undefined) return <span className="text-muted-foreground">{t("buyer.priceBoard.newGroup")}</span>;
  const change = price - previous;
  if (change === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <Minus aria-hidden className="size-4" /> {t("buyer.priceBoard.noChange")}
      </span>
    );
  }
  const Icon = change > 0 ? ArrowUp : ArrowDown;
  const sign = change > 0 ? "+" : "−";
  return (
    <span className={cn("tabular inline-flex items-center gap-1 font-medium", change > 0 ? "text-destructive" : "text-success")}>
      <Icon aria-hidden className="size-4" />
      {sign}
      {units.number("price", Math.abs(change))} ({sign}
      {formatNumber(Math.round((Math.abs(change) / previous) * 1000) / 10)}%)
    </span>
  );
}

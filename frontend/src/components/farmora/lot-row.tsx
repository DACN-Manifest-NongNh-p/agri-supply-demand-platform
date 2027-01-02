// A lot on offer, as one row of the market list. On a phone the whole row opens the lot.
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { lotName, lotPath, lotPeriod, lotPrice, lotWeight } from "@/lib/supply/lotDisplay";
import type { MarketLotCard } from "@/lib/supply/types";
import { useUnits } from "@/lib/units";
import { dataLabel, t } from "@/i18n";
import { LotPicture } from "./lot-card";
import { IdentityBadge, OriginBadge } from "./trust-labels";
import { PartyLink } from "@/components/parties/PartyLink";

export function LotRow({ lot, actions, to = lotPath(lot), tags }: { lot: MarketLotCard; actions: ReactNode; to?: string; tags?: ReactNode }) {
  const units = useUnits();
  const asking = lotPrice(units, lot);
  const facts: [string, string][] = [
    [t("buyer.supplyMarket.onSale"), lotWeight(units, lot.availableQuantity, lot.quantityUnit)],
    ...(lot.minimumOrderQuantity === null ? [] : [[t("buyer.supplyMarket.orderFrom"), lotWeight(units, lot.minimumOrderQuantity, lot.quantityUnit)] as [string, string]]),
    [t("buyer.supplyMarket.delivery"), lotPeriod(lot)],
  ];
  return (
    <article className="relative flex gap-4 rounded-xl bg-card p-3 ring-1 ring-border max-md:hover:bg-muted">
      <LotPicture lot={lot} className="size-24 shrink-0 rounded-lg md:size-28" />
      <div className="grid min-w-0 flex-1 items-center gap-x-4 gap-y-2 md:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-lg font-semibold">
            <Link to={to} className="outline-none after:absolute after:inset-0 focus-visible:after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/60 md:after:hidden">{lotName(lot)}</Link>
          </h3>
          <p className="text-sm text-muted-foreground max-md:hidden">{[lot.lotCode, lot.gradeName && dataLabel(lot.gradeName), lot.puc && t("buyer.supplyMarket.pucValue", { puc: lot.puc })].filter(Boolean).join(" · ")}</p>
          <p className="text-sm max-md:hidden">
            {lot.supplierName && <PartyLink userId={lot.supplierId} name={lot.supplierName} />}
            {lot.supplierName && lot.province ? " · " : ""}
            {lot.province && dataLabel(lot.province)}
          </p>
          <p className="tabular text-sm md:hidden">{[t("buyer.supplyMarket.quantityLeft", { quantity: lotWeight(units, lot.availableQuantity, lot.quantityUnit) }), lot.province && dataLabel(lot.province)].filter(Boolean).join(" · ")}</p>
          <div className="flex flex-wrap gap-2">
            <IdentityBadge />
            <OriginBadge checked={lot.originChecked} />
            {tags}
          </div>
        </div>
        <dl className="grid gap-1 border-l pl-4 text-sm max-md:hidden">
          {facts.map(([label, value]) => (
            <div key={label} className="flex gap-3">
              <dt className="w-16 shrink-0 text-muted-foreground">{label}</dt>
              <dd className="tabular font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-2 max-md:order-first md:items-end md:border-l md:pl-4 md:text-right">
          <div>
            <p className="tabular text-lg font-semibold text-primary">{asking ?? t("buyer.supplyMarket.negotiable")}</p>
            <p className="text-sm text-muted-foreground max-md:hidden">{asking ? t("buyer.supplyMarket.referencePrice") : t("buyer.supplyMarket.quotedByQuantity")}</p>
          </div>
          <div className="max-md:hidden">{actions}</div>
        </div>
      </div>
    </article>
  );
}

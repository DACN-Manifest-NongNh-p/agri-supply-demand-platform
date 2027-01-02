// A lot on offer, as a card of the market grid. The list view (lot-row.tsx) shows the same facts side by side.
import type { ReactNode } from "react";
import { cropOf, cropTint } from "@/lib/crops";
import { marketApi, useProtectedImage } from "@/lib/supply/api";
import { lotName, lotPeriod, lotPrice, lotWeight } from "@/lib/supply/lotDisplay";
import type { MarketLotCard } from "@/lib/supply/types";
import { useUnits } from "@/lib/units";
import { cn } from "@/lib/utils";
import { dataLabel, t } from "@/i18n";
import { CropArt } from "./crop-art";
import { IdentityBadge, OriginBadge } from "./trust-labels";
import { PartyLink } from "@/components/parties/PartyLink";

/** The photo of the lot if it has one, otherwise the drawing of its fruit. */
export function LotPicture({ lot, className, children }: { lot: MarketLotCard; className?: string; children?: ReactNode }) {
  const image = useProtectedImage(lot.imageEvidenceId ? marketApi.evidencePath(lot.lotCode, lot.imageEvidenceId) : null);
  const crop = cropOf(lot.productName);
  return (
    <div className={cn("relative overflow-hidden", className)} style={cropTint(crop, 24)}>
      {image ? <img src={image} alt={t("buyer.supplyMarket.photoOfLot", { name: lotName(lot) })} className="size-full object-cover" /> : <CropArt crop={crop} className="absolute inset-0 m-auto size-4/5" />}
      {children}
    </div>
  );
}

const chip = "rounded-full bg-card/90 px-2.5 py-0.5 text-xs font-semibold text-foreground";

export function LotCard({ lot, actions, tags }: { lot: MarketLotCard; actions: ReactNode; tags?: ReactNode }) {
  const units = useUnits();
  const asking = lotPrice(units, lot);
  return (
    <article className="flex flex-col overflow-hidden rounded-xl bg-card ring-1 ring-border">
      <LotPicture lot={lot} className="h-40">
        <span className={cn(chip, "tabular absolute top-3 left-3")}>{t("buyer.supplyMarket.quantityLeft", { quantity: lotWeight(units, lot.availableQuantity, lot.quantityUnit) })}</span>
        {lot.puc && <span className={cn(chip, "absolute right-3 bottom-3")}>{t("buyer.supplyMarket.pucValue", { puc: lot.puc })}</span>}
      </LotPicture>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="text-lg font-semibold">{lotName(lot)}</h3>
          <p className="text-sm text-muted-foreground">{[lot.lotCode, lot.gradeName && dataLabel(lot.gradeName)].filter(Boolean).join(" · ")}</p>
        </div>
        <div>
          <p className="tabular text-2xl font-semibold text-primary">{asking ?? t("buyer.supplyMarket.negotiable")}</p>
          <p className="text-sm text-muted-foreground">
            {asking ? t("buyer.supplyMarket.referencePrice") : t("buyer.supplyMarket.quotedByQuantity")}
            {lot.minimumOrderQuantity !== null && ` · ${t("buyer.supplyMarket.orderFromValue", { quantity: lotWeight(units, lot.minimumOrderQuantity, lot.quantityUnit) })}`}
          </p>
        </div>
        <div className="text-sm">
          <p>
            {lot.supplierName && <PartyLink userId={lot.supplierId} name={lot.supplierName} />}
            {lot.supplierName && lot.province ? " · " : ""}
            {lot.province && dataLabel(lot.province)}
          </p>
          <p className="tabular text-muted-foreground">{t("buyer.supplyMarket.deliveryPeriod", { period: lotPeriod(lot) })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <IdentityBadge />
          <OriginBadge checked={lot.originChecked} />
          {tags}
        </div>
        <div className="mt-auto flex gap-2 border-t pt-3 *:flex-1">{actions}</div>
      </div>
    </article>
  );
}

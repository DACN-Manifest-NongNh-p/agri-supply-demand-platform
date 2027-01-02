// The server writes an order's delivery and quality sentences with codes and machine dates in them.
import { formatCalendarDate } from "@/lib/format";
import { DELIVERY_LABEL } from "@/lib/supply/labels";
import type { DeliveryMethod } from "@/lib/supply/types";
import { serverText, t } from "@/i18n";

export function deliveryText(terms: string): string {
  return serverText(terms)
    .replace(/\((SUPPLIER_DELIVERY|BUYER_PICKUP|THIRD_PARTY_LOGISTICS)\)/, (_, method: DeliveryMethod) => `(${DELIVERY_LABEL[method]})`)
    .replace(/\d{4}-\d{2}-\d{2}/g, (day) => formatCalendarDate(day));
}

export function qualityText(terms: string): string {
  return serverText(terms).replace(/^Lot (LOT-[\d-]+), grade ([^,;]+)/, (_, lot: string, grade: string) => t("common.lotAndGrade", { lot, grade }));
}

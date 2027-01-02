// How the facts of a lot on the market are written: its name, quantities and price in the viewer's unit, and dates.
import { formatCalendarDate, formatDayMonth, plain } from "@/lib/format";
import type { Units } from "@/lib/units";
import { dataLabel, localizedName } from "@/i18n";
import { price, qty } from "./labels";
import type { MarketLotCard } from "./types";

/** Kilograms in one unit of quantity, and in the unit a price is quoted for. */
const KG_PER: Record<string, number> = { GRAM: 0.001, KG: 1, YEN: 10, TA: 100, TON: 1000 };
const KG_PER_PRICE: Record<string, number> = { PER_KG: 1, VND_PER_KG: 1, PER_TA: 100, PER_TON: 1000 };

/** A quantity of a lot in the viewer's unit; a lot not counted by weight keeps its own unit. */
export function lotWeight(units: Units, value: number, unit: string) {
  const factor = KG_PER[unit];
  return factor ? units.text("weight", value * factor) : qty(value, unit);
}

/** The asking price in the viewer's unit, or null when the price is to be agreed. */
export function lotPrice(units: Units, lot: MarketLotCard) {
  if (lot.askingPrice === null) return null;
  const factor = KG_PER_PRICE[lot.priceUnit ?? "PER_KG"];
  // A price in another currency keeps its own figure and code: no rate is made up.
  return factor && (!lot.currency || lot.currency === "VND") ? units.text("price", lot.askingPrice / factor) : price(lot.askingPrice, [lot.currency, lot.priceUnit].filter(Boolean).join(" "));
}

/** "Xoài Cát Hòa Lộc": the produce followed by its variety, unless the variety's name already starts with it. */
export function lotName(lot: MarketLotCard) {
  const product = localizedName({ en: lot.productName, vi: lot.productNameVi });
  const variety = dataLabel(lot.varietyName);
  return plain(variety).startsWith(plain(product)) ? variety : `${product} ${variety}`;
}

/** Who reads the market: a buyer shops in it, a supplier only looks prices up. */
export type MarketViewer = "buyer" | "supplier";
export const marketPath = (viewer: MarketViewer) => `/${viewer}/market`;
export const lotPath = (lot: MarketLotCard, viewer: MarketViewer = "buyer") => `${marketPath(viewer)}/${encodeURIComponent(lot.lotCode)}`;

/** An ISO date without a time is read as a local date, so that it does not move a day west of Greenwich. */
const local = (iso: string) => new Date(`${iso}T00:00:00`);
export const lotPeriod = (lot: MarketLotCard) => `${formatDayMonth(local(lot.availableFrom))} – ${formatCalendarDate(local(lot.availableUntil))}`;

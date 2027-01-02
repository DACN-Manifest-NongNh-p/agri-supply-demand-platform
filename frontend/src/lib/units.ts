// Units of the measures in tables and lot lists. Weights are kept in kg, prices in ₫/kg; the viewer may read them in tonnes.
import { useSyncExternalStore } from "react";
import { formatNumber } from "./format";
import { t, translated } from "@/i18n";

export type Kind = "weight" | "price" | "money";
export type Weight = "kg" | "t";

const KEY = "farmora.weightUnit";
/** How one displayed unit relates to the stored figure: a tonne holds 1000 kg and costs 1000 times the price of a kg. */
const FACTOR: Record<Weight, Record<Kind, number>> = { kg: { weight: 1, price: 1, money: 1 }, t: { weight: 1 / 1000, price: 1000, money: 1 } };

function make(weight: Weight) {
  const unit: Record<Kind, string> = weight === "kg"
    ? { weight: t("common.kg"), price: t("common.dongPerKg"), money: "₫" }
    : { weight: t("supply.t"), price: t("buyer.priceBoard.dongPerTonne"), money: "₫" };
  const number = (kind: Kind, value: number) => formatNumber(value * FACTOR[weight][kind]);
  return { weight, unit, /** The figure alone, for a column whose header holds the unit. */ number, text: (kind: Kind, value: number) => `${number(kind, value)} ${unit[kind]}` };
}
export type Units = ReturnType<typeof make>;

const UNITS: Record<Weight, Units> = translated(() => ({ kg: make("kg"), t: make("t") }));

function stored(): Weight {
  try {
    return localStorage.getItem(KEY) === "t" ? "t" : "kg";
  } catch {
    return "kg";
  }
}

let current = stored();
const listeners = new Set<() => void>();

export function setWeightUnit(weight: Weight) {
  current = weight;
  try {
    localStorage.setItem(KEY, weight);
  } catch {
    // Storage blocked or full: the choice lives for this visit only.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The unit chosen by the viewer; every table and list that uses it changes together. */
export const useUnits = (): Units => UNITS[useSyncExternalStore(subscribe, () => current)];

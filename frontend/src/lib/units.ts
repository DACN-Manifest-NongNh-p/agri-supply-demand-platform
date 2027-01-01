// Units of the measures in tables. Weights are kept in kg, prices in ₫/kg.
import { formatNumber } from "./format";
import { t } from "@/i18n";

export type Kind = "weight" | "price" | "money";

const UNIT: Record<Kind, string> = { weight: t("common.kg"), price: t("common.dongPerKg"), money: "₫" };

const units = {
  unit: UNIT,
  /** The figure alone, for a column whose header holds the unit. */
  number: (_kind: Kind, value: number) => formatNumber(value),
  text: (kind: Kind, value: number) => `${formatNumber(value)} ${UNIT[kind]}`,
};
export type Units = typeof units;

/** A hook, so that a unit chosen by the viewer can be added without changing the tables. */
export const useUnits = (): Units => units;

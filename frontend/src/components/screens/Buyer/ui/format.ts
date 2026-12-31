import { formatKg, formatVnd } from "@/lib/format";
import { useBuyerData, verificationBlock } from "../model/store";
import { LOCALE, t } from "@/i18n";

export const kg = (value: number) => formatKg(value);
export const vnd = (value: number) => formatVnd(value);
export const perKg = (value: number) => t("common.pricePerKg", { value: value.toLocaleString(LOCALE) });

/** True when the buyer may make trading commitments right now. */
export function useVerified() {
  useBuyerData();
  return verificationBlock() === null;
}

import type { ClearingPrice } from "./types";

/** Latest published price per group, newest first. */
export function latestPrices(prices: ClearingPrice[]) {
  const seen = new Map<string, ClearingPrice>();
  for (const price of [...prices].sort((a, b) => b.at - a.at)) {
    const key = [price.crop, price.variety ?? "*", price.grade, price.zone].join("|");
    if (!seen.has(key)) seen.set(key, price);
  }
  return [...seen.values()];
}

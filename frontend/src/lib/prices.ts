// Clearing prices of past sessions, grouped for the price block of a home page.
import type { ClearingPrice } from "@/components/screens/Buyer/model/types";
import { plain } from "@/lib/format";

/** One product, grade and delivery zone, with its latest sessions from the oldest to the newest. */
export type PriceTrend = { key: string; crop: string; variety?: string; grade: string; zone: string; points: ClearingPrice[] };

const GROUPS = 3;
const SESSIONS = 8;

/** Every product, grade and zone with its latest sessions. */
export function priceGroups(prices: ClearingPrice[]): PriceTrend[] {
  const groups = new Map<string, PriceTrend>();
  for (const price of [...prices].sort((a, b) => a.at - b.at)) {
    const { crop, variety, grade, zone } = price;
    const key = [crop, variety, grade, zone].join("|");
    const group = groups.get(key) ?? { key, crop, variety, grade, zone, points: [] };
    group.points.push(price);
    groups.set(key, group);
  }
  return [...groups.values()].map((group) => ({ ...group, points: group.points.slice(-SESSIONS) }));
}

/** Groups the prices, those of `products` first, then the most recently traded. Names match with or without accents. */
export function priceTrends(prices: ClearingPrice[], products: { name: string; variety?: string | null }[]): PriceTrend[] {
  const wanted = (group: PriceTrend) =>
    products.some(({ name, variety }) => plain(name) === plain(group.crop) && (!group.variety || !variety || plain(variety) === plain(group.variety)));
  const latest = (group: PriceTrend) => group.points.at(-1)!.at;
  const all = priceGroups(prices).sort((a, b) => latest(b) - latest(a));
  return [...all.filter(wanted), ...all.filter((group) => !wanted(group))].slice(0, GROUPS);
}

// Filters of a list page, kept in the URL so a link (from the top bar, a dashboard tile) opens the page
// already filtered, and the back button restores the previous filter.
import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";

export type Option = { value: string; label: string };

/** One control of the filter modal. A date range uses `${key}From` and `${key}To`. */
export type FilterDef =
  | { kind: "search"; key: string; label: string; placeholder?: string }
  | { kind: "select"; key: string; label: string; options: Option[]; all?: string }
  | { kind: "date-range"; key: string; label: string };

export type FilterValues = Record<string, string>;

export const fromKey = (key: string) => `${key}From`;
export const toKey = (key: string) => `${key}To`;

/** Every URL key the definitions use. */
export function filterKeys(defs: FilterDef[]) {
  return defs.flatMap((def) => (def.kind === "date-range" ? [fromKey(def.key), toKey(def.key)] : [def.key]));
}

/** The values from the URL, with defaults for keys that are not set. */
export function useUrlFilters(defs: FilterDef[], defaults: FilterValues = {}) {
  const [params, setParams] = useSearchParams();
  const keys = filterKeys(defs);
  const serial = keys.map((key) => `${key}=${params.get(key) ?? ""}`).join("&");
  const values = useMemo(() => {
    const out: FilterValues = {};
    for (const key of keys) out[key] = params.get(key) ?? defaults[key] ?? "";
    return out;
    // `serial` stands for the params that matter here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serial]);

  const apply = (next: FilterValues) => {
    const out = new URLSearchParams(params);
    for (const key of keys) {
      const value = next[key] ?? "";
      if (value && value !== (defaults[key] ?? "")) out.set(key, value);
      else if (value === "" && defaults[key]) out.set(key, "");
      else out.delete(key);
    }
    setParams(out, { replace: true });
  };
  return { values, apply, defaults };
}

/** How many filters differ from the defaults (shown on the Filters button). */
export function activeCount(defs: FilterDef[], values: FilterValues, defaults: FilterValues = {}) {
  return defs.filter((def) =>
    def.kind === "date-range"
      ? !!(values[fromKey(def.key)] || values[toKey(def.key)])
      : (values[def.key] ?? "") !== (defaults[def.key] ?? ""),
  ).length;
}

/** True when the text holds every word of the query, accents and case ignored. */
export function matchesText(query: string, ...fields: (string | number | null | undefined)[]) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = fold(fields.filter((field) => field !== null && field !== undefined).join(" "));
  return words.every((word) => text.includes(word));
}

export function fold(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
}

/** True when the moment falls in [from, to] (whole days, either end optional). */
export function inDateRange(at: string | number | null | undefined, from: string, to: string) {
  if (!from && !to) return true;
  if (at === null || at === undefined || at === "") return false;
  const time = typeof at === "number" ? at : Date.parse(at);
  if (from && time < Date.parse(`${from}T00:00:00`)) return false;
  if (to && time > Date.parse(`${to}T23:59:59.999`)) return false;
  return true;
}

// Search, sort, tab, page and filters of a list page, kept in the address (ruleFe.md L-07).
import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

type Value = string | number | null | undefined;

export function useListParams<F extends string>(filterKeys: readonly F[], defaults: { sort: string; tab?: string }) {
  const [params, setParams] = useSearchParams();

  const q = params.get("q") ?? "";
  const sort = params.get("sort") ?? defaults.sort;
  const tab = params.get("tab") ?? defaults.tab ?? "";
  const page = Math.max(1, Number(params.get("page") ?? "1") || 1);
  const key = params.toString();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filters = useMemo(() => Object.fromEntries(filterKeys.map((name) => [name, params.get(name) ?? ""])) as Record<F, string>, [key]);
  const activeFilters = filterKeys.filter((name) => filters[name] !== "").length;

  /** Writes the changes; a default value is left out of the address. Anything but the page sends the list to page 1. */
  const update = useCallback(
    (changes: Record<string, Value>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          Object.entries(changes).forEach(([name, value]) => {
            const text = value === null || value === undefined ? "" : String(value);
            const isDefault = (name === "sort" && text === defaults.sort) || (name === "tab" && text === (defaults.tab ?? "")) || (name === "page" && text === "1");
            if (text === "" || isDefault) next.delete(name);
            else next.set(name, text);
          });
          if (!("page" in changes)) next.delete("page");
          return next;
        },
        { replace: true },
      );
    },
    [setParams, defaults.sort, defaults.tab],
  );

  return {
    q,
    sort,
    tab,
    page,
    filters,
    activeFilters,
    setQ: (value: string) => update({ q: value }),
    setSort: (value: string) => update({ sort: value }),
    setTab: (value: string) => update({ tab: value }),
    setPage: (value: number) => update({ page: value }),
    setFilters: (values: Partial<Record<F, string>>) => update(values),
    clearFilters: () => update(Object.fromEntries(filterKeys.map((name) => [name, null]))),
  };
}

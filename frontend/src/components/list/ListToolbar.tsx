// Search, sort and the Filters button of a list page.
import { useEffect, useRef, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import "./list.css";
import { t } from "@/i18n";

export type SortOption = { value: string; label: string };

type Props = {
  q: string;
  onQ: (value: string) => void;
  placeholder: string;
  sort: string;
  sortOptions: SortOption[];
  onSort: (value: string) => void;
  activeFilters: number;
  onOpenFilters: () => void;
};

export function ListToolbar({ q, onQ, placeholder, sort, sortOptions, onSort, activeFilters, onOpenFilters }: Props) {
  const [draft, setDraft] = useState(q);
  const input = useRef<HTMLInputElement>(null);

  // Search 300 ms after the last key.
  useEffect(() => {
    if (draft === q) return;
    const timer = window.setTimeout(() => onQ(draft.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [draft, q, onQ]);

  // "/" focuses the search, unless the user is typing somewhere.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) && !target.isContentEditable) {
        event.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const known = sortOptions.some((option) => option.value === sort);
  return (
    <div className="ls-toolbar">
      <label className="ls-search">
        <Search size={17} aria-hidden="true" />
        <input
          ref={input}
          type="search"
          value={draft}
          placeholder={placeholder}
          aria-label={t("common.search")}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && onQ(draft.trim())}
        />
        {draft ? (
          <button
            type="button"
            className="ls-icon-btn"
            aria-label={t("dataTable.clearSearch")}
            onClick={() => {
              setDraft("");
              onQ("");
            }}
          >
            <X size={15} />
          </button>
        ) : (
          <kbd aria-hidden="true">/</kbd>
        )}
      </label>
      <label className="ls-sort">
        <span>{t("common.sort")}</span>
        <select value={known ? sort : ""} onChange={(event) => onSort(event.target.value)}>
          {!known && <option value="">{t("dataTable.custom")}</option>}
          {sortOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className={activeFilters ? "ls-filter-btn is-on" : "ls-filter-btn"} onClick={onOpenFilters}>
        <SlidersHorizontal size={16} aria-hidden="true" /> {t("common.filters")}
        {activeFilters > 0 && <span className="ls-badge">{activeFilters}</span>}
      </button>
    </div>
  );
}

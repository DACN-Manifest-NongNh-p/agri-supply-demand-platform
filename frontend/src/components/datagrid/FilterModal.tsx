// The Filters button next to a page title, the modal holding every filter of the list (search, value
// lists, date ranges), and the chips of the active filters under the title.
import { useEffect, useRef, useState } from "react";
import { CalendarRange, Filter, RotateCcw, Search, X } from "lucide-react";
import { activeCount, fromKey, toKey, type FilterDef, type FilterValues } from "./filters";
import "./datagrid.css";

type Props = {
  title: string;
  defs: FilterDef[];
  values: FilterValues;
  defaults?: FilterValues;
  onApply: (values: FilterValues) => void;
};

const formatDay = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

/** Ready-made ranges, relative to today. */
const PRESETS = [
  { label: "Today", days: 0 },
  { label: "Last 7 days", days: 6 },
  { label: "Last 30 days", days: 29 },
  { label: "Last 90 days", days: 89 },
];

const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export function FilterButton({ title, defs, values, defaults = {}, onApply }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(values);
  const ref = useRef<HTMLDialogElement>(null);
  const count = activeCount(defs, values, defaults);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const set = (key: string, value: string) => setDraft((current) => ({ ...current, [key]: value }));
  const reset = () => {
    const out: FilterValues = {};
    for (const def of defs) {
      if (def.kind === "date-range") {
        out[fromKey(def.key)] = "";
        out[toKey(def.key)] = "";
      } else out[def.key] = defaults[def.key] ?? "";
    }
    setDraft(out);
  };

  return (
    <>
      <button
        type="button"
        className={count ? "ph-btn dg-filter-btn is-on" : "ph-btn dg-filter-btn"}
        onClick={() => {
          setDraft(values);
          setOpen(true);
        }}
      >
        <Filter size={15} /> Filters
        {count > 0 && <span className="dg-filter-count">{count}</span>}
      </button>

      <dialog
        ref={ref}
        className="dg-modal"
        aria-label={`Filter ${title}`}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === ref.current) setOpen(false);
        }}
      >
        <form
          method="dialog"
          onSubmit={(event) => {
            event.preventDefault();
            onApply(draft);
            setOpen(false);
          }}
        >
          <header className="dg-modal-head">
            <span className="dg-modal-icon" aria-hidden="true">
              <Filter size={18} />
            </span>
            <span>
              <strong>Filter {title.toLowerCase()}</strong>
              <small>Narrow the list, then apply. The filters stay in the page address.</small>
            </span>
            <button type="button" className="ph-btn ph-btn--icon" aria-label="Close" onClick={() => setOpen(false)}>
              <X size={16} />
            </button>
          </header>

          <div className="dg-modal-body">
            {defs.map((def) => {
              if (def.kind === "search") {
                return (
                  <label key={def.key} className="dg-field dg-field--wide">
                    <span>{def.label}</span>
                    <span className="dg-search">
                      <Search size={15} aria-hidden="true" />
                      <input type="search" value={draft[def.key] ?? ""} placeholder={def.placeholder ?? "Type to search"} onChange={(event) => set(def.key, event.target.value)} />
                    </span>
                  </label>
                );
              }
              if (def.kind === "select") {
                return (
                  <label key={def.key} className="dg-field">
                    <span>{def.label}</span>
                    <select value={draft[def.key] ?? ""} onChange={(event) => set(def.key, event.target.value)}>
                      <option value="">{def.all ?? "All"}</option>
                      {def.options.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              }
              const from = fromKey(def.key);
              const to = toKey(def.key);
              return (
                <fieldset key={def.key} className="dg-field dg-field--wide dg-range">
                  <legend>
                    <CalendarRange size={14} aria-hidden="true" /> {def.label}
                  </legend>
                  <div className="dg-range-inputs">
                    <label>
                      <small>From</small>
                      <input type="date" value={draft[from] ?? ""} max={draft[to] || undefined} onChange={(event) => set(from, event.target.value)} />
                    </label>
                    <label>
                      <small>To</small>
                      <input type="date" value={draft[to] ?? ""} min={draft[from] || undefined} onChange={(event) => set(to, event.target.value)} />
                    </label>
                  </div>
                  <div className="dg-presets">
                    {PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          const end = new Date();
                          const start = new Date();
                          start.setDate(end.getDate() - preset.days);
                          setDraft((current) => ({ ...current, [from]: isoDay(start), [to]: isoDay(end) }));
                        }}
                      >
                        {preset.label}
                      </button>
                    ))}
                    <button type="button" onClick={() => setDraft((current) => ({ ...current, [from]: "", [to]: "" }))}>
                      Any time
                    </button>
                  </div>
                </fieldset>
              );
            })}
          </div>

          <footer className="dg-modal-foot">
            <button type="button" className="ph-btn" onClick={reset}>
              <RotateCcw size={15} /> Reset
            </button>
            <button type="submit" className="ph-btn ph-btn--primary">
              Apply filters
            </button>
          </footer>
        </form>
      </dialog>
    </>
  );
}

/** The active filters as removable chips, under the page title. */
export function FilterChips({ defs, values, defaults = {}, onApply }: Omit<Props, "title">) {
  const chips: { key: string; label: string; clear: FilterValues }[] = [];
  for (const def of defs) {
    if (def.kind === "date-range") {
      const from = values[fromKey(def.key)];
      const to = values[toKey(def.key)];
      if (from || to) chips.push({ key: def.key, label: `${def.label}: ${from ? formatDay(from) : "…"} – ${to ? formatDay(to) : "…"}`, clear: { [fromKey(def.key)]: "", [toKey(def.key)]: "" } });
      continue;
    }
    const value = values[def.key] ?? "";
    if (value === (defaults[def.key] ?? "")) continue;
    const shown = def.kind === "select" ? (value ? def.options.find((option) => option.value === value)?.label ?? value : def.all ?? "All") : `“${value}”`;
    chips.push({ key: def.key, label: `${def.label}: ${shown}`, clear: { [def.key]: defaults[def.key] ?? "" } });
  }
  if (chips.length === 0) return null;
  return (
    <div className="dg-chips">
      {chips.map((chip) => (
        <span key={chip.key} className="dg-chip">
          {chip.label}
          <button type="button" aria-label={`Remove ${chip.label}`} onClick={() => onApply({ ...values, ...chip.clear })}>
            <X size={12} />
          </button>
        </span>
      ))}
      {chips.length > 1 && (
        <button
          type="button"
          className="ph-link-btn"
          onClick={() => onApply(Object.fromEntries(Object.keys(values).map((key) => [key, defaults[key] ?? ""])))}
        >
          Clear all
        </button>
      )}
    </div>
  );
}

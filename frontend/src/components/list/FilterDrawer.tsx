// Advanced filters in a drawer from the right (ruleFe.md L-03, L-04). Mount it only while open: it starts from the
// filters in force and applies them together.
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import "./list.css";

export type FilterField =
  | { key: string; label: string; group: string; type: "select"; options: { value: string; label: string }[] }
  | { key: string; label: string; group: string; type: "date" | "number" };

type Props = {
  fields: FilterField[];
  values: Record<string, string>;
  onApply: (values: Record<string, string>) => void;
  onClose: () => void;
};

export function FilterDrawer({ fields, values, onApply, onClose }: Props) {
  const [draft, setDraft] = useState<Record<string, string>>(values);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const groups = Array.from(new Set(fields.map((field) => field.group)));
  return (
    <div className="ls-overlay" onClick={onClose}>
      <aside className="ls-drawer" role="dialog" aria-modal="true" aria-label="Filters" onClick={(event) => event.stopPropagation()}>
        <header className="ls-drawer-head">
          <h2>Filters</h2>
          <button type="button" className="ls-icon-btn" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <div className="ls-drawer-body">
          {groups.map((group) => (
            <section key={group} className="ls-drawer-group">
              <h3>{group}</h3>
              {fields
                .filter((field) => field.group === group)
                .map((field) => (
                  <label key={field.key} className="ls-field">
                    <span>{field.label}</span>
                    {field.type === "select" ? (
                      <select value={draft[field.key] ?? ""} onChange={(event) => setDraft({ ...draft, [field.key]: event.target.value })}>
                        <option value="">Any</option>
                        {field.options.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input type={field.type} value={draft[field.key] ?? ""} onChange={(event) => setDraft({ ...draft, [field.key]: event.target.value })} />
                    )}
                  </label>
                ))}
            </section>
          ))}
        </div>
        <footer className="ls-drawer-foot">
          <button type="button" className="ls-btn" onClick={() => setDraft(Object.fromEntries(fields.map((field) => [field.key, ""])))}>
            Reset
          </button>
          <button
            type="button"
            className="ls-btn ls-btn--primary"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
          >
            Apply
          </button>
        </footer>
      </aside>
    </div>
  );
}

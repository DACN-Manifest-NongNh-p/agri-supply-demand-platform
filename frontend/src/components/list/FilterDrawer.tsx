// Advanced filters in a drawer from the right. Mount it only while open: it starts from the
// filters in force and applies them together.
import { useState } from "react";
import { X } from "lucide-react";
import { Dialog, Heading } from "react-aria-components";
import { AreaModal } from "@/components/ui/AreaModal";
import { DateField } from "@/components/ui/DateField";
import "./list.css";
import { t } from "@/i18n";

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

  const groups = Array.from(new Set(fields.map((field) => field.group)));
  return (
    <AreaModal open onClose={onClose} placement="side" overlayClassName="ls-overlay" className="ls-drawer">
      <Dialog className="ls-drawer-panel">
        <header className="ls-drawer-head">
          <Heading slot="title">{t("common.filters")}</Heading>
          <button type="button" className="ls-icon-btn" aria-label={t("common.close")} onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <div className="ls-drawer-body">
          {groups.map((group) => (
            <section key={group} className="ls-drawer-group">
              <h3>{group}</h3>
              {fields
                .filter((field) => field.group === group)
                .map((field) => {
                  const value = draft[field.key] ?? "";
                  const set = (next: string) => setDraft({ ...draft, [field.key]: next });
                  if (field.type === "date") return <DateField key={field.key} label={field.label} value={value} onChange={set} />;
                  return (
                    <label key={field.key} className="ls-field">
                      <span>{field.label}</span>
                      {field.type === "select" ? (
                        <select value={value} onChange={(event) => set(event.target.value)}>
                          <option value="">{t("common.any")}</option>
                          {field.options.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input type={field.type} value={value} onChange={(event) => set(event.target.value)} />
                      )}
                    </label>
                  );
                })}
            </section>
          ))}
        </div>
        <footer className="ls-drawer-foot">
          <button type="button" className="ls-btn" onClick={() => setDraft(Object.fromEntries(fields.map((field) => [field.key, ""])))}>
            {t("dataTable.reset")}
          </button>
          <button
            type="button"
            className="ls-btn ls-btn--primary"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
          >
            {t("dataTable.apply")}
          </button>
        </footer>
      </Dialog>
    </AreaModal>
  );
}

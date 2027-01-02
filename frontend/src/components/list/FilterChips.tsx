// The filters in force, each removable on its own.
import { X } from "lucide-react";
import "./list.css";
import { t } from "@/i18n";

export type Chip = { key: string; label: string; value: string };

export function FilterChips({ chips, onRemove, onClear }: { chips: Chip[]; onRemove: (key: string) => void; onClear: () => void }) {
  if (chips.length === 0) return null;
  return (
    <div className="ls-chips" aria-label={t("dataTable.filtersInForce")}>
      {chips.map((chip) => (
        <span key={chip.key} className="ls-chip">
          <span>
            {chip.label}: <strong>{chip.value}</strong>
          </span>
          <button type="button" aria-label={t("common.removeLabel", { label: chip.label })} onClick={() => onRemove(chip.key)}>
            <X size={13} />
          </button>
        </span>
      ))}
      <button type="button" className="ls-clear" onClick={onClear}>
        {t("common.clearAll")}
      </button>
    </div>
  );
}

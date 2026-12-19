// The filters in force, each removable on its own (ruleFe.md L-05).
import { X } from "lucide-react";
import "./list.css";

export type Chip = { key: string; label: string; value: string };

export function FilterChips({ chips, onRemove, onClear }: { chips: Chip[]; onRemove: (key: string) => void; onClear: () => void }) {
  if (chips.length === 0) return null;
  return (
    <div className="ls-chips" aria-label="Filters in force">
      {chips.map((chip) => (
        <span key={chip.key} className="ls-chip">
          <span>
            {chip.label}: <strong>{chip.value}</strong>
          </span>
          <button type="button" aria-label={`Remove ${chip.label}`} onClick={() => onRemove(chip.key)}>
            <X size={13} />
          </button>
        </span>
      ))}
      <button type="button" className="ls-clear" onClick={onClear}>
        Clear all
      </button>
    </div>
  );
}

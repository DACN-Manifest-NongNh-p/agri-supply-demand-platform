import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { setWeightUnit, useUnits, type Weight } from "@/lib/units";
import { t } from "@/i18n";

/** Reads weights and prices per kg or per tonne. Stands next to the table it changes. */
export function UnitSwitch() {
  const { weight } = useUnits();
  return (
    <ToggleGroup type="single" variant="outline" size="sm" aria-label={t("buyer.priceBoard.unit")} value={weight} onValueChange={(next) => next && setWeightUnit(next as Weight)}>
      {([["kg", t("common.kg")], ["t", t("supply.t")]] as const).map(([code, label]) => (
        <ToggleGroupItem key={code} value={code} className="min-w-14 data-[state=on]:border-primary data-[state=on]:bg-secondary data-[state=on]:text-primary">
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

import { Combobox } from "@/components/farmora/form";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { t } from "@/i18n";
import { formatAddress, type DeliveryAddress } from "../data/mockBuyer";
import { useBuyerData } from "../model/store";

const ADD = "add";

type Props = {
  /** The full address line, copied into the demand or order. */
  value: string;
  onChange: (address: DeliveryAddress) => void;
  /** Leaves for the warehouse page; the form keeps what was typed first. */
  onAdd: () => void;
  invalid?: boolean;
};

/** A saved warehouse as the delivery place. Up to 7 open as a plain list, more with a search box. */
export function AddressPicker({ value, onChange, onAdd, invalid }: Props) {
  const { addresses } = useBuyerData();
  const selected = addresses.find((item) => formatAddress(item) === value);
  const pick = (id: string) => {
    if (id === ADD) return onAdd();
    const address = addresses.find((item) => item.id === id);
    if (address) onChange(address);
  };
  // An address saved on an older demand or order may no longer be in the list; it is still shown.
  const placeholder = value || t("buyer.addressPicker.chooseWarehouse");

  if (addresses.length > 7) {
    const options = [...addresses.map((item) => ({ value: item.id, label: item.label, hint: formatAddress(item) })), { value: ADD, label: t("buyer.addressPicker.addWarehouse") }];
    return <Combobox aria-invalid={!!invalid} options={options} value={selected?.id ?? ""} onChange={pick} placeholder={placeholder} />;
  }
  return (
    <Select value={selected?.id ?? ""} onValueChange={pick}>
      <SelectTrigger className="w-full" aria-label={t("buyer.common.deliverTo")} aria-invalid={!!invalid}>
        <SelectValue placeholder={placeholder}>{selected?.label}</SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" align="start" className="w-(--radix-select-trigger-width)">
        {addresses.map((item) => (
          <SelectItem key={item.id} value={item.id}>
            <span className="block">
              {item.label}
              <span className="block text-sm text-muted-foreground">{formatAddress(item)}</span>
            </span>
          </SelectItem>
        ))}
        {addresses.length > 0 && <SelectSeparator />}
        <SelectItem value={ADD} className="font-medium text-primary">
          {t("buyer.addressPicker.addWarehouse")}
        </SelectItem>
      </SelectContent>
    </Select>
  );
}

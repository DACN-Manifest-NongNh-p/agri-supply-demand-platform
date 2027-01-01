// BUY-03: one warehouse in a dialog, for adding and for editing.
import { useRef, useState } from "react";
import { Combobox, FormField } from "@/components/farmora/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AddressSearch } from "@/components/verification/VerificationKit";
import { focusFirstError, provinceOf, provinceOptions } from "@/lib/verification/forms";
import { t } from "@/i18n";
import type { DeliveryAddress } from "../data/mockBuyer";
import { addressErrors, toAddressDraft, type AddressDraft, type AddressErrors } from "../model/addressDraft";
import { zoneForProvince, zoneLabel } from "../model/catalog";

type Props = {
  /** The warehouse being edited; empty for a new one. */
  address?: DeliveryAddress;
  /** The names of the other warehouses. */
  others: string[];
  onSave: (address: Omit<DeliveryAddress, "id">) => void;
  onClose: () => void;
};

export function AddressDialog({ address, others, onSave, onClose }: Props) {
  const [draft, setDraft] = useState(() => toAddressDraft(address));
  const [errors, setErrors] = useState<AddressErrors>({});
  const form = useRef<HTMLFormElement>(null);
  const zone = zoneForProvince(draft.province);

  const set = (change: Partial<AddressDraft>) => {
    setDraft((current) => ({ ...current, ...change }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !(key in change))));
  };
  const submit = () => {
    const found = addressErrors(draft, others);
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstError(form.current);
    onSave({
      label: draft.label.trim(),
      street: draft.street.trim(),
      ward: draft.ward.trim(),
      province: draft.province,
      contactName: draft.contactName.trim(),
      phone: draft.phone.trim(),
      receivingHours: `${draft.from}–${draft.to}`,
      note: draft.note.trim() || undefined,
    });
  };
  const text = (key: keyof AddressDraft, label: string, props: React.ComponentProps<typeof Input> = {}, className?: string) => (
    <FormField label={label} error={errors[key]} className={className}>
      {(control) => <Input {...control} maxLength={255} {...props} value={draft[key]} onChange={(event) => set({ [key]: event.target.value })} />}
    </FormField>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-2xl">
        <DialogHeader className="pr-8">
          <DialogTitle>{address ? t("buyer.addressForm.editTitle") : t("buyer.addressForm.addTitle")}</DialogTitle>
          <DialogDescription>{t("buyer.addressForm.whoSeesIt")}</DialogDescription>
        </DialogHeader>
        <form
          ref={form}
          noValidate
          className="flex min-h-0 flex-1 flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="-mx-6 grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-6 py-1 sm:grid-cols-2">
            {text("label", t("buyer.addressForm.name"), { maxLength: 80 }, "sm:col-span-2")}
            <FormField label={t("verification.findAddress")} optional className="sm:col-span-2">
              {({ id }) => (
                <AddressSearch
                  id={id}
                  onPick={(place, suggestion) =>
                    set({ province: place.province ? provinceOf(place.province) : draft.province, ward: place.ward ?? draft.ward, street: suggestion.mainText || draft.street })
                  }
                />
              )}
            </FormField>
            <FormField
              label={t("verification.province")}
              error={errors.province}
              hint={draft.province ? (zone ? t("buyer.addressForm.zoneIs", { zone: zoneLabel(zone) }) : t("buyer.deliveryPoints.noZone")) : undefined}
            >
              {(control) => <Combobox {...control} options={provinceOptions(draft.province)} value={draft.province} onChange={(province) => set({ province })} placeholder={t("verification.chooseAProvince")} />}
            </FormField>
            {text("ward", t("verification.ward"), { maxLength: 100 })}
            {text("street", t("verification.detailAddress"), { autoComplete: "street-address" }, "sm:col-span-2")}
            {text("contactName", t("buyer.deliveryPoints.storekeeper"))}
            {text("phone", t("common.phone"), { type: "tel", inputMode: "tel", maxLength: 20 })}
            {text("from", t("buyer.addressForm.opensAt"), { type: "time" })}
            {text("to", t("buyer.addressForm.closesAt"), { type: "time" })}
            <FormField label={t("common.note")} optional className="sm:col-span-2">
              {(control) => <Textarea {...control} rows={2} maxLength={300} value={draft.note} onChange={(event) => set({ note: event.target.value })} />}
            </FormField>
          </div>
          <DialogFooter className="shrink-0">
            <Button type="button" variant="outline" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit">{t("buyer.addressForm.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

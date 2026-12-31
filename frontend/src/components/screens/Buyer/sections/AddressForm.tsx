import { useState, type FormEvent } from "react";
import { PROVINCES, type DeliveryAddress } from "../data/mockBuyer";
import { dataLabel, t } from "@/i18n";

const PHONE = /^0\d{9,10}$/;

type Draft = Omit<DeliveryAddress, "id" | "receivingHours"> & { from: string; to: string };

function toDraft(address?: DeliveryAddress): Draft {
  const [from = "06:00", to = "10:00"] = address?.receivingHours.split("–") ?? [];
  return {
    label: address?.label ?? "",
    street: address?.street ?? "",
    ward: address?.ward ?? "",
    district: address?.district ?? "",
    province: address?.province ?? PROVINCES[0],
    contactName: address?.contactName ?? "",
    phone: address?.phone ?? "",
    note: address?.note ?? "",
    from,
    to,
  };
}

type Props = {
  /** The address being edited; empty for a new one. */
  address?: DeliveryAddress;
  submitLabel: string;
  onSave: (address: Omit<DeliveryAddress, "id">) => void;
  onCancel: () => void;
};

/** Everything a carrier needs to deliver: where, who signs, when the dock is open, how to get in. */
export function AddressForm({ address, submitLabel, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(address));
  const [errors, setErrors] = useState<string[]>([]);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problems: string[] = [];
    if (!draft.label.trim()) problems.push(t("buyer.addressForm.nameDeliveryPointEGThu"));
    if (!draft.street.trim() || !draft.district.trim()) problems.push(t("buyer.addressForm.enterStreetDistrict"));
    if (!draft.contactName.trim()) problems.push(t("buyer.addressForm.enterReceivesGoods"));
    if (!PHONE.test(draft.phone.replace(/[\s.-]/g, ""))) problems.push(t("buyer.addressForm.enterValidPhoneNumberEG"));
    if (draft.from >= draft.to) problems.push(t("buyer.addressForm.receivingHoursMustEndAfterStart"));
    setErrors(problems);
    if (problems.length > 0) return;

    const { from, to, ...rest } = draft;
    onSave({
      label: rest.label.trim(),
      street: rest.street.trim(),
      ward: rest.ward?.trim() || undefined,
      district: rest.district.trim(),
      province: rest.province,
      contactName: rest.contactName.trim(),
      phone: rest.phone.trim(),
      note: rest.note?.trim() || undefined,
      receivingHours: `${from}–${to}`,
    });
  };

  return (
    <form className="bu-address-form" onSubmit={submit} noValidate>
      <div className="ph-field-row">
        <label className="ph-field">
          <span>{t("buyer.addressForm.nameOfThePlace")}</span>
          <input placeholder={t("buyer.addressForm.eGThuDucStore")} value={draft.label} autoFocus onChange={(event) => set("label", event.target.value)} />
        </label>
        <label className="ph-field">
          <span>{t("buyer.addressForm.provinceCity")}</span>
          <select value={draft.province} onChange={(event) => set("province", event.target.value)}>
            {PROVINCES.map((province) => (
              <option key={province} value={province}>{dataLabel(province)}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="ph-field-row">
        <label className="ph-field">
          <span>{t("buyer.addressForm.district")}</span>
          <input placeholder={t("buyer.addressForm.eGThuDuc")} value={draft.district} onChange={(event) => set("district", event.target.value)} />
        </label>
        <label className="ph-field">
          <span>{t("buyer.addressForm.wardOptional")}</span>
          <input placeholder={t("buyer.addressForm.eGBinhTho")} value={draft.ward} onChange={(event) => set("ward", event.target.value)} />
        </label>
      </div>
      <label className="ph-field">
        <span>{t("buyer.addressForm.streetAndNumber")}</span>
        <input placeholder={t("buyer.addressForm.eG216VoVanNgan")} autoComplete="street-address" value={draft.street} onChange={(event) => set("street", event.target.value)} />
      </label>
      <div className="ph-field-row">
        <label className="ph-field">
          <span>{t("buyer.addressForm.receivedBy")}</span>
          <input placeholder={t("buyer.addressForm.signsGoods")} value={draft.contactName} onChange={(event) => set("contactName", event.target.value)} />
        </label>
        <label className="ph-field">
          <span>{t("common.phone")}</span>
          <input type="tel" inputMode="tel" placeholder="0903 112 458" value={draft.phone} onChange={(event) => set("phone", event.target.value)} />
        </label>
      </div>
      <div className="ph-field-row">
        <div className="ph-field">
          <span id="address-hours">{t("buyer.addressForm.receivingHours")}</span>
          <div className="bu-hours" role="group" aria-labelledby="address-hours">
            <input type="time" aria-label={t("common.from")} value={draft.from} onChange={(event) => set("from", event.target.value)} />
            <span className="ph-muted">{t("common.toInline")}</span>
            <input type="time" aria-label={t("common.to")} value={draft.to} onChange={(event) => set("to", event.target.value)} />
          </div>
        </div>
        <label className="ph-field">
          <span>{t("buyer.addressForm.instructionsDriverOptional")}</span>
          <input placeholder={t("buyer.addressForm.eGDock2EnterSide")} value={draft.note} onChange={(event) => set("note", event.target.value)} />
        </label>
      </div>

      {errors.length > 0 && (
        <ul className="ph-form-errors" role="alert">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <div className="ph-form-actions">
        <button type="button" className="ph-btn" onClick={onCancel}>
          {t("common.cancel")}
        </button>
        <button type="submit" className="ph-btn ph-btn--primary">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

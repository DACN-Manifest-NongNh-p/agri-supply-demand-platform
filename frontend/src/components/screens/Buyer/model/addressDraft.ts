// The warehouse form of BUY-03: its starting values and checks.
import { cleanPhone } from "@/lib/verification/forms";
import { t } from "@/i18n";
import type { DeliveryAddress } from "../data/mockBuyer";

export type AddressDraft = Required<Pick<DeliveryAddress, "label" | "street" | "province" | "contactName" | "phone" | "note">> & { ward: string; from: string; to: string };
export type AddressErrors = Partial<Record<keyof AddressDraft, string>>;

export function toAddressDraft(address?: DeliveryAddress): AddressDraft {
  const [from = "07:00", to = "17:00"] = address?.receivingHours.split("–") ?? [];
  return {
    label: address?.label ?? "",
    street: address?.street ?? "",
    ward: address?.ward ?? "",
    province: address?.province ?? "",
    contactName: address?.contactName ?? "",
    phone: address?.phone ?? "",
    note: address?.note ?? "",
    from,
    to,
  };
}

/** What is missing or wrong, by field. `others` are the names already taken. */
export function addressErrors(draft: AddressDraft, others: string[]): AddressErrors {
  const errors: AddressErrors = {};
  for (const key of ["label", "street", "ward", "province", "contactName"] as const) {
    if (!draft[key].trim()) errors[key] = t("verification.fillThisIn");
  }
  const name = draft.label.trim().toLowerCase();
  if (name && others.some((other) => other.trim().toLowerCase() === name)) errors.label = t("buyer.addressForm.nameTaken");
  if (!/^0\d{9,10}$/.test(cleanPhone(draft.phone))) errors.phone = t("buyer.addressForm.phoneFormat");
  if (!draft.from) errors.from = t("verification.fillThisIn");
  if (!draft.to || draft.from >= draft.to) errors.to = t("buyer.addressForm.closesAfterOpening");
  return errors;
}

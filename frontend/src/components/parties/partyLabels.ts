// Words shared by the hover card and the public profile page.
import { t } from "@/i18n";
import { BUSINESS_TYPE_LABEL, SUPPLIER_TYPE_LABEL } from "@/lib/verification/labels";
import type { BusinessType, SupplierType } from "@/lib/verification/types";
import type { UserCard } from "@/lib/profile/api";

export const roleName = (card: UserCard) => (card.role === "SUPPLIER" ? t("common.supplier") : t("common.buyer"));

export const typeName = (card: UserCard) =>
  card.entityType ? (card.role === "SUPPLIER" ? SUPPLIER_TYPE_LABEL[card.entityType as SupplierType] : BUSINESS_TYPE_LABEL[card.entityType as BusinessType]) : null;

/** "10/2026"; empty when there is no date. */
export function monthText(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  return `${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
}

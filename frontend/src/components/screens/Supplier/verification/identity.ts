// What SUP-02 asks for each kind of supplier, and the checks made before anything is sent.
import { cleanPhone, paperOf, validPhone, validTaxCode, type FieldMessages } from "@/lib/verification/forms";
import type { Area, AreaInput, SupplierProfile, SupplierProfileInput, SupplierType } from "@/lib/verification/types";
import { getKeycloakIdentity } from "@/lib/keycloak";
import { t } from "@/i18n";

/** The registration certificate each type holds; every type also gives a citizen ID. */
export const CERTIFICATE: Partial<Record<SupplierType, string>> = {
  HOUSEHOLD_BUSINESS: "HOUSEHOLD_BUSINESS_CERT",
  COOPERATIVE: "COOPERATIVE_CERT",
  ENTERPRISE: "BUSINESS_REGISTRATION_CERT",
};

export type Files = Record<string, File | null | undefined>;

export type AreaDraft = Omit<AreaInput, "crops" | "totalAreaHa"> & { hectares: string };

export function identityInput(profile: SupplierProfile): SupplierProfileInput {
  return {
    supplierType: (profile.supplierType as SupplierType) ?? "",
    legalName: profile.legalName ?? "",
    address: profile.address ?? "",
    contactName: profile.contactName ?? "",
    contactPhone: profile.contactPhone ?? "",
    contactEmail: profile.contactEmail ?? "",
    representative: profile.representative ?? "",
    taxCode: profile.taxCode ?? "",
    businessRegNo: profile.businessRegNo ?? "",
    identityDocNo: profile.identityDocNo ?? "",
  };
}

/** The stored details; a new profile starts as an individual with the phone number of the account. */
export function identityDraft(profile: SupplierProfile): SupplierProfileInput {
  const stored = identityInput(profile);
  return { ...stored, supplierType: stored.supplierType || "INDIVIDUAL_FARMER", contactPhone: stored.contactPhone || (profile.created ? "" : getKeycloakIdentity().phone) };
}

export function areaDraft(area: Area | null): AreaDraft {
  return {
    areaName: area?.areaName ?? "",
    province: area?.province ?? "",
    ward: area?.ward ?? "",
    detailAddress: !area || area.detailAddress === area.ward ? "" : area.detailAddress,
    locationSource: area?.locationSource ?? "MANUAL",
    placeRef: area?.placeRef ?? null,
    latitude: area?.latitude ?? null,
    longitude: area?.longitude ?? null,
    ownershipType: area?.ownershipType ?? "",
    puc: area?.puc ?? "",
    hectares: area ? String(area.totalAreaHa).replace(".", t("supplier.verification.decimalMark")) : "",
  };
}

/** "2,5" or "2.5"; null when it is not a size. */
export function hectaresOf(text: string) {
  const value = Number(text.trim().replace(",", "."));
  return text.trim() && Number.isFinite(value) && value > 0 ? value : null;
}

/** An area already under review, or reviewed, is changed on its own page. */
export const areaOpen = (area: Area | null) => !area || area.review.status === "NOT_SUBMITTED" || area.review.status === "NEEDS_ADDITIONAL_INFORMATION";

/** The profile as it is saved. The registration number follows the tax code unless it was given separately. */
export function toSave(draft: SupplierProfileInput, profile: SupplierProfile): SupplierProfileInput {
  const separate = profile.businessRegNo && profile.businessRegNo !== profile.taxCode;
  return { ...draft, contactPhone: cleanPhone(draft.contactPhone), businessRegNo: separate ? draft.businessRegNo : "" };
}

const LEGAL: (keyof SupplierProfileInput)[] = ["supplierType", "legalName", "identityDocNo", "taxCode", "representative"];

/** Whether a detail the coordinator checked is different now; only that starts a new review. */
export const legalChanged = (draft: SupplierProfileInput, profile: SupplierProfile) => LEGAL.some((key) => draft[key].trim() !== (profile[key] ?? ""));

export function identityErrors(draft: SupplierProfileInput, files: Files, profile: SupplierProfile): FieldMessages {
  const errors: FieldMessages = {};
  const organisation = draft.supplierType !== "INDIVIDUAL_FARMER";
  const required = (key: keyof SupplierProfileInput) => {
    if (!draft[key].trim()) errors[key] = t("verification.fillThisIn");
  };
  required("legalName");
  if (!/^\d{12}$/.test(draft.identityDocNo.trim())) errors.identityDocNo = t("verification.citizenIdFormat");
  if (!validPhone(draft.contactPhone)) errors.contactPhone = t("verification.phoneFormat");
  if (organisation) {
    required("representative");
    if (!validTaxCode(draft.taxCode)) errors.taxCode = t("verification.taxCodeFormat");
  }
  for (const type of papersOf(draft.supplierType)) {
    if (!files[type] && !paperOf(profile.documents, type).usable) errors[`documents.${type}`] = t("verification.addThisPaper");
  }
  return errors;
}

export function papersOf(type: SupplierProfileInput["supplierType"]) {
  const certificate = type ? CERTIFICATE[type] : undefined;
  return certificate ? ["IDENTITY_CARD", certificate] : ["IDENTITY_CARD"];
}

export function areaErrors(draft: AreaDraft, files: Files, area: Area | null): FieldMessages {
  const errors: FieldMessages = {};
  if (!draft.province) errors["area.province"] = t("verification.fillThisIn");
  if (!draft.ward.trim()) errors["area.ward"] = t("verification.fillThisIn");
  if (hectaresOf(draft.hectares) === null) errors["area.totalAreaHa"] = t("supplier.verification.hectaresFormat");
  if (draft.puc.trim() && !files.PUC_CERTIFICATE && !paperOf(area?.documents ?? [], "PUC_CERTIFICATE").usable) errors["area.documents.PUC_CERTIFICATE"] = t("supplier.verification.pucNeedsPaper");
  return errors;
}

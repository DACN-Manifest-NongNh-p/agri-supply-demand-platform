// Shared by the supplier's and the buyer's verification forms.
import { dataLabel } from "@/i18n";
import { plain } from "@/lib/format";
import { ApiError } from "@/lib/api";
import { PROVINCES } from "./labels";
import type { BusinessType, BuyerProfile, BuyerProfileInput, Doc, Frequency, RepType } from "./types";

/** Field → message. Papers are "documents.TYPE"; fields of the production area start with "area.". */
export type FieldMessages = Record<string, string>;

/** Phone numbers are often typed with spaces or dots; they are stored without. */
export const cleanPhone = (phone: string) => phone.replace(/[\s.-]/g, "");
export const validPhone = (phone: string) => /^(0|\+84)\d{9,10}$/.test(cleanPhone(phone));

/** The list name of a province as a map service writes it: "Thành phố Hồ Chí Minh" is "Ho Chi Minh City". */
export function provinceOf(name: string) {
  const key = (text: string) => plain(text).replace(/^(thanh pho|tinh|tp\.?)\s+/, "").replace(/\s+(city|province)$/, "").trim();
  return PROVINCES.find((province) => key(province) === key(name)) ?? name;
}

/** The provinces to choose from, with a name stored before the 2025 merger kept in the list. */
export const provinceOptions = (current: string) => (!current || PROVINCES.includes(current) ? PROVINCES : [current, ...PROVINCES]).map((province) => ({ value: province, label: dataLabel(province) }));

/** The paper of a type on the server, if any; `usable` means a coordinator can check it. */
export function paperOf(documents: Doc[], type: string) {
  const doc = documents.filter((item) => item.documentType === type).at(-1);
  return { doc, usable: doc?.status === "PENDING" || doc?.status === "ACCEPTED" };
}

/** Moves the cursor to the first field with an error, once it is on screen. */
export const focusFirstError = (form: HTMLElement | null) => requestAnimationFrame(() => form?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());

/** The buyer's details as the server stores them, ready to be sent back with a change. */
export function buyerInput(profile: BuyerProfile): BuyerProfileInput {
  return {
    businessName: profile.businessName ?? "",
    businessType: (profile.businessType as BusinessType) ?? "",
    businessRegNo: profile.businessRegNo ?? "",
    taxCode: profile.taxCode ?? "",
    industry: profile.industry ?? "",
    businessDescription: profile.businessDescription ?? "",
    website: profile.website ?? "",
    businessEmail: profile.businessEmail ?? "",
    businessPhone: profile.businessPhone ?? "",
    country: profile.country ?? "VN",
    province: profile.province ?? "",
    ward: profile.ward ?? "",
    streetAddress: profile.streetAddress ?? "",
    addressPlaceRef: profile.addressPlaceRef,
    repName: profile.repName ?? "",
    repPosition: profile.repPosition ?? "",
    repEmail: profile.repEmail ?? "",
    repPhone: profile.repPhone ?? "",
    repType: (profile.repType as RepType) ?? "",
    expectedPurchaseVolume: profile.expectedPurchaseVolume ?? "",
    procurementFrequency: (profile.procurementFrequency as Frequency) ?? "",
    procurementProductIds: profile.procurementProductIds ?? [],
    preferredProvinces: profile.preferredProvinces ?? [],
  };
}

/** One line of address; an address typed twice (the ward stands in for a missing street) is shown once. */
export const addressLine = (detail: string | null, ward: string | null, province: string | null) => [detail === ward ? null : detail, ward, province && dataLabel(province)].filter(Boolean).join(", ");

/** An address the server put together, with its province in the chosen language. */
export const localAddress = (address: string | null) => address?.split(", ").map(dataLabel).join(", ");

/** All but the last three digits hidden. */
export const maskId = (id: string) => "•".repeat(Math.max(0, id.length - 3)) + id.slice(-3);

/** A tax code with or without its dash: 10 digits, and 3 more for a branch. */
export const validTaxCode = (code: string) => /^\d{10}(-?\d{3})?$/.test(code.trim());

/** A file the server will not take is a message for that file's own box; any other failure stays as it is. */
export function refusedFile(problem: unknown, key: string) {
  if (!(problem instanceof ApiError) || ![400, 413, 415, 422].includes(problem.status)) return problem;
  return new ApiError(problem.message, problem.status, { [key]: Object.values(problem.fields)[0] ?? problem.message });
}

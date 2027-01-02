// The system checks of each BRD, one function per form. Each returns field → message, empty when
// valid, so forms can show the error at the field (FR-B3.1-02, FR-B3.3-02, FR-B0B-11).
import { needsRegistrationNumber, varietiesOf } from "./catalog";
import { todayIso } from "./time";
import type { BuyerProfile, BuyOrder } from "./types";
import { LOCALE, t } from "@/i18n";

export type Errors = Record<string, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^(\+84|0)\d{9,10}$/;
const blank = (value: string | undefined) => !value || !value.trim();

/** B0B-VAL01 → VAL08 on submit. */
export function validateProfile(profile: BuyerProfile): Errors {
  const errors: Errors = {};
  const required: [keyof BuyerProfile, string][] = [
    ["businessName", t("buyer.validation.enterTheBusinessName")],
    ["industry", t("buyer.validation.enterTheIndustry")],
    ["businessEmail", t("buyer.validation.enterTheBusinessEmail")],
    ["businessPhone", t("buyer.validation.enterTheBusinessPhone")],
    ["country", t("buyer.validation.enterTheCountry")],
    ["province", t("buyer.validation.chooseTheProvince")],
    ["ward", t("buyer.validation.enterTheWard")],
    ["streetAddress", t("buyer.validation.enterTheStreetAddress")],
    ["representativeName", t("buyer.validation.enterTheRepresentativesName")],
    ["representativePosition", t("buyer.validation.enterTheRepresentativesPosition")],
    ["representativeEmail", t("buyer.validation.enterTheRepresentativesEmail")],
    ["representativePhone", t("buyer.validation.enterTheRepresentativesPhone")],
  ];
  for (const [field, message] of required) if (blank(profile[field] as string)) errors[field] = message;
  if (needsRegistrationNumber(profile.businessType) && blank(profile.registrationNumber))
    errors.registrationNumber = t("buyer.validation.businessTypeNeedsRegistrationNumber");
  if (!errors.businessEmail && !EMAIL.test(profile.businessEmail)) errors.businessEmail = t("buyer.validation.emailNotValid");
  if (!errors.representativeEmail && !EMAIL.test(profile.representativeEmail)) errors.representativeEmail = t("buyer.validation.emailNotValid");
  if (!errors.businessPhone && !PHONE.test(profile.businessPhone.replace(/\s/g, ""))) errors.businessPhone = t("buyer.validation.useVietnamesePhoneNumberEG");
  if (!errors.representativePhone && !PHONE.test(profile.representativePhone.replace(/\s/g, "")))
    errors.representativePhone = t("buyer.validation.useVietnamesePhoneNumber");
  if (!blank(profile.taxCode) && !/^\d{10}(-\d{3})?$/.test(profile.taxCode.trim())) errors.taxCode = t("buyer.validation.taxCode10Digits103");
  const has = (type: string) => profile.documents.some((doc) => doc.type === type);
  if (!has("BUSINESS_REGISTRATION")) errors.documents = t("buyer.validation.uploadBusinessRegistrationCertificate");
  else if (profile.representativeType === "AUTHORIZED_REPRESENTATIVE" && !has("AUTHORIZATION_DOCUMENT"))
    errors.documents = t("buyer.validation.authorisedRepresentativeNeedsLetterAuthorisation");
  return errors;
}

export type BuyOrderDraft = Omit<BuyOrder, "code" | "remaining" | "priorityTime" | "status" | "createdAt" | "history">;

/** B3.3-VAL02 → VAL10 when placing or changing a buy order (VAL01 is the verification gate). */
export function validateBuyOrder(draft: BuyOrderDraft, filled = 0): Errors {
  const errors: Errors = {};
  if (blank(draft.crop)) errors.crop = t("buyer.validation.chooseTheProduct");
  if (draft.variety && !varietiesOf(draft.crop).includes(draft.variety)) errors.variety = t("buyer.validation.varietyNotOneProducts");
  if (!(draft.requested > 0)) errors.requested = t("buyer.validation.quantityMustMore0");
  else if (draft.requested < filled) errors.requested = t("buyer.validation.alreadyKgMatchedQuantityCannotGo", { filled: filled.toLocaleString(LOCALE) });
  if (!(draft.maxPrice > 0)) errors.maxPrice = t("buyer.validation.setHighestPriceAccept");
  if (blank(draft.zone)) errors.zone = t("buyer.validation.chooseTheDeliveryZone");
  if (blank(draft.deliveryLocation)) errors.deliveryLocation = t("buyer.validation.chooseWhereReceiveGoods");
  if (!draft.deliveryStart) errors.deliveryStart = t("buyer.validation.chooseFirstDayReceive");
  if (!draft.deliveryEnd) errors.deliveryEnd = t("buyer.validation.chooseLastDayReceive");
  else if (draft.deliveryEnd < todayIso()) errors.deliveryEnd = t("buyer.validation.windowMustEndFuture");
  else if (draft.deliveryStart && draft.deliveryStart > draft.deliveryEnd) errors.deliveryEnd = t("buyer.validation.windowEndsBeforeStarts");
  if (draft.timeInForce === "GTC") {
    if (!draft.validUntil) errors.validUntil = t("buyer.validation.goodTillCancelledOrderNeedsEnd");
    else if (draft.validUntil <= todayIso()) errors.validUntil = t("buyer.validation.endDateMustFuture");
  }
  return errors;
}

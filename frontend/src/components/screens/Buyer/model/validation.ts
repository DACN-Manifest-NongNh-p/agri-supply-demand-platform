// The system checks of each BRD, one function per form. Each returns field → message, empty when
// valid, so forms can show the error at the field (FR-B3.1-02, FR-B3.3-02, FR-B0B-11).
import { needsRegistrationNumber, varietiesOf } from "./catalog";
import { todayIso } from "./time";
import type { Auction, Bid, BuyerProfile, BuyOrder, Criterion, Demand, SupplierScope } from "./types";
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

export type DemandDraft = Omit<Demand, "code" | "status" | "createdAt" | "history" | "criteria"> & { criteria?: Criterion[] };

/** B3.1-VAL01 → VAL04 when saving a demand. */
export function validateDemand(draft: DemandDraft): Errors {
  const errors: Errors = {};
  if (blank(draft.crop)) errors.crop = t("buyer.validation.chooseTheProduct");
  if (draft.variety && !varietiesOf(draft.crop).includes(draft.variety)) errors.variety = t("buyer.validation.varietyNotOneProducts");
  if (blank(draft.productDescription)) errors.productDescription = t("buyer.validation.describeProductNeed");
  if (!(draft.quantity > 0)) errors.quantity = t("buyer.validation.quantityMustMore0");
  if (blank(draft.deliveryLocation)) errors.deliveryLocation = t("buyer.validation.chooseWhereReceiveGoods");
  if (!draft.deliveryFrom) errors.deliveryFrom = t("buyer.validation.chooseFirstDeliveryDay");
  else if (draft.deliveryFrom <= todayIso()) errors.deliveryFrom = t("buyer.validation.deliveryMustFuture");
  if (!draft.deliveryTo) errors.deliveryTo = t("buyer.validation.chooseLastDeliveryDay");
  else if (draft.deliveryFrom && draft.deliveryTo < draft.deliveryFrom) errors.deliveryTo = t("buyer.validation.windowEndsBeforeStarts");
  if (draft.budget !== undefined && !(draft.budget > 0)) errors.budget = t("buyer.validation.budgetMustMore0LeaveEmpty");
  return errors;
}

export type PublishDraft = { title: string; description: string; scope: SupplierScope; submissionDeadline: number; criteria: Criterion[] };

/** B3.1-VAL05 → VAL07 when publishing. */
export function validatePublish(demand: Demand, draft: PublishDraft, now: number): Errors {
  const errors: Errors = {};
  if (blank(draft.title)) errors.title = t("buyer.validation.giveDemandTitleSuppliersSee");
  if (blank(draft.description)) errors.description = t("buyer.validation.describeDemandSuppliers");
  if (!Number.isFinite(draft.submissionDeadline)) errors.submissionDeadline = t("buyer.validation.setTheSubmissionDeadline");
  else if (draft.submissionDeadline <= now) errors.submissionDeadline = t("buyer.validation.deadlineMustFuture");
  else if (draft.submissionDeadline >= Date.parse(`${demand.deliveryFrom}T00:00:00+07:00`))
    errors.submissionDeadline = t("buyer.validation.deadlineMustBeforeDeliveryWindowStarts");
  if (draft.scope.kind === "REGIONS" && draft.scope.regions.length === 0) errors.scope = t("buyer.validation.pickLeastOneRegionOpenAll");
  if (draft.criteria.length > 0) {
    if (draft.criteria.some((item) => !(item.weight > 0))) errors.criteria = t("buyer.validation.everyCriterionNeedsWeightAbove0");
    else if (draft.criteria.reduce((sum, item) => sum + item.weight, 0) !== 100) errors.criteria = t("buyer.validation.weightsMustAddUp100");
  }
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

export type BidDraft = Pick<Bid, "price" | "quantity" | "deliveryPreference" | "conditions">;

/** B3.2-VAL15 → VAL19 when bidding. */
export function validateBid(auction: Auction, draft: BidDraft, now: number): Errors {
  const errors: Errors = {};
  if (auction.status !== "ACTIVE" || now < auction.startTime || now >= (auction.endedAt ?? auction.endTime))
    errors.form = t("buyer.validation.auctionNotTakingBids");
  if (!(draft.price >= auction.startingPrice)) errors.price = t("buyer.validation.bidMustLeastStartingPrice");
  if (!(draft.quantity >= auction.minBidQuantity) || draft.quantity > auction.quantity)
    errors.quantity = t("buyer.validation.bidBetweenAndKg", { minBidQuantity: auction.minBidQuantity.toLocaleString(LOCALE), quantity: auction.quantity.toLocaleString(LOCALE) });
  return errors;
}

/** B3.1-VAL18 when proposing new terms. */
export function validateNegotiation(input: { price?: number; quantity?: number; terms?: string }, lotAvailable: number): Errors {
  const errors: Errors = {};
  if (input.price === undefined && input.quantity === undefined && blank(input.terms)) errors.form = t("buyer.validation.changePriceQuantityTerms");
  if (input.price !== undefined && !(input.price > 0)) errors.price = t("buyer.validation.priceMustMore0");
  if (input.quantity !== undefined && (!(input.quantity > 0) || input.quantity > lotAvailable))
    errors.quantity = t("buyer.validation.between1KgLotAvailable", { lotAvailable: lotAvailable.toLocaleString(LOCALE) });
  return errors;
}

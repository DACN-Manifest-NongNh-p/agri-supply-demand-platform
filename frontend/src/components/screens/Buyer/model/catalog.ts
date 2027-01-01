// Farmora catalogs the buyer picks from (crops, varieties, grades, zones, certifications) and the
// labels for every status. Matching compares these codes, never free text (B3.3 §7.5.1).
import type {
  AuctionAllocationStatus,
  AuctionStatus,
  BidStatus,
  BusinessType,
  CriteriaType,
  DemandStatus,
  DocumentType,
  Mechanism,
  MatchStatus,
  NegotiationStatus,
  OrderStatus,
  ProposalStatus,
  QualityGrade,
  RepresentativeType,
  SessionStatus,
  SessionType,
  TransactionStatus,
  VerificationStatus,
  AwardAllocationStatus,
} from "./types";
import { t } from "@/i18n";

export const CROPS: { name: string; varieties: string[] }[] = [
  { name: "Dragon fruit", varieties: ["Red flesh", "White flesh"] },
  { name: "Mango", varieties: ["Cat Hoa Loc", "Cat Chu"] },
  { name: "Pomelo", varieties: ["Da xanh", "Nam Roi"] },
  { name: "Avocado", varieties: ["Booth 7", "034"] },
  { name: "Durian", varieties: ["Ri6", "Monthong"] },
  { name: "Rambutan", varieties: ["Java", "Thai"] },
  { name: "Longan", varieties: ["Huong Chi", "Xuong Com Vang"] },
  { name: "Lychee", varieties: ["Thieu Thanh Ha", "Hung Long"] },
  { name: "Mangosteen", varieties: ["Lai Thieu"] },
  { name: "Banana", varieties: ["Cavendish", "Laba"] },
  { name: "Pineapple", varieties: ["Queen", "MD2"] },
];

export const varietiesOf = (crop: string) => CROPS.find((item) => item.name === crop)?.varieties ?? [];

/** A is the best grade; "meets the grade" means equal or better (B3.3 §7.5.1). */
export const GRADES: QualityGrade[] = ["A", "B", "C"];
export const GRADE_LABEL: Record<QualityGrade, string> = { A: t("buyer.catalog.gradeA"), B: t("buyer.catalog.gradeB"), C: t("buyer.catalog.gradeC") };
export const meetsGrade = (offered: QualityGrade, required: QualityGrade) => GRADES.indexOf(offered) <= GRADES.indexOf(required);

export const CERTIFICATIONS = ["VietGAP", "GlobalG.A.P.", "Organic", "HACCP"];

/** Standardised delivery zones. */
export const ZONES: { code: string; label: string }[] = [
  { code: "SE-HCM", label: t("buyer.catalog.hoChiMinhCityArea") },
  { code: "SE-DNI", label: t("buyer.catalog.dongNaiBinhDuong") },
  { code: "SC-BTH", label: t("buyer.catalog.binhThuan") },
  { code: "CH-LDG", label: t("buyer.catalog.lamDong") },
  { code: "MK-CTO", label: t("buyer.catalog.canThoMekong") },
  { code: "N-HNI", label: t("buyer.catalog.haNoiArea") },
];

export const zoneLabel = (code: string) => ZONES.find((zone) => zone.code === code)?.label ?? code;

/** Shipping routes Farmora operates: which supply zones can deliver to which receiving zone (A-04). */
const ROUTES: Record<string, string[]> = {
  "SE-HCM": ["SE-HCM", "SE-DNI", "SC-BTH", "CH-LDG", "MK-CTO"],
  "SE-DNI": ["SE-HCM", "SE-DNI", "SC-BTH", "CH-LDG"],
  "SC-BTH": ["SC-BTH", "SE-HCM", "SE-DNI"],
  "CH-LDG": ["CH-LDG", "SE-HCM"],
  "MK-CTO": ["MK-CTO", "SE-HCM"],
  "N-HNI": ["N-HNI"],
};

export const canDeliver = (supplyZone: string, receivingZone: string) => ROUTES[receivingZone]?.includes(supplyZone) ?? false;

export const PROVINCES = ["Ho Chi Minh City", "Dong Nai", "Binh Duong", "Long An", "Binh Thuan", "Lam Dong", "Can Tho", "Khanh Hoa", "Da Nang", "Ha Noi"];

/** Supplier regions a demand can be limited to (supplier scope). */
export const SUPPLY_REGIONS = ["Binh Thuan", "Lam Dong", "Dong Thap", "Tien Giang", "Ben Tre", "Can Tho", "Dak Lak"];

export const BUSINESS_TYPE_LABEL: Record<BusinessType, string> = {
  PROCESSING_COMPANY: t("common.processingCompany"),
  DISTRIBUTOR: t("common.distributor"),
  WHOLESALER: t("common.wholesaler"),
  RETAILER: t("common.retailer"),
  FOOD_SERVICE: t("buyer.catalog.foodServiceRestaurantHotelCatering"),
  EXPORTER: t("common.exporter"),
  COOPERATIVE: t("common.cooperative"),
  HOUSEHOLD_BUSINESS: t("common.householdBusiness"),
  OTHER: t("common.other"),
};

/** A household business has no enterprise registration number (A-04); every other type does. */
export const needsRegistrationNumber = (type: BusinessType) => type !== "HOUSEHOLD_BUSINESS";

export const REPRESENTATIVE_TYPE_LABEL: Record<RepresentativeType, string> = {
  LEGAL_REPRESENTATIVE: t("common.legalRepresentative"),
  AUTHORIZED_REPRESENTATIVE: t("common.authorisedRepresentative"),
};

export const DOCUMENT_TYPE_LABEL: Record<DocumentType, string> = {
  BUSINESS_REGISTRATION: t("buyer.catalog.businessRegistrationCertificate"),
  TAX_DOCUMENT: t("common.taxDocument"),
  REPRESENTATIVE_DOCUMENT: t("buyer.catalog.representativeIdDocument"),
  AUTHORIZATION_DOCUMENT: t("common.letterOfAuthorisation"),
  OTHER: t("buyer.catalog.otherDocument"),
};

export const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  NOT_SUBMITTED: t("common.notSubmitted"),
  PENDING_VERIFICATION: t("common.waitingForReview"),
  UNDER_REVIEW: t("common.underReview"),
  NEEDS_ADDITIONAL_INFORMATION: t("buyer.catalog.needsMoreInformation"),
  VERIFIED: t("common.verified"),
  REJECTED: t("common.rejected"),
};

export const MECHANISM_LABEL: Record<Mechanism, string> = {
  BUYER_LED_PROCUREMENT: t("common.procurement"),
  SUPPLIER_LED_AUCTION: t("common.auction"),
  ORDER_MATCHING: t("common.orderMatching"),
};

export const TRANSACTION_LABEL: Record<TransactionStatus, string> = {
  CONFIRMED: t("common.confirmed"),
  PENDING_TERM_SHEET: t("buyer.catalog.termSheetInProgress"),
  PENDING_CONTRACT: t("buyer.catalog.contractInProgress"),
  ACTIVE: t("common.active"),
  COMPLETED: t("common.completed"),
  CANCELLED: t("common.cancelled"),
};

export const DEMAND_LABEL: Record<DemandStatus, string> = {
  DRAFT: t("common.draft"),
  PUBLISHED: t("buyer.common.receivingProposals"),
  CLOSED: t("buyer.catalog.closedReadyToEvaluate"),
  UNDER_EVALUATION: t("common.underEvaluation"),
  AWARDED: t("common.awarded"),
  CANCELLED: t("common.cancelled"),
  NO_PROPOSAL: t("buyer.common.noProposals"),
};

export const PROPOSAL_LABEL: Record<ProposalStatus, string> = {
  SUBMITTED: t("common.submitted"),
  UNDER_REVIEW: t("common.underReview"),
  SELECTED: t("common.selected"),
  NOT_SELECTED: t("common.notSelected"),
  WITHDRAWN: t("common.withdrawn"),
  INVALID: t("common.invalid"),
};

export const NEGOTIATION_LABEL: Record<NegotiationStatus, string> = {
  PENDING: t("buyer.catalog.waitingForAnswer"),
  ACCEPTED: t("common.accepted"),
  REJECTED: t("common.rejected"),
  COUNTERED: t("buyer.catalog.countered"),
  WITHDRAWN: t("common.withdrawn"),
};

export const AWARD_ALLOCATION_LABEL: Record<AwardAllocationStatus, string> = {
  PENDING_SUPPLIER_CONFIRMATION: t("common.waitingForSupplier"),
  CONFIRMED: t("common.supplierConfirmed"),
  DECLINED: t("buyer.catalog.supplierDeclined"),
};

export const CRITERIA_LABEL: Record<CriteriaType, string> = {
  PRICE: t("common.price"),
  QUALITY: t("common.quality"),
  CAPACITY: t("buyer.catalog.supplyCapacity"),
  DELIVERY_TIME: t("buyer.catalog.deliveryTime"),
};

export const AUCTION_LABEL: Record<AuctionStatus, string> = {
  SCHEDULED: t("common.scheduled"),
  ACTIVE: t("buyer.catalog.openForBids"),
  ENDED: t("buyer.catalog.endedSupplierChoosing"),
  PENDING_CONFIRMATION: t("buyer.catalog.waitingForBuyerConfirmation"),
  COMPLETED: t("common.completed"),
  NO_WINNER: t("common.noWinner"),
  CANCELLED: t("common.cancelled"),
};

export const BID_LABEL: Record<BidStatus, string> = {
  SUBMITTED: t("common.submitted"),
  WITHDRAWN: t("common.withdrawn"),
  ACCEPTED: t("buyer.catalog.selectedConfirmIt"),
  REJECTED: t("common.notSelected"),
  CONFIRMED: t("common.confirmed"),
  DECLINED: t("common.declined"),
  EXPIRED: t("common.expired"),
};

export const AUCTION_ALLOCATION_LABEL: Record<AuctionAllocationStatus, string> = {
  PENDING_CONFIRMATION: t("buyer.common.waitingForYou"),
  CONFIRMED: t("common.confirmed"),
  DECLINED: t("common.declined"),
  EXPIRED: t("common.expired"),
  RELEASED: t("common.released"),
};

export const ORDER_LABEL: Record<OrderStatus, string> = {
  OPEN: t("common.open"),
  PARTIALLY_FILLED: t("buyer.catalog.partlyFilled"),
  FILLED: t("buyer.catalog.filled"),
  CANCELLED: t("common.cancelled"),
  EXPIRED: t("common.expired"),
};

export const SESSION_LABEL: Record<SessionStatus, string> = {
  SCHEDULED: t("common.scheduled"),
  COLLECTING: t("buyer.common.takingOrders"),
  CLOSED: t("buyer.common.bookClosed"),
  PROCESSING: t("buyer.catalog.matching"),
  COMPLETED: t("common.completed"),
  FAILED: t("buyer.catalog.failed"),
};

export const SESSION_TYPE_LABEL: Record<SessionType, string> = { MORNING: t("buyer.common.morning"), MIDDAY: t("buyer.common.midday"), AFTERNOON: t("buyer.common.afternoon") };

export const MATCH_LABEL: Record<MatchStatus, string> = {
  PENDING_CONFIRMATION: t("buyer.catalog.waitingForBothSides"),
  PARTIALLY_CONFIRMED: t("buyer.catalog.oneSideConfirmed"),
  CONFIRMED: t("common.confirmed"),
  REJECTED: t("common.rejected"),
  EXPIRED: t("common.expired"),
  CANCELLED: t("common.cancelled"),
};

/** Delivery zone of each of the 34 provinces that has one, and of the former provinces on older records. */
const PROVINCE_ZONE: Record<string, string> = {
  "Ho Chi Minh City": "SE-HCM",
  "Tay Ninh": "SE-HCM",
  "Dong Nai": "SE-DNI",
  "Lam Dong": "CH-LDG",
  "Can Tho": "MK-CTO",
  "An Giang": "MK-CTO",
  "Ca Mau": "MK-CTO",
  "Dong Thap": "MK-CTO",
  "Vinh Long": "MK-CTO",
  "Ha Noi": "N-HNI",
  "Long An": "SE-HCM",
  "Binh Duong": "SE-DNI",
  "Ba Ria - Vung Tau": "SE-DNI",
  "Binh Thuan": "SC-BTH",
};

/** Undefined when Farmora has no delivery zone there yet. */
export const zoneForProvince = (province: string): string | undefined => PROVINCE_ZONE[province];

// Short labels for every value set of entity verification.
import type { BusinessType, CultivationMethod, DocumentStatus, Frequency, OwnershipType, RepType, Season, Status, SupplierType } from "./types";
import { codeLabel, LOCALE, t, translated } from "@/i18n";

export type Tone = "neutral" | "info" | "good" | "warn" | "bad" | "muted";

export const STATUS_LABEL: Record<Status, string> = translated(() => ({
  NOT_SUBMITTED: t("common.notSubmitted"),
  PENDING_VERIFICATION: t("common.waitingForReview"),
  UNDER_REVIEW: t("common.underReview"),
  NEEDS_ADDITIONAL_INFORMATION: t("common.actionNeeded"),
  VERIFIED: t("common.verified"),
  REJECTED: t("common.rejected"),
}));

export const STATUS_TONE: Record<Status, Tone> = {
  NOT_SUBMITTED: "neutral",
  PENDING_VERIFICATION: "info",
  UNDER_REVIEW: "info",
  NEEDS_ADDITIONAL_INFORMATION: "warn",
  VERIFIED: "good",
  REJECTED: "bad",
};

/** The owner can change the profile only when nobody is reviewing it. */
export const ownerCanEdit = (status: Status) => status === "NOT_SUBMITTED" || status === "NEEDS_ADDITIONAL_INFORMATION" || status === "VERIFIED" || status === "REJECTED";
export const canSubmit = (status: Status) => status === "NOT_SUBMITTED" || status === "NEEDS_ADDITIONAL_INFORMATION" || status === "REJECTED";
export const isOpen = (status: Status) => status === "PENDING_VERIFICATION" || status === "UNDER_REVIEW";

export const SUPPLIER_TYPE_LABEL: Record<SupplierType, string> = translated(() => ({
  INDIVIDUAL_FARMER: t("verification.individualFarmer"),
  HOUSEHOLD_BUSINESS: t("common.householdBusiness"),
  COOPERATIVE: t("common.cooperative"),
  ENTERPRISE: t("verification.enterprise"),
}));

export const DOCUMENT_LABEL: Record<string, string> = translated(() => ({
  IDENTITY_CARD: t("verification.citizenIdCard"),
  HOUSEHOLD_BUSINESS_CERT: t("verification.householdBusinessCertificate"),
  COOPERATIVE_CERT: t("verification.cooperativeRegistration"),
  BUSINESS_REGISTRATION_CERT: t("verification.businessRegistration"),
  TAX_DOCUMENT: t("common.taxDocument"),
  LAND_USE_PROOF: t("verification.landUseRightProof"),
  FIELD_PHOTO: t("verification.fieldPhoto"),
  CULTIVATION_PROOF: t("verification.cultivationProof"),
  PRODUCTION_STANDARD_CERT: t("verification.vietGAPGlobalGAPOrganicCertificate"),
  PUC_CERTIFICATE: t("verification.pucCertificate"),
  FIELD_INSPECTION_REPORT: t("verification.fieldInspectionReport"),
  BUSINESS_REGISTRATION: t("verification.businessRegistration"),
  REPRESENTATIVE_DOCUMENT: t("common.representativesCitizenId"),
  AUTHORIZATION_DOCUMENT: t("common.letterOfAuthorisation"),
  OTHER: t("common.other"),
}));

export const SUPPLIER_DOCUMENTS = ["IDENTITY_CARD", "HOUSEHOLD_BUSINESS_CERT", "COOPERATIVE_CERT", "BUSINESS_REGISTRATION_CERT", "OTHER"];
export const AREA_DOCUMENTS = ["LAND_USE_PROOF", "CULTIVATION_PROOF", "PRODUCTION_STANDARD_CERT", "PUC_CERTIFICATE", "FIELD_INSPECTION_REPORT", "OTHER"];
export const BUYER_DOCUMENTS = ["BUSINESS_REGISTRATION", "TAX_DOCUMENT", "REPRESENTATIVE_DOCUMENT", "AUTHORIZATION_DOCUMENT", "OTHER"];

export const DOC_STATUS_LABEL: Record<DocumentStatus, string> = translated(() => ({ PENDING: t("common.received"), ACCEPTED: t("common.accepted"), NEEDS_REPLACEMENT: t("common.replace"), REJECTED: t("common.rejected") }));
export const DOC_STATUS_TONE: Record<DocumentStatus, Tone> = { PENDING: "info", ACCEPTED: "good", NEEDS_REPLACEMENT: "warn", REJECTED: "bad" };

export const OWNERSHIP_LABEL: Record<OwnershipType, string> = translated(() => ({
  OWNED: t("verification.owned"),
  LEASED: t("verification.leased"),
  CONTRACT_FARMING: t("verification.contractFarming"),
  COOPERATIVE_MANAGED: t("verification.cooperativeManaged"),
  OTHER: t("common.other"),
}));

export const METHOD_LABEL: Record<CultivationMethod, string> = translated(() => ({ CONVENTIONAL: t("common.conventional"), VIETGAP: t("common.vietGAP"), GLOBALGAP: t("common.globalGAP"), ORGANIC: t("common.organic") }));

export const SEASON_LABEL: Record<Season, string> = translated(() => ({
  DONG_XUAN: t("common.winterSpring"),
  HE_THU: t("common.summerAutumn"),
  THU_DONG: t("common.autumnWinter"),
  MUA_KHO: t("common.drySeason"),
  MUA_MUA: t("common.rainySeason"),
  QUANH_NAM: t("common.yearRound"),
}));

export const BUSINESS_TYPE_LABEL: Record<BusinessType, string> = translated(() => ({
  PROCESSING_COMPANY: t("common.processingCompany"),
  DISTRIBUTOR: t("common.distributor"),
  WHOLESALER: t("common.wholesaler"),
  RETAILER: t("common.retailer"),
  FOOD_SERVICE: t("verification.foodService"),
  EXPORTER: t("common.exporter"),
  COOPERATIVE: t("common.cooperative"),
  HOUSEHOLD_BUSINESS: t("common.householdBusiness"),
  OTHER: t("common.other"),
}));

export const REP_TYPE_LABEL: Record<RepType, string> = translated(() => ({ LEGAL_REPRESENTATIVE: t("common.legalRepresentative"), AUTHORIZED_REPRESENTATIVE: t("common.authorisedRepresentative") }));

export const FREQUENCY_LABEL: Record<Frequency, string> = translated(() => ({ DAILY: t("verification.daily"), WEEKLY: t("verification.weekly"), MONTHLY: t("verification.monthly"), SEASONAL: t("verification.seasonal"), AD_HOC: t("verification.asNeeded") }));

export const EVENT_LABEL: Record<string, string> = translated(() => ({
  CREATED: t("verification.profileCreated"),
  UPDATED: t("common.saved"),
  EDITED: t("common.saved"),
  DOCUMENT_ADDED: t("verification.documentUploaded"),
  REVERIFICATION_ON_EDIT: t("verification.changedAfterVerification"),
  BUSINESS_DETAILS_CHANGED: t("verification.businessDetailsChanged"),
  SUBMITTED: t("common.submitted"),
  RESUBMITTED: t("verification.submittedAgain"),
  REVERIFICATION: t("verification.sentForReVerification"),
  REVERIFICATION_REQUESTED: t("verification.reVerificationRequested"),
  CLAIMED: t("verification.reviewStarted"),
  RELEASED: t("verification.returnedToTheQueue"),
  DOCUMENT_UPLOADED: t("verification.documentUploaded"),
  DOCUMENT_REMOVED: t("verification.documentRemoved"),
  DOCUMENT_REVIEWED: t("verification.documentChecked"),
  STAGE_DECIDED: t("verification.checkRecorded"),
  DECIDED: t("common.decision"),
  VERIFIED: t("common.verified"),
  NEEDS_ADDITIONAL_INFORMATION: t("verification.moreInformationRequested"),
  REJECTED: t("common.rejected"),
  INSPECTION_REQUESTED: t("verification.fieldInspectionAssigned"),
  INSPECTION_RECORDED: t("verification.fieldInspectionRecorded"),
}));

export const eventLabel = (type: string) => EVENT_LABEL[type] ?? codeLabel(type);

/** The 34 provinces and cities (from 1 July 2025). Free text is still accepted. */
export const PROVINCES = [
  "Ha Noi", "Ho Chi Minh City", "Hai Phong", "Da Nang", "Hue", "Can Tho",
  "An Giang", "Bac Ninh", "Ca Mau", "Cao Bang", "Dak Lak", "Dien Bien", "Dong Nai", "Dong Thap", "Gia Lai", "Ha Tinh",
  "Hung Yen", "Khanh Hoa", "Lai Chau", "Lam Dong", "Lang Son", "Lao Cai", "Nghe An", "Ninh Binh", "Phu Tho", "Quang Ngai",
  "Quang Ninh", "Quang Tri", "Son La", "Tay Ninh", "Thai Nguyen", "Thanh Hoa", "Tuyen Quang", "Vinh Long",
];

export const formatWhen = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString(LOCALE, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

export const formatDay = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(LOCALE, { day: "2-digit", month: "short", year: "numeric" }) : "");

export const formatSize = (bytes: number) => (bytes >= 1_048_576 ? t("verification.bytesMb", { bytes: (bytes / 1_048_576).toFixed(1) }) : t("verification.sizeKb", { size: Math.max(1, Math.round(bytes / 1024)) }));

export const formatWait = (hours: number) => (hours < 1 ? `< ${t("common.hoursH", { hours: 1 })}` : hours < 48 ? t("common.hoursH", { hours }) : t("common.hoursDays", { hours: Math.floor(hours / 24) }));

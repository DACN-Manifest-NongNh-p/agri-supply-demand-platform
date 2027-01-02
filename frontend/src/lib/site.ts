// Site configuration an admin edits in /admin instead of in code: page text, operating rules,
// the product catalog and announcements. Loaded once at start-up from /api/public/site; every
// value has a built-in default, so the app still works when the API is not running.
import { useSyncExternalStore } from "react";
import { getPublic } from "@/lib/api";
import { addDataLabels, onLanguageChange, serverText, t, translated } from "@/i18n";

/** System configuration parameters (BRD M02 SYSTEM_CONFIGURATION), edited by an admin. */
export type RuleKey =
  | "confirmationHours"
  | "sessionCutoffMinutes"
  | "termSheetReviewHours"
  | "contractSigningDays"
  | "transportPlanConfirmHours"
  | "acceptanceWindowHours"
  | "quantityTolerancePercent"
  | "discrepancyResponseHours"
  | "settlementConfirmHours"
  | "paymentReminderDays"
  | "maxEvidenceFileSizeMb";

export type Rule = {
  key: RuleKey;
  label: string;
  description: string;
  unit: string;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
  updatedAt?: string | null;
  updatedBy?: string | null;
};

/** A row of crop_category; every product belongs to one. */
export type CropCategory = { id: number; code: string; name: string; storageType?: string | null };

export type CatalogProduct = {
  id?: number;
  name: string;
  nameVi?: string | null;
  cropCategoryId: number;
  active: boolean;
  sortOrder: number;
};

export type Audience = "PUBLIC" | "SUPPLIER" | "BUYER" | "COORDINATOR";
export type AnnouncementTone = "INFO" | "WARNING" | "URGENT";

export type Announcement = {
  id: number;
  message: string;
  tone: AnnouncementTone;
  audiences: Audience[];
  startsAt?: string | null;
  endsAt?: string | null;
  active: boolean;
  live: boolean;
  updatedAt?: string;
  updatedBy?: string | null;
};

export type SiteState = {
  /** Page text overrides by content key; missing keys use the default text in siteContent.ts. */
  content: Record<string, string>;
  rules: Rule[];
  products: CatalogProduct[];
  cropCategories: CropCategory[];
  announcements: Announcement[];
  /** "api" once loaded from the server; "defaults" when it could not be reached. */
  source: "api" | "defaults";
};

const DEFAULT_RULES: Rule[] = translated(() => [
  { key: "confirmationHours", label: t("platformRules.matchConfirmationWindow"), unit: t("platformRules.h"), value: 24, defaultValue: 24, min: 1, max: 168, description: t("platformRules.confirmationSlaHoursHoursBothSides") },
  { key: "sessionCutoffMinutes", label: t("platformRules.matchingSessionCutOff"), unit: t("platformRules.min"), value: 10, defaultValue: 10, min: 5, max: 240, description: t("platformRules.matchingSessionCutoffOrdersPlacedLess") },
  { key: "termSheetReviewHours", label: t("platformRules.termSheetReview"), unit: t("platformRules.h"), value: 48, defaultValue: 48, min: 1, max: 336, description: t("platformRules.hoursSideCompleteReviewTermSheet") },
  { key: "contractSigningDays", label: t("platformRules.contractConfirmation"), unit: t("common.days"), value: 3, defaultValue: 3, min: 1, max: 30, description: t("platformRules.daysBothSidesConfirmContractOnce") },
  { key: "transportPlanConfirmHours", label: t("platformRules.transportPlanConfirmation"), unit: t("platformRules.h"), value: 24, defaultValue: 24, min: 1, max: 168, description: t("platformRules.hoursOtherSideConfirmAnswerProposed") },
  { key: "acceptanceWindowHours", label: t("common.acceptanceWindow"), unit: t("platformRules.h"), value: 24, defaultValue: 24, min: 1, max: 168, description: t("platformRules.hoursAfterArrivalBuyerRecordDelivery") },
  { key: "quantityTolerancePercent", label: t("platformRules.quantityTolerance"), unit: "%", value: 3, defaultValue: 3, min: 0, max: 20, description: t("platformRules.defaultShortfallAllowedWithoutRecordedDiscrepancy") },
  { key: "discrepancyResponseHours", label: t("platformRules.discrepancyResponse"), unit: t("platformRules.h"), value: 48, defaultValue: 48, min: 1, max: 336, description: t("platformRules.hoursSupplierAgreeDisputeAcceptanceResult") },
  { key: "settlementConfirmHours", label: t("platformRules.settlementConfirmation"), unit: t("platformRules.h"), value: 72, defaultValue: 72, min: 1, max: 720, description: t("platformRules.hoursBothSidesConfirmSettlementAmount") },
  { key: "paymentReminderDays", label: t("platformRules.paymentReminder"), unit: t("common.days"), value: 2, defaultValue: 2, min: 0, max: 30, description: t("platformRules.daysBeforePaymentObligationDueBoth") },
  { key: "maxEvidenceFileSizeMb", label: t("platformRules.evidenceFileSize"), unit: t("platformRules.mb"), value: 10, defaultValue: 10, min: 1, max: 100, description: t("platformRules.maxEvidenceFileSizeMbLargest") },
]);

const DEFAULT_PRODUCTS: CatalogProduct[] = [
  ["Dragon fruit", "Thanh long"],
  ["Mango", "Xoài"],
  ["Pomelo", "Bưởi"],
  ["Avocado", "Bơ"],
  ["Durian", "Sầu riêng"],
  ["Rambutan", "Chôm chôm"],
  ["Longan", "Nhãn"],
  ["Lychee", "Vải thiều"],
  ["Mangosteen", "Măng cụt"],
  ["Banana", "Chuối"],
  ["Pineapple", "Dứa"],
].map(([name, nameVi], index) => ({ name, nameVi, cropCategoryId: 1, active: true, sortOrder: (index + 1) * 10 }));

let state: SiteState = { content: {}, rules: DEFAULT_RULES, products: DEFAULT_PRODUCTS, cropCategories: [], announcements: [], source: "defaults" };
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

/** Replaces part of the site state (after loading, or after an admin saves) and re-renders readers. */
export function updateSite(change: Partial<SiteState>) {
  state = { ...state, ...change };
  if (change.products) addDataLabels("vi", change.products.flatMap(({ name, nameVi }) => (nameVi ? [[name, nameVi]] : [])));
  emit();
}

export function getSite() {
  return state;
}

/** Reads the site configuration in a component; re-renders when an admin saves. */
export function useSite() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

/** Current value of an operating rule, for logic outside React (matching, deadlines). */
export function rule(key: RuleKey): number {
  return state.rules.find((item) => item.key === key)?.value ?? DEFAULT_RULES.find((item) => item.key === key)!.value;
}

type SiteResponse = {
  content: Record<string, string>;
  rules: (Omit<Rule, "value" | "defaultValue" | "min" | "max"> & { value: number | string; defaultValue: number | string; min: number | string; max: number | string })[];
  products: CatalogProduct[];
  cropCategories: CropCategory[];
  announcements: Announcement[];
};

export function normalizeRules(rules: SiteResponse["rules"]): Rule[] {
  return rules.map((item) => ({ ...item, label: serverText(item.label), description: serverText(item.description), unit: serverText(item.unit), value: Number(item.value), defaultValue: Number(item.defaultValue), min: Number(item.min), max: Number(item.max) }));
}

/** Loads the configuration; gives up after `timeoutMs` and keeps the defaults. */
export async function loadSite(timeoutMs = 2500) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const site = await getPublic<SiteResponse>("api/public/site", controller.signal);
    updateSite({ content: site.content, rules: normalizeRules(site.rules), products: site.products, cropCategories: site.cropCategories ?? [], announcements: site.announcements, source: "api" });
  } catch (error) {
    console.warn("Site configuration not loaded; using the built-in defaults.", error);
  } finally {
    window.clearTimeout(timer);
  }
}

/** Operating rules as properties (RULES.confirmationHours), read at the moment they are used. */
export const RULES = {
  get confirmationHours() {
    return rule("confirmationHours");
  },
  get sessionCutoffMinutes() {
    return rule("sessionCutoffMinutes");
  },
  get termSheetReviewHours() {
    return rule("termSheetReviewHours");
  },
  get contractSigningDays() {
    return rule("contractSigningDays");
  },
  get transportPlanConfirmHours() {
    return rule("transportPlanConfirmHours");
  },
  get acceptanceWindowHours() {
    return rule("acceptanceWindowHours");
  },
  get quantityTolerancePercent() {
    return rule("quantityTolerancePercent");
  },
  get discrepancyResponseHours() {
    return rule("discrepancyResponseHours");
  },
  get settlementConfirmHours() {
    return rule("settlementConfirmHours");
  },
  get paymentReminderDays() {
    return rule("paymentReminderDays");
  },
  get maxEvidenceFileSizeMb() {
    return rule("maxEvidenceFileSizeMb");
  },
};

// The server's labels were translated as they arrived, so a change of language loads them again.
onLanguageChange(() => {
  if (state.source === "api") void loadSite();
});

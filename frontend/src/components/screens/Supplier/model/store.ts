// Supplier state and every transition the BRDs allow (B0 → B3), in one place. An action that breaks a
// rule returns the errors and changes nothing. Buyers, the coordinator and the matching engine are
// simulated for the demo; a backend takes them over later and the rules stay the same.
import { useSyncExternalStore } from "react";
import { RULES } from "@/lib/site";
import { loadSaved, saveState } from "@/lib/persist";
import type { Area as ServerArea, SupplierProfile as ServerSupplierProfile } from "@/lib/verification/types";
import { METHOD_LABEL, OWNERSHIP_LABEL, SEASON_LABEL } from "@/lib/verification/labels";
import { ensureFulfilment } from "@/lib/fulfilmentStore";
import { errorsOf, supplierProcurementApi, toMyProposal, toOpenDemand, type DemandView, type ProposalView } from "@/lib/procurement/api";
import type { Notice } from "@/components/notifications/NotificationBell";
import { CROPS, zoneForProvince } from "../../Buyer/model/catalog";
import { addDays, DAY, endOfDay, formatDate, HOUR, MINUTE, nextSlot, todayIso, vnInstant, type SessionSlot } from "../../Buyer/model/time";
import type { Errors } from "../../Buyer/model/validation";
import * as seed from "./seed";
import type {
  Actor,
} from "../../Buyer/model/types";
import type {
  Allocation,
  BuyerBid,
  DeliveryMethod,
  Evidence,
  HistoryEntry,
  LotStatus,
  MyAuction,
  MyProposal,
  OpenDemand,
  ProductionArea,
  ProductionPlan,
  SellOrder,
  SupplierMatch,
  SupplierProfile,
  SupplierTransaction,
  SupplyLot,
  TimeInForce,
} from "./types";
import { dataLabel, LOCALE, t } from "@/i18n";

export const SELF = seed.SELF;
export const confirmHours = () => RULES.confirmationHours;
const KEY = "farmora.supplier.v2";

export type SupplierData = {
  profile: SupplierProfile;
  areas: ProductionArea[];
  plans: ProductionPlan[];
  lots: SupplyLot[];
  sellOrders: SellOrder[];
  matches: SupplierMatch[];
  demands: OpenDemand[];
  proposals: MyProposal[];
  auctions: MyAuction[];
  bids: BuyerBid[];
  allocations: Allocation[];
  transactions: SupplierTransaction[];
  sessions: string[];
  notices: Notice[];
  seq: number;
};

let state: SupplierData = loadSaved<SupplierData>(KEY, () => ({
  profile: seed.seedProfile,
  areas: seed.seedAreas,
  plans: seed.seedPlans,
  lots: seed.seedLots,
  sellOrders: seed.seedSellOrders,
  matches: seed.seedMatches,
  demands: [],
  proposals: [],
  auctions: seed.seedAuctions,
  bids: seed.seedBids,
  allocations: seed.seedAllocations,
  transactions: seed.seedTransactions,
  sessions: [],
  notices: [],
  seq: 200,
}));

const listeners = new Set<() => void>();
function set(update: (current: SupplierData) => SupplierData) {
  state = update(state);
  saveState(KEY, state);
  listeners.forEach((listener) => listener());
}
export const getSupplierData = () => state;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export function useSupplierData(): SupplierData {
  return useSyncExternalStore(subscribe, getSupplierData);
}

export type Result<T = undefined> = { ok: true; value: T } | { ok: false; errors: Errors };
const ok = <T,>(value: T): Result<T> => ({ ok: true, value });
const fail = (errors: Errors): Result<never> => ({ ok: false, errors });
const failIf = (errors: Errors) => (Object.keys(errors).length ? fail(errors) : null);

function nextId(prefix: string) {
  state = { ...state, seq: state.seq + 1 };
  return `${prefix}-${state.seq + 5000}`;
}
const log = (by: Actor, action: string, note?: string): HistoryEntry => ({ at: Date.now(), by, action, note });

function notify(title: string, detail: string, to?: string, tone: "info" | "warning" | "urgent" = "info") {
  set((current) => ({
    ...current,
    notices: [{
      id: `SN-${Date.now()}-${current.notices.length}`,
      title,
      detail,
      tone,
      ...(to ? { link: { label: t("common.view"), to } } : {}),
    }, ...current.notices].slice(0, 30),
  }));
}
export function dismissNotice(id: string) {
  set((current) => ({ ...current, notices: current.notices.filter((notice) => notice.id !== id) }));
}

/** Runs a simulated reply from the other side a few seconds later. */
const later = (ms: number, run: () => void) => window.setTimeout(run, ms);

// ── Gates (B0) ──────────────────────────────────────────────────────────────

export const verifiedAreas = (data = state) => data.areas.filter((area) => area.status === "VERIFIED");

/** What still blocks selling, in the order the supplier has to fix it (FR-B0-30, FR-B0-32). */
export function sellingBlockers(data = state): string[] {
  const out: string[] = [];
  if (data.profile.status !== "VERIFIED") out.push(t("supplier.activity.identityNotVerifiedYet"));
  else if (verifiedAreas(data).length === 0) out.push(data.areas.length ? t("supplier.activity.noneProductionAreasVerifiedYet") : t("supplier.activity.declareAProductionArea"));
  return out;
}
const gate = (): Errors | null => {
  const blockers = sellingBlockers();
  return blockers.length ? { gate: blockers[0] } : null;
};

// ── Lots: one shared counter (B2 §9.1, FR-B3-04) ────────────────────────────

export const lotAvailable = (lot: SupplyLot) => Math.max(0, lot.total - lot.reserved - lot.inTransaction);
export const lotTradable = (lot?: SupplyLot) => !!lot && ["PUBLISHED", "PARTIALLY_RESERVED"].includes(lot.status) && lotAvailable(lot) > 0;

function statusFor(lot: SupplyLot): LotStatus {
  if (["DRAFT", "CANCELLED", "EXPIRED", "COMPLETED"].includes(lot.status)) return lot.status;
  const free = lotAvailable(lot);
  if (lot.reserved === 0 && lot.inTransaction === 0) return "PUBLISHED";
  if (free > 0) return "PARTIALLY_RESERVED";
  return lot.reserved > 0 ? "FULLY_RESERVED" : "IN_TRANSACTION";
}

function patchLot(code: string, patch: (lot: SupplyLot) => Partial<SupplyLot>) {
  set((current) => ({
    ...current,
    lots: current.lots.map((lot) => {
      if (lot.code !== code) return lot;
      const next = { ...lot, ...patch(lot) };
      return { ...next, status: statusFor(next) };
    }),
  }));
}
const reserve = (code: string, kg: number) => patchLot(code, (lot) => ({ reserved: lot.reserved + kg }));
const release = (code: string, kg: number) => patchLot(code, (lot) => ({ reserved: Math.max(0, lot.reserved - kg) }));
const commit = (code: string, kg: number) => patchLot(code, (lot) => ({ reserved: Math.max(0, lot.reserved - kg), inTransaction: lot.inTransaction + kg }));

function createTransaction(input: Omit<SupplierTransaction, "code" | "status" | "createdAt" | "total">, serverCode?: string) {
  const code = serverCode ?? nextId("TX");
  const createdAt = Date.now();
  set((current) => ({ ...current, transactions: [{ ...input, code, total: input.quantity * input.price, status: "PENDING_TERM_SHEET", createdAt }, ...current.transactions] }));
  // B4: the system drafts the term sheet straight away (FR-B4-01).
  ensureFulfilment({ code, mechanism: input.mechanism, buyer: input.buyer, supplier: SELF, lotCode: input.lotCode, crop: input.crop, variety: input.variety, quantity: input.quantity, price: input.price, deliveryTerms: input.deliveryTerms, createdAt }, "SUPPLIER");
  notify(t("supplier.activity.transactionCreated"), t("supplier.activity.kgNextCompleteTermSheet", { quantity: input.quantity.toLocaleString(LOCALE), crop: dataLabel(input.crop).toLowerCase(), buyer: input.buyer }), `/supplier/transactions/${code}`);
  return code;
}

// ── B0: identity and areas come from the backend ────────────────────────────

const TYPE_FROM_SERVER: Record<string, SupplierProfile["type"]> = {
  INDIVIDUAL_FARMER: "INDIVIDUAL_FARMER",
  HOUSEHOLD_BUSINESS: "HOUSEHOLD_BUSINESS",
  COOPERATIVE: "COOPERATIVE",
  ENTERPRISE: "ENTERPRISE",
};

/**
 * Copies what the backend says about the supplier's identity and production areas into this store, so
 * the selling gate, plans and lots work on the real verification state.
 */
export function syncVerification(profile: ServerSupplierProfile | null, areas: ServerArea[] | null) {
  set((current) => {
    const next = { ...current };
    if (profile) {
      next.profile = {
        ...current.profile,
        type: TYPE_FROM_SERVER[profile.supplierType ?? ""] ?? current.profile.type,
        name: profile.legalName ?? current.profile.name,
        contactName: profile.contactName ?? current.profile.contactName,
        phone: profile.contactPhone ?? current.profile.phone,
        email: profile.contactEmail ?? current.profile.email,
        address: profile.address ?? current.profile.address,
        representative: profile.representative ?? undefined,
        idNumber: profile.identityDocNo ?? undefined,
        taxCode: profile.taxCode ?? undefined,
        registrationNumber: profile.businessRegNo ?? undefined,
        status: profile.review.status,
        coordinatorNote: profile.review.note ?? undefined,
      };
    }
    if (areas) {
      next.areas = areas.map((area) => ({
        code: area.areaCode,
        name: area.areaName,
        province: area.province,
        commune: area.ward,
        address: area.detailAddress,
        lat: area.latitude ?? 0,
        lng: area.longitude ?? 0,
        hectares: Number(area.totalAreaHa),
        ownership: OWNERSHIP_LABEL[area.ownershipType] ?? area.ownershipType,
        crops: area.crops.map((crop) => ({
          id: `${area.areaCode}-${crop.cropNo}`,
          crop: crop.productName,
          variety: crop.varietyName,
          hectares: Number(crop.cultivationAreaHa),
          method: crop.cultivationMethod ? METHOD_LABEL[crop.cultivationMethod] : "",
          season: crop.season ? SEASON_LABEL[crop.season] : "",
          plantingFrom: crop.plantingDate ?? "",
          harvestFrom: crop.harvestDate ?? "",
          expectedYield: Number(crop.expectedYieldKg ?? 0),
        })),
        puc: area.puc ?? undefined,
        pucVerified: area.pucVerified,
        documents: [],
        status: area.review.status,
        coordinatorNote: area.review.note ?? undefined,
        fieldCheck: area.inspection.requested,
        zone: zoneForProvince(area.province) ?? "",
        createdAt: area.review.submittedAt ? Date.parse(area.review.submittedAt) : Date.now(),
        history: [],
      }));
    }
    return next;
  });
}

// ── B1 production plans ─────────────────────────────────────────────────────

export const SEASONS = ["Winter–Spring", "Summer–Autumn", "Autumn–Winter", "Dry season", "Rainy season", "Year-round"];
export const METHODS = ["Conventional", "VietGAP", "GlobalG.A.P.", "Organic"];
export const PRODUCTION_TYPES = ["Open field", "Greenhouse", "Net house", "Other"];
export const UNITS: { value: ProductionPlan["unit"]; label: string; kg: number }[] = [
  { value: "kg", label: "kg", kg: 1 },
  { value: "ta", label: "tạ (100 kg)", kg: 100 },
  { value: "tan", label: "tấn (1,000 kg)", kg: 1000 },
];
export const toKg = (plan: Pick<ProductionPlan, "expectedQuantity" | "unit">) => plan.expectedQuantity * (UNITS.find((unit) => unit.value === plan.unit)?.kg ?? 1);

export type PlanDraft = Omit<ProductionPlan, "code" | "status" | "createdAt">;

/** Hectares still free on an area for a plan's production period (A-03: overlapping plans count). */
export function freeHectares(areaCode: string, from: string, to: string, ignore?: string) {
  const area = state.areas.find((item) => item.code === areaCode);
  if (!area) return 0;
  const used = state.plans.filter((plan) => plan.areaCode === areaCode && plan.code !== ignore && plan.productionStart <= to && plan.productionEnd >= from).reduce((sum, plan) => sum + plan.hectares, 0);
  return Math.max(0, area.hectares - used);
}

export function validatePlan(draft: PlanDraft): Errors {
  const errors: Errors = {};
  const area = state.areas.find((item) => item.code === draft.areaCode);
  if (!area || area.status !== "VERIFIED") errors.areaCode = t("supplier.activity.chooseOneVerifiedProductionAreas");
  if (!draft.crop || !CROPS.some((crop) => crop.name === draft.crop)) errors.crop = t("supplier.activity.chooseCropCatalog");
  else if (area && !area.crops.some((crop) => crop.crop === draft.crop)) errors.crop = t("supplier.activity.notDeclaredAreaB1VAL02", { crop: dataLabel(draft.crop) });
  if (!draft.variety) errors.variety = t("supplier.activity.chooseTheVariety");
  if (!draft.year || draft.year < new Date().getFullYear()) errors.year = t("supplier.activity.thisYearOrLater");
  if (!draft.season) errors.season = t("supplier.activity.chooseTheSeason");
  if (!draft.productionStart) errors.productionStart = t("supplier.activity.pickTheStart");
  if (!draft.productionEnd) errors.productionEnd = t("supplier.activity.pickTheEnd");
  else if (draft.productionStart && draft.productionEnd <= draft.productionStart) errors.productionEnd = t("supplier.activity.mustAfterStart");
  if (!draft.plantingDate) errors.plantingDate = t("supplier.activity.pickThePlantingDate");
  if (!draft.harvestStart || !draft.harvestEnd) errors.harvest = t("supplier.activity.pickTheHarvestWindow");
  else if (!(draft.productionStart <= draft.plantingDate && draft.plantingDate <= draft.harvestStart && draft.harvestStart <= draft.harvestEnd && draft.harvestEnd <= draft.productionEnd)) errors.harvest = t("supplier.activity.plantingHarvestMustFallInsideProduction");
  const free = area ? freeHectares(area.code, draft.productionStart, draft.productionEnd) : 0;
  if (!(draft.hectares > 0)) errors.hectares = t("supplier.activity.enterAreaFarm");
  else if (area && draft.hectares > free) errors.hectares = t("supplier.activity.onlyHaAreaFreePeriod", { free });
  if (!draft.method) errors.method = t("supplier.activity.chooseTheFarmingMethod");
  if (!draft.productionType) errors.productionType = t("supplier.activity.chooseHowGrown");
  if (!(draft.expectedQuantity > 0)) errors.expectedQuantity = t("supplier.activity.enterTheExpectedYield");
  if (!UNITS.some((unit) => unit.value === draft.unit)) errors.unit = t("supplier.activity.chooseAUnit");
  return errors;
}

export function createPlan(draft: PlanDraft): Result<string> {
  if (verifiedAreas().length === 0) return fail({ gate: t("supplier.activity.needVerifiedProductionAreaFirstB1") });
  const blocked = failIf(validatePlan(draft));
  if (blocked) return blocked;
  const code = nextId("PP");
  set((current) => ({ ...current, plans: [{ ...draft, code, status: "DRAFT", createdAt: Date.now() }, ...current.plans] }));
  return ok(code);
}

// ── B2 supply lots ──────────────────────────────────────────────────────────

/** Quality attributes asked for every product (FR-B2-08); the first two are required. */
export const QUALITY_ATTRIBUTES: { name: string; required: boolean; hint: string }[] = [
  { name: "Average weight", required: true, hint: "e.g. 400–550 g" },
  { name: "Skin colour", required: true, hint: t("supplier.activity.colourAndRipeness") },
  { name: "Uniformity", required: false, hint: t("supplier.activity.highMediumMixed") },
  { name: "Surface", required: false, hint: t("supplier.activity.bruisesMarksIntact") },
  { name: "Brix", required: false, hint: t("supplier.activity.sweetnessIfMeasured") },
];
export const STANDARDS = ["VietGAP", "GlobalG.A.P.", "Organic"];
export const DELIVERY_METHODS: { value: DeliveryMethod; label: string }[] = [
  { value: "SUPPLIER_DELIVERY", label: t("supplier.activity.iDeliver") },
  { value: "BUYER_PICKUP", label: t("common.buyerPicksUp") },
  { value: "THIRD_PARTY_LOGISTICS", label: t("supplier.activity.carrierAgreedByBoth") },
];

export type LotDraft = Omit<SupplyLot, "code" | "areaCode" | "crop" | "variety" | "reserved" | "inTransaction" | "status" | "createdAt" | "publishedAt" | "versions">;

export const emptyLot = (planCode = ""): LotDraft => ({
  planCode,
  description: "",
  grade: "A",
  availableFrom: todayIso(),
  availableUntil: addDays(todayIso(), 7),
  total: 0,
  partial: true,
  quality: {},
  standards: [],
  packaging: "",
  packSize: "",
  storage: "",
  evidence: [],
  deliveryLocation: "",
});

/** The fields a lot needs before publishing (B2-VAL04 → VAL13), by step. */
export function validateLot(draft: LotDraft, step: "basics" | "quality" | "terms" | "all" = "all"): Errors {
  const errors: Errors = {};
  const plan = state.plans.find((item) => item.code === draft.planCode);
  const area = plan && state.areas.find((item) => item.code === plan.areaCode);
  const all = step === "all";
  if (step === "basics" || all) {
    if (!plan) errors.planCode = t("supplier.activity.chooseAProductionPlan");
    else if (area?.status !== "VERIFIED") errors.planCode = t("supplier.activity.plansAreaNotVerifiedB2VAL02");
    if (!draft.description.trim()) errors.description = t("supplier.activity.describeTheProduce");
    if (!(draft.total > 0)) errors.total = t("supplier.activity.enterTheQuantity");
    if (!draft.harvestDate && !draft.expectedHarvestDate) errors.harvest = t("supplier.activity.enterHarvestDateActualExpected");
    else if (plan) {
      const harvest = (draft.harvestDate ?? draft.expectedHarvestDate)!;
      if (harvest < plan.productionStart || harvest > plan.productionEnd) errors.harvest = t("supplier.activity.mustFallPlansProductionPeriodB2", { productionStart: formatDate(plan.productionStart, false), productionEnd: formatDate(plan.productionEnd, false) });
    }
    if (!draft.availableFrom || !draft.availableUntil) errors.availableFrom = t("supplier.activity.pickWhenSold");
    else if (draft.availableFrom > draft.availableUntil) errors.availableFrom = t("supplier.activity.readyDateMustBeforeSellDate");
    if (draft.moq !== undefined && (draft.moq <= 0 || draft.moq > draft.total)) errors.moq = t("supplier.activity.between1LotQuantityB2VAL11");
  }
  if (step === "quality" || all) {
    QUALITY_ATTRIBUTES.filter((attr) => attr.required && !draft.quality[attr.name]?.trim()).forEach((attr) => (errors[`q:${attr.name}`] = t("supplier.activity.required")));
    if (!draft.packaging.trim()) errors.packaging = t("supplier.activity.howIsItPacked");
    if (!draft.packSize.trim()) errors.packSize = t("supplier.activity.packSize");
    if (!draft.storage.trim()) errors.storage = t("supplier.activity.howIsItStored");
    if (!draft.evidence.some((item) => item.type === "PRODUCE_PHOTO")) errors.evidence = t("supplier.activity.addLeastOnePhotoProduce");
    const uncovered = draft.standards.filter((standard) => !draft.evidence.some((item) => item.type === "CERTIFICATE" && item.name.toLowerCase().includes(standard.toLowerCase().slice(0, 4))));
    if (uncovered.length) errors.standards = t("supplier.activity.uploadTheCertificateFor", { uncovered: uncovered.join(", ") });
    if (!draft.accuracyConfirmedAt) errors.accuracy = t("supplier.activity.confirmInformationAccurate");
  }
  if (step === "terms" || all) {
    if (draft.askingPrice !== undefined && !(draft.askingPrice > 0)) errors.askingPrice = t("supplier.activity.priceMustAbove0LeaveEmpty");
    if (!draft.deliveryLocation.trim()) errors.deliveryLocation = t("supplier.activity.whereHandedOver");
    if (!draft.deliveryMethod) errors.deliveryMethod = t("supplier.activity.chooseHowDelivered");
  }
  return errors;
}

/** Lots from the same plan above its expected yield (B2-VAL05): a warning that needs a reason (A-03). */
export function overCapacity(draft: Pick<LotDraft, "planCode" | "total">, code?: string) {
  const plan = state.plans.find((item) => item.code === draft.planCode);
  if (!plan) return null;
  const declared = state.lots.filter((lot) => lot.planCode === plan.code && lot.code !== code && !["CANCELLED", "EXPIRED"].includes(lot.status)).reduce((sum, lot) => sum + lot.total, 0);
  const expected = toKg(plan);
  return declared + draft.total > expected ? { declared, expected } : null;
}

export function saveLotDraft(draft: LotDraft, code?: string): Result<string> {
  const plan = state.plans.find((item) => item.code === draft.planCode);
  if (!plan) return fail({ planCode: t("supplier.activity.chooseAProductionPlan") });
  if (state.areas.find((area) => area.code === plan.areaCode)?.status !== "VERIFIED") return fail({ planCode: t("supplier.activity.plansAreaNotVerifiedB2VAL02") });
  if (code) {
    set((current) => ({ ...current, lots: current.lots.map((lot) => (lot.code === code && lot.status === "DRAFT" ? { ...lot, ...draft, crop: plan.crop, variety: plan.variety, areaCode: plan.areaCode } : lot)) }));
    return ok(code);
  }
  const next = nextId("SL");
  const lot: SupplyLot = { ...draft, code: next, areaCode: plan.areaCode, crop: plan.crop, variety: plan.variety, reserved: 0, inTransaction: 0, status: "DRAFT", createdAt: Date.now(), versions: [] };
  set((current) => ({ ...current, lots: [lot, ...current.lots] }));
  return ok(next);
}

const snapshot = (lot: Pick<SupplyLot, "total" | "grade" | "askingPrice" | "availableUntil">) => t("supplier.activity.kgGradeUntil", { total: lot.total.toLocaleString(LOCALE), grade: lot.grade, price: lot.askingPrice ? t("supplier.activity.perKg", { askingPrice: lot.askingPrice.toLocaleString(LOCALE) }) : t("supplier.activity.noAskingPrice"), availableUntil: formatDate(lot.availableUntil, false) });

export function publishLot(code: string, overReason?: string): Result {
  const blocked = gate();
  if (blocked) return fail(blocked);
  const lot = state.lots.find((item) => item.code === code);
  if (!lot || lot.status !== "DRAFT") return fail({ form: t("supplier.activity.onlyDraftPublished") });
  const errors = validateLot(lot);
  if (overCapacity(lot, code) && !overReason?.trim()) errors.overReason = t("supplier.activity.morePlanExpectsGiveReasonContinue");
  const failed = failIf(errors);
  if (failed) return failed;
  set((current) => ({
    ...current,
    lots: current.lots.map((item) => (item.code === code ? { ...item, status: "PUBLISHED", publishedAt: Date.now(), versions: [{ number: 1, at: Date.now(), reason: overReason ? t("supplier.activity.publishedOverReason", { overReason }) : t("common.published"), snapshot: snapshot(item) }] } : item)),
  }));
  return ok(undefined);
}

/** Editing a published lot saves a version (FR-B2-24); held or sold kilograms cannot be cut (FR-B2-25). */
export function updateLot(code: string, changes: Partial<Pick<SupplyLot, "total" | "askingPrice" | "availableUntil" | "description" | "deliveryLocation" | "moq">>, reason: string): Result {
  const lot = state.lots.find((item) => item.code === code);
  if (!lot || !["PUBLISHED", "PARTIALLY_RESERVED", "EXPIRED"].includes(lot.status)) return fail({ form: t("supplier.activity.lotCannotChangedNow") });
  if (!reason.trim()) return fail({ reason: t("supplier.activity.sayWhyChangedBuyersSeeNew") });
  const next = { ...lot, ...changes };
  const errors: Errors = {};
  if (next.total < lot.reserved + lot.inTransaction) errors.total = t("supplier.activity.leastKgHeldSold", { reserved: (lot.reserved + lot.inTransaction).toLocaleString(LOCALE) });
  if (state.auctions.some((auction) => auction.lotCode === code && ["SCHEDULED", "ACTIVE"].includes(auction.status)) && (changes.total !== undefined && changes.total !== lot.total || changes.availableUntil !== undefined && changes.availableUntil !== lot.availableUntil)) errors.form = t("supplier.activity.auctionLotOpenQuantityDatesLocked");
  if (next.availableUntil < next.availableFrom) errors.availableUntil = t("supplier.activity.mustAfterReadyDate");
  if (next.askingPrice !== undefined && !(next.askingPrice > 0)) errors.askingPrice = t("supplier.activity.above0OrEmpty");
  const failed = failIf(errors);
  if (failed) return failed;
  const reopened = lot.status === "EXPIRED" && next.availableUntil >= todayIso();
  set((current) => ({
    ...current,
    lots: current.lots.map((item) => {
      if (item.code !== code) return item;
      const updated: SupplyLot = { ...next, status: reopened ? "PUBLISHED" : item.status, versions: [...item.versions, { number: item.versions.length + 1, at: Date.now(), reason, snapshot: snapshot(next) }] };
      return { ...updated, status: statusFor(updated) };
    }),
  }));
  return ok(undefined);
}

export function cancelLot(code: string, reason: string): Result {
  const lot = state.lots.find((item) => item.code === code);
  if (!lot) return fail({ form: t("supplier.activity.lotNotFound") });
  if (!reason.trim()) return fail({ reason: t("common.giveAReason") });
  if (lot.inTransaction > 0) return fail({ form: t("supplier.activity.partLotConfirmedTransactionCannotCancelled") });
  if (lot.reserved > 0) return fail({ form: t("supplier.activity.releaseHeldQuantityFirstCancelAuction") });
  set((current) => ({ ...current, lots: current.lots.map((item) => (item.code === code ? { ...item, status: "CANCELLED", cancelReason: reason } : item)) }));
  return ok(undefined);
}

export function addEvidence(type: Evidence["type"], name: string): Evidence {
  return { id: nextId("E"), type, name, uploadedAt: Date.now() };
}

// ── B3.3 sell orders and match results ──────────────────────────────────────

export type SellDraft = { lotCode: string; quantity: number; minPrice: number; availableFrom: string; availableUntil: string; deliveryTerms?: string; timeInForce: TimeInForce; validUntil?: string };

export function validateSell(draft: SellDraft): Errors {
  const errors: Errors = {};
  const lot = state.lots.find((item) => item.code === draft.lotCode);
  if (!lotTradable(lot)) errors.lotCode = t("supplier.activity.choosePublishedLotKilogramsFree");
  if (!(draft.quantity > 0)) errors.quantity = t("supplier.activity.enterHowMuchSell");
  else if (lot && draft.quantity > lotAvailable(lot)) errors.quantity = t("supplier.activity.onlyKgLotFreeB33", { lot: lotAvailable(lot).toLocaleString(LOCALE) });
  if (!(draft.minPrice > 0)) errors.minPrice = t("supplier.activity.enterLowestPriceAccept");
  if (!draft.availableFrom || !draft.availableUntil || draft.availableFrom > draft.availableUntil) errors.availableFrom = t("supplier.activity.pickValidSupplyWindow");
  if (draft.timeInForce === "GTC" && (!draft.validUntil || draft.validUntil < todayIso())) errors.validUntil = t("supplier.activity.pickUntilWhenOrderStays");
  return errors;
}

export function placeSellOrder(draft: SellDraft): Result<string> {
  const blocked = gate();
  if (blocked) return fail(blocked);
  const failed = failIf(validateSell(draft));
  if (failed) return failed;
  const lot = state.lots.find((item) => item.code === draft.lotCode)!;
  const area = state.areas.find((item) => item.code === lot.areaCode);
  const code = nextId("SO");
  reserve(lot.code, draft.quantity);
  const order: SellOrder = { code, lotCode: lot.code, crop: lot.crop, variety: lot.variety, grade: lot.grade, zone: area?.zone ?? "SC-BTH", offered: draft.quantity, remaining: draft.quantity, minPrice: draft.minPrice, availableFrom: draft.availableFrom, availableUntil: draft.availableUntil, deliveryTerms: draft.deliveryTerms, timeInForce: draft.timeInForce, validUntil: draft.validUntil, priorityTime: Date.now(), status: "OPEN", createdAt: Date.now(), history: [log("SUPPLIER", t("supplier.activity.placed"), t("supplier.activity.kgLeastPerKg", { quantity: draft.quantity.toLocaleString(LOCALE), minPrice: draft.minPrice.toLocaleString(LOCALE) }))] };
  set((current) => ({ ...current, sellOrders: [order, ...current.sellOrders] }));
  return ok(code);
}

export const sellLocked = (now = Date.now()) => {
  const slot = nextSlot(now);
  return now >= slot.cutoff - 0 && now < slot.scheduled ? slot : null;
};

export function cancelSellOrder(code: string): Result {
  const order = state.sellOrders.find((item) => item.code === code);
  if (!order || !["OPEN", "PARTIALLY_FILLED"].includes(order.status)) return fail({ form: t("supplier.activity.orderNotOpen") });
  release(order.lotCode, order.remaining);
  set((current) => ({ ...current, sellOrders: current.sellOrders.map((item) => (item.code === code ? { ...item, status: "CANCELLED", history: [...item.history, log("SUPPLIER", t("common.cancelled"), t("supplier.activity.kgBackLot", { remaining: item.remaining.toLocaleString(LOCALE) }))] } : item)) }));
  return ok(undefined);
}

function settleMatch(match: SupplierMatch) {
  if (match.buyerSide === "CONFIRMED" && match.supplier === "CONFIRMED") {
    commit(match.lotCode, match.quantity);
    createTransaction({ mechanism: "ORDER_MATCHING", sourceRef: match.code, sourceParent: match.sellOrderCode, buyer: match.buyer, lotCode: match.lotCode, crop: match.crop, variety: match.variety, quantity: match.quantity, price: match.clearingPrice, deliveryTerms: t("supplier.activity.toDeliveryLocationDeliveryWindow", { deliveryLocation: match.deliveryLocation, deliveryWindow: match.deliveryWindow }) });
    return "CONFIRMED" as const;
  }
  return "PARTIALLY_CONFIRMED" as const;
}

export function confirmMatch(code: string): Result {
  const match = state.matches.find((item) => item.code === code);
  if (!match || match.supplier !== "PENDING" || !["PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"].includes(match.status)) return fail({ form: t("supplier.activity.resultNotWaiting") });
  if (Date.now() > match.deadline) return fail({ form: t("supplier.activity.theDeadlineHasPassed") });
  const next = { ...match, supplier: "CONFIRMED" as const };
  const status = settleMatch(next);
  set((current) => ({ ...current, matches: current.matches.map((item) => (item.code === code ? { ...next, status } : item)) }));
  return ok(undefined);
}

/** Rejecting puts the kilograms back on the sell order if it is still live, otherwise frees them on the lot. */
function returnMatch(match: SupplierMatch) {
  const order = state.sellOrders.find((item) => item.code === match.sellOrderCode);
  const live = order && ["OPEN", "PARTIALLY_FILLED"].includes(order.status) || (order?.status === "FILLED" && (!order.validUntil || order.validUntil >= todayIso()));
  if (order && live) set((current) => ({ ...current, sellOrders: current.sellOrders.map((item) => (item.code === order.code ? { ...item, remaining: item.remaining + match.quantity, status: "PARTIALLY_FILLED" } : item)) }));
  else release(match.lotCode, match.quantity);
}

export function rejectMatch(code: string, reason: string): Result {
  const match = state.matches.find((item) => item.code === code);
  if (!match || match.supplier !== "PENDING") return fail({ form: t("supplier.activity.resultNotWaiting") });
  if (!reason.trim()) return fail({ reason: t("supplier.activity.giveReasonBuyerSees") });
  returnMatch(match);
  set((current) => ({ ...current, matches: current.matches.map((item) => (item.code === code ? { ...item, supplier: "REJECTED", status: "REJECTED", reason } : item)) }));
  return ok(undefined);
}

const BUYERS = ["GreenBasket Supermarkets", "Saigon Fresh Mart", "Mekong Juice Co.", "Hanoi Fruit Hub", "Coastal Hotels Group"];

/** A matching session against simulated buy orders: one uniform price per group, price-time priority. */
export function runSupplierSession(slot: SessionSlot) {
  if (state.sessions.includes(slot.code)) return;
  set((current) => ({ ...current, sessions: [...current.sessions, slot.code] }));
  const open = state.sellOrders.filter((order) => ["OPEN", "PARTIALLY_FILLED"].includes(order.status) && order.priorityTime < slot.cutoff).sort((a, b) => a.minPrice - b.minPrice || a.priorityTime - b.priorityTime);
  open.forEach((order, index) => {
    const market = 24_500 + ((slot.scheduled / HOUR) % 5) * 100;
    if (order.minPrice > market + 500) return;
    const quantity = Math.min(order.remaining, Math.round((order.remaining * (0.4 + (index % 3) * 0.2)) / 50) * 50 || order.remaining);
    if (quantity <= 0) return;
    const price = Math.max(order.minPrice, market);
    const buyer = BUYERS[(slot.scheduled / HOUR + index) % BUYERS.length | 0];
    const code = nextId("MR");
    const match: SupplierMatch = { code, sessionCode: slot.code, sellOrderCode: order.code, lotCode: order.lotCode, buyer, crop: order.crop, variety: order.variety, grade: order.grade, quantity, clearingPrice: price, total: quantity * price, deliveryLocation: t("supplier.activity.buyersDcHoChiMinhCity"), deliveryWindow: `${formatDate(order.availableFrom, false)} – ${formatDate(order.availableUntil, false)}`, buyerSide: "PENDING", supplier: "PENDING", status: "PENDING_CONFIRMATION", createdAt: Date.now(), deadline: Date.now() + confirmHours() * HOUR };
    const remaining = order.remaining - quantity;
    set((current) => ({
      ...current,
      matches: [match, ...current.matches],
      sellOrders: current.sellOrders.map((item) => (item.code === order.code ? { ...item, remaining, status: remaining === 0 ? "FILLED" : "PARTIALLY_FILLED", history: [...item.history, log("SYSTEM", t("supplier.activity.matchedKg", { quantity: quantity.toLocaleString(LOCALE) }), t("supplier.activity.codePriceKg", { code: slot.code, price: price.toLocaleString(LOCALE) }))] } : item)),
    }));
    notify(t("supplier.activity.newMatchResult"), t("supplier.activity.kgPerKgConfirm", { quantity: quantity.toLocaleString(LOCALE), crop: dataLabel(order.crop).toLowerCase(), buyer, price: price.toLocaleString(LOCALE) }), "/supplier/sell-orders?tab=results", "warning");
    later(6000, () => {
      const current = state.matches.find((item) => item.code === code);
      if (!current || current.buyerSide !== "PENDING") return;
      const next = { ...current, buyerSide: "CONFIRMED" as const };
      const status = current.supplier === "CONFIRMED" ? settleMatch(next) : "PARTIALLY_CONFIRMED";
      set((s) => ({ ...s, matches: s.matches.map((item) => (item.code === code ? { ...next, status } : item)) }));
    });
  });
}

export function demoMatchNow() {
  const slot = nextSlot(Date.now());
  state = { ...state, seq: state.seq + 1 };
  runSupplierSession({ ...slot, code: `${slot.code}-DEMO-${state.seq}`, cutoff: Date.now() + 1, scheduled: Date.now() });
}

// ── B3.1 demands and proposals (backend: /api/supplier/demands, /api/supplier/proposals) ────────

export type ProposalDraft = { lotId: string; quantity: number; price: number; deliveryDate: string; deliveryMethod: DeliveryMethod; terms?: string };

let lastProcurementSync = 0;

/** An award the supplier confirmed formed a transaction on the server; the fulfilment demo starts from it here. */
function formTransactions(proposals: ProposalView[], demands: DemandView[]) {
  for (const proposal of proposals) {
    const code = proposal.award?.transactionCode;
    if (proposal.award?.status !== "CONFIRMED" || !code || state.transactions.some((item) => item.code === code)) continue;
    const demand = demands.find((item) => item.code === proposal.demandCode);
    if (!demand) continue;
    createTransaction(
      {
        mechanism: "BUYER_LED_PROCUREMENT",
        sourceRef: proposal.code,
        sourceParent: proposal.demandCode,
        buyer: demand.buyerName,
        lotCode: proposal.lotCode,
        crop: demand.productName,
        variety: demand.varietyName ?? "",
        quantity: Number(proposal.award.quantity),
        price: Number(proposal.award.price),
        deliveryTerms: t("supplier.activity.toOn", { deliveryLocation: proposal.deliveryLocation, deliveryDate: formatDate(proposal.deliveryDate) }),
      },
      code,
    );
  }
}

/** Loads the demands the supplier may answer and its own proposals from the server. */
export async function syncProcurement() {
  lastProcurementSync = Date.now();
  const bundle = await supplierProcurementApi.bundle();
  set((current) => ({ ...current, demands: bundle.demands.map(toOpenDemand), proposals: bundle.proposals.map(toMyProposal) }));
  formTransactions(bundle.proposals, bundle.demands);
}

/** Runs a call on one proposal, puts the answer into the store and reloads the demands it touches. */
async function proposalCall(call: () => Promise<ProposalView>): Promise<Result<string>> {
  try {
    const view = await call();
    const proposal = toMyProposal(view);
    set((current) => ({
      ...current,
      proposals: current.proposals.some((item) => item.code === proposal.code) ? current.proposals.map((item) => (item.code === proposal.code ? proposal : item)) : [proposal, ...current.proposals],
    }));
    if (view.award?.transactionCode) await syncProcurement();
    return ok(proposal.code);
  } catch (error) {
    return fail(errorsOf(error));
  }
}

export function submitProposal(demandCode: string, draft: ProposalDraft): Promise<Result<string>> {
  const blocked = gate();
  if (blocked) return Promise.resolve(fail(blocked));
  if (!draft.lotId) return Promise.resolve(fail({ lotCode: t("supplier.activity.chooseOnePublishedLots") }));
  return proposalCall(() => supplierProcurementApi.submit(demandCode, { ...draft, terms: draft.terms?.trim() || undefined }));
}

export function withdrawProposal(code: string): Promise<Result<string>> {
  return proposalCall(() => supplierProcurementApi.withdraw(code));
}

export function answerRound(code: string, answer: "ACCEPT" | "REJECT"): Promise<Result<string>> {
  return proposalCall(() => supplierProcurementApi.answerRound(code, answer));
}

export function counterRound(code: string, input: { price?: number; quantity?: number; note?: string }): Promise<Result<string>> {
  return proposalCall(() => supplierProcurementApi.counter(code, input));
}

/** Confirm (the server commits the lot quantity and forms the transaction) or decline (it is released). */
export function answerAward(code: string, answer: "CONFIRM" | "DECLINE", reason?: string): Promise<Result<string>> {
  if (answer === "CONFIRM") {
    const blocked = gate();
    if (blocked) return Promise.resolve(fail(blocked));
  }
  return proposalCall(() => supplierProcurementApi.answerAward(code, answer, reason));
}

/** While the other side may answer, reload every 30 s (called from the clock). */
function refreshProcurement(now: number) {
  const waiting = state.proposals.some((item) => ["SUBMITTED", "UNDER_REVIEW", "SELECTED"].includes(item.status) && (!item.award || item.award.status === "PENDING_SUPPLIER_CONFIRMATION"));
  if (waiting && now - lastProcurementSync > 30_000) void syncProcurement().catch(() => undefined);
}

// ── B3.2 auctions ───────────────────────────────────────────────────────────

export type AuctionDraft = { lotCode: string; name: string; description?: string; quantity: number; minBid: number; startingPrice: number; startTime: number; endTime: number; deliveryLocation: string; deliveryTerms?: string; conditions?: string };

export function validateAuction(draft: AuctionDraft, ignore?: string): Errors {
  const errors: Errors = {};
  const lot = state.lots.find((item) => item.code === draft.lotCode);
  if (!lotTradable(lot)) errors.lotCode = t("supplier.activity.choosePublishedLotKilogramsFree");
  if (!draft.name.trim()) errors.name = t("supplier.activity.nameTheAuction");
  if (!(draft.quantity > 0)) errors.quantity = t("supplier.activity.enterTheQuantity");
  else if (lot && draft.quantity > lotAvailable(lot)) errors.quantity = t("supplier.activity.onlyKgLotFreeBrB3", { lot: lotAvailable(lot).toLocaleString(LOCALE) });
  if (!(draft.minBid > 0) || draft.minBid > draft.quantity) errors.minBid = t("supplier.activity.between1KgAuctionQuantity");
  if (!(draft.startingPrice > 0)) errors.startingPrice = t("supplier.activity.enterTheStartingPrice");
  if (!(draft.endTime > draft.startTime)) errors.endTime = t("supplier.activity.mustEndAfterStarts");
  else if (draft.endTime < Date.now() + 10 * MINUTE) errors.endTime = t("supplier.activity.leaveLeast10MinutesBids");
  if (!draft.deliveryLocation.trim()) errors.deliveryLocation = t("supplier.activity.whereHandedOver");
  if (ignore === "__") errors.form = "";
  return errors;
}

export function saveAuction(draft: AuctionDraft, code?: string): Result<string> {
  const blocked = gate();
  if (blocked) return fail(blocked);
  const failed = failIf(validateAuction(draft));
  if (failed) return failed;
  const lot = state.lots.find((item) => item.code === draft.lotCode)!;
  if (code) {
    set((current) => ({ ...current, auctions: current.auctions.map((item) => (item.code === code && item.status === "DRAFT" ? { ...item, ...draft, history: [...item.history, log("SUPPLIER", t("supplier.activity.edited"))] } : item)) }));
    return ok(code);
  }
  const next = nextId("AU");
  set((current) => ({ ...current, auctions: [{ ...draft, code: next, crop: lot.crop, variety: lot.variety, grade: lot.grade, status: "DRAFT", history: [log("SUPPLIER", t("common.created"))] }, ...current.auctions] }));
  return ok(next);
}

export function deleteDraftAuction(code: string) {
  set((current) => ({ ...current, auctions: current.auctions.filter((item) => !(item.code === code && item.status === "DRAFT")) }));
}

export function publishAuction(code: string): Result {
  const blocked = gate();
  if (blocked) return fail(blocked);
  const auction = state.auctions.find((item) => item.code === code);
  if (!auction || auction.status !== "DRAFT") return fail({ form: t("supplier.activity.onlyDraftPublished") });
  const failed = failIf(validateAuction(auction));
  if (failed) return failed;
  reserve(auction.lotCode, auction.quantity);
  const status = auction.startTime <= Date.now() ? "ACTIVE" : "SCHEDULED";
  set((current) => ({ ...current, auctions: current.auctions.map((item) => (item.code === code ? { ...item, status, history: [...item.history, log("SUPPLIER", t("common.published"), t("supplier.activity.kgHeldOn", { quantity: auction.quantity.toLocaleString(LOCALE), lotCode: auction.lotCode }))] } : item)) }));
  return ok(undefined);
}

function closeAuction(code: string, status: "NO_WINNER" | "COMPLETED" | "CANCELLED", note?: string) {
  const auction = state.auctions.find((item) => item.code === code)!;
  const confirmed = state.allocations.filter((item) => item.auctionCode === code && item.status === "CONFIRMED").reduce((sum, item) => sum + item.quantity, 0);
  release(auction.lotCode, auction.quantity - confirmed);
  set((current) => ({ ...current, auctions: current.auctions.map((item) => (item.code === code ? { ...item, status, cancelReason: status === "CANCELLED" ? note : item.cancelReason, history: [...item.history, log(status === "CANCELLED" ? "SUPPLIER" : "SYSTEM", status === "CANCELLED" ? t("common.cancelled") : status === "NO_WINNER" ? t("common.noWinner") : t("common.completed"), note)] } : item)) }));
}

export function cancelAuction(code: string, reason: string): Result {
  const auction = state.auctions.find((item) => item.code === code);
  if (!auction || !["SCHEDULED", "ACTIVE"].includes(auction.status)) return fail({ form: t("supplier.activity.onlyScheduledOpenAuctionCancelled") });
  if (!reason.trim()) return fail({ reason: t("supplier.activity.giveReasonBiddersTold") });
  closeAuction(code, "CANCELLED", reason);
  set((current) => ({ ...current, bids: current.bids.map((bid) => (bid.auctionCode === code && bid.status === "SUBMITTED" ? { ...bid, status: "REJECTED" } : bid)) }));
  return ok(undefined);
}

function endAuction(code: string, reason: string, by: Actor) {
  const bids = state.bids.filter((bid) => bid.auctionCode === code && bid.status === "SUBMITTED");
  set((current) => ({ ...current, auctions: current.auctions.map((item) => (item.code === code ? { ...item, status: "ENDED", endedAt: Date.now(), endReason: reason, history: [...item.history, log(by, reason)] } : item)) }));
  if (bids.length === 0) closeAuction(code, "NO_WINNER", t("supplier.activity.noBids"));
  else notify(t("supplier.activity.auctionEnded"), t("supplier.activity.bidsChooseGetsHowMuch", { code, bids: bids.length, pluralSuffix: bids.length === 1 ? "" : "s" }), `/supplier/auctions/${code}`, "warning");
}

export function endEarly(code: string, reason: string): Result {
  const auction = state.auctions.find((item) => item.code === code);
  if (!auction || auction.status !== "ACTIVE") return fail({ form: t("supplier.activity.onlyOpenAuctionEndEarly") });
  if (!reason.trim()) return fail({ reason: t("common.giveAReason") });
  endAuction(code, t("supplier.activity.endedEarly", { reason }), "SUPPLIER");
  return ok(undefined);
}

/** Choose bids and how much each gets (B3.2.4); also used to pick replacement bids (B3.2.5). */
export function allocate(code: string, split: Record<string, number>): Result {
  const auction = state.auctions.find((item) => item.code === code);
  if (!auction || !["ENDED", "PENDING_CONFIRMATION"].includes(auction.status)) return fail({ form: t("supplier.activity.bidsChosenOnceAuctionEndedB3") });
  const chosen = Object.entries(split).filter(([, kg]) => kg > 0);
  if (chosen.length === 0) return fail({ form: t("supplier.activity.giveQuantityLeastOneBid") });
  const errors: Errors = {};
  for (const [bidCode, kg] of chosen) {
    const bid = state.bids.find((item) => item.code === bidCode && item.auctionCode === code);
    if (!bid || !["SUBMITTED", "REJECTED"].includes(bid.status) || bid.submittedAt > (auction.endedAt ?? auction.endTime)) errors[bidCode] = t("supplier.activity.bidCannotChosenB32VAL24");
    else if (kg > bid.quantity) errors[bidCode] = t("supplier.activity.mostKgBidB32VAL25", { quantity: bid.quantity.toLocaleString(LOCALE) });
  }
  const live = state.allocations.filter((item) => item.auctionCode === code && ["PENDING_CONFIRMATION", "CONFIRMED"].includes(item.status)).reduce((sum, item) => sum + item.quantity, 0);
  const total = chosen.reduce((sum, [, kg]) => sum + kg, 0);
  if (live + total > auction.quantity) errors.form = t("supplier.activity.totalKgMoreKgAuctionedB3", { live: (live + total).toLocaleString(LOCALE), quantity: auction.quantity.toLocaleString(LOCALE) });
  const failed = failIf(errors);
  if (failed) return failed;
  const deadline = Date.now() + confirmHours() * HOUR;
  const created: Allocation[] = chosen.map(([bidCode, kg]) => {
    const bid = state.bids.find((item) => item.code === bidCode)!;
    return { id: nextId("AL"), auctionCode: code, bidCode, buyer: bid.buyer, quantity: kg, price: bid.price, deadline, status: "PENDING_CONFIRMATION", createdAt: Date.now() };
  });
  const first = auction.status === "ENDED";
  set((current) => ({
    ...current,
    allocations: [...created, ...current.allocations],
    bids: current.bids.map((bid) => (bid.auctionCode !== code ? bid : split[bid.code] > 0 ? { ...bid, status: "ACCEPTED" } : first && bid.status === "SUBMITTED" ? { ...bid, status: "REJECTED" } : bid)),
    auctions: current.auctions.map((item) => (item.code === code ? { ...item, status: "PENDING_CONFIRMATION", history: [...item.history, log("SUPPLIER", first ? t("supplier.activity.choseBids") : t("supplier.activity.choseReplacementBids"), created.map((a) => t("supplier.activity.buyerQuantityKg", { buyer: a.buyer, quantity: a.quantity.toLocaleString(LOCALE) })).join(" · "))] } : item)),
  }));
  // Buyers answer a moment later: the cheapest chosen bid declines in the demo, the others confirm.
  created.forEach((allocation, index) => later(5000 + index * 2500, () => answerAllocation(allocation.id, created.length > 1 && index === created.length - 1 ? "DECLINED" : "CONFIRMED")));
  return ok(undefined);
}

function answerAllocation(id: string, status: "CONFIRMED" | "DECLINED" | "EXPIRED") {
  const allocation = state.allocations.find((item) => item.id === id);
  if (!allocation || allocation.status !== "PENDING_CONFIRMATION") return;
  const auction = state.auctions.find((item) => item.code === allocation.auctionCode)!;
  if (status === "CONFIRMED") {
    commit(auction.lotCode, allocation.quantity);
    createTransaction({ mechanism: "SUPPLIER_LED_AUCTION", sourceRef: id, sourceParent: auction.code, buyer: allocation.buyer, lotCode: auction.lotCode, crop: auction.crop, variety: auction.variety, quantity: allocation.quantity, price: allocation.price, deliveryTerms: `${auction.deliveryLocation}${auction.deliveryTerms ? ` · ${auction.deliveryTerms}` : ""}` });
  } else notify(status === "DECLINED" ? t("supplier.activity.aBuyerDeclined") : t("supplier.activity.aResultExpired"), t("supplier.activity.kgChooseReplacementBid", { buyer: allocation.buyer, outcome: status === "DECLINED" ? t("supplier.activity.declined") : t("supplier.activity.didNotConfirm"), quantity: allocation.quantity.toLocaleString(LOCALE) }), `/supplier/auctions/${auction.code}`, "warning");
  set((current) => ({
    ...current,
    allocations: current.allocations.map((item) => (item.id === id ? { ...item, status } : item)),
    bids: current.bids.map((bid) => (bid.code === allocation.bidCode ? { ...bid, status: status === "CONFIRMED" ? "CONFIRMED" : status } : bid)),
  }));
  maybeComplete(auction.code);
}

/** Done when nothing waits and the supplier is not choosing a replacement (FR-B3.2-34). */
function maybeComplete(code: string) {
  const all = state.allocations.filter((item) => item.auctionCode === code);
  if (all.some((item) => item.status === "PENDING_CONFIRMATION")) return;
  const confirmed = all.filter((item) => item.status === "CONFIRMED").reduce((sum, item) => sum + item.quantity, 0);
  const auction = state.auctions.find((item) => item.code === code)!;
  const spare = state.bids.some((bid) => bid.auctionCode === code && bid.status === "REJECTED");
  if (confirmed >= auction.quantity || !spare) closeAuction(code, confirmed > 0 ? "COMPLETED" : "NO_WINNER");
}

/** Close with what is confirmed and give the rest back to the lot. */
export function finishAuction(code: string): Result {
  const auction = state.auctions.find((item) => item.code === code);
  if (!auction || auction.status !== "PENDING_CONFIRMATION") return fail({ form: t("supplier.activity.nothingToFinish") });
  if (state.allocations.some((item) => item.auctionCode === code && item.status === "PENDING_CONFIRMATION")) return fail({ form: t("supplier.activity.waitBuyersStillConfirm") });
  const confirmed = state.allocations.some((item) => item.auctionCode === code && item.status === "CONFIRMED");
  closeAuction(code, confirmed ? "COMPLETED" : "NO_WINNER", t("supplier.activity.closedByYou"));
  return ok(undefined);
}

// ── Clock: deadlines, sessions, simulated bids ──────────────────────────────

let started = false;
let tick = 0;
export function startSupplierClock() {
  if (started) return;
  started = true;
  window.setInterval(() => {
    const now = Date.now();
    tick += 1;
    refreshProcurement(now);
    state.auctions.forEach((auction) => {
      if (auction.status === "SCHEDULED" && now >= auction.startTime) set((current) => ({ ...current, auctions: current.auctions.map((item) => (item.code === auction.code ? { ...item, status: "ACTIVE", history: [...item.history, log("SYSTEM", t("common.opened"))] } : item)) }));
      if (auction.status === "ACTIVE" && now >= auction.endTime) endAuction(auction.code, t("supplier.activity.endedOnTime"), "SYSTEM");
    });
    state.allocations.forEach((item) => item.status === "PENDING_CONFIRMATION" && now > item.deadline && answerAllocation(item.id, "EXPIRED"));
    state.matches.forEach((match) => {
      if (["PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"].includes(match.status) && now > match.deadline) {
        if (match.supplier === "PENDING" || match.buyerSide === "PENDING") {
          returnMatch(match);
          set((current) => ({ ...current, matches: current.matches.map((item) => (item.code === match.code ? { ...item, status: "EXPIRED" } : item)) }));
        }
      }
    });
    state.lots.forEach((lot) => {
      if (["PUBLISHED", "PARTIALLY_RESERVED"].includes(lot.status) && lot.availableUntil < todayIso() && lot.reserved === 0) set((current) => ({ ...current, lots: current.lots.map((item) => (item.code === lot.code ? { ...item, status: "EXPIRED" } : item)) }));
    });
    const slot = nextSlot(now - 11 * MINUTE);
    if (now >= slot.scheduled && !state.sessions.includes(slot.code)) runSupplierSession(slot);
    // Every ~45 s a simulated buyer bids on one of your open auctions (bids stay sealed to other buyers).
    if (tick % 45 === 0) {
      const auction = state.auctions.find((item) => item.status === "ACTIVE");
      if (auction) {
        const taken = new Set(state.bids.filter((bid) => bid.auctionCode === auction.code).map((bid) => bid.buyer));
        const buyer = BUYERS.find((name) => !taken.has(name));
        if (buyer) {
          const bid: BuyerBid = { code: nextId("BD"), auctionCode: auction.code, buyer, price: auction.startingPrice + 100 * ((tick / 45) % 15), quantity: Math.max(auction.minBid, Math.round(auction.quantity / 3 / 50) * 50), submittedAt: now, status: "SUBMITTED" };
          set((current) => ({ ...current, bids: [...current.bids, bid] }));
          notify(t("supplier.activity.newBid"), t("supplier.activity.bidOn", { buyer, code: auction.code }), `/supplier/auctions/${auction.code}`);
        }
      }
    }
  }, 1000);
}

// ── What waits for the supplier ─────────────────────────────────────────────

export function pendingActions(data: SupplierData, now = Date.now()) {
  const matches = data.matches.filter((match) => match.supplier === "PENDING" && ["PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"].includes(match.status) && now <= match.deadline);
  const awards = data.proposals.filter((proposal) => proposal.award?.status === "PENDING_SUPPLIER_CONFIRMATION");
  const rounds = data.proposals.filter((proposal) => proposal.rounds.at(-1)?.by === "BUYER" && proposal.rounds.at(-1)?.status === "PENDING");
  const toAllocate = data.auctions.filter((auction) => auction.status === "ENDED" || (auction.status === "PENDING_CONFIRMATION" && !data.allocations.some((item) => item.auctionCode === auction.code && item.status === "PENDING_CONFIRMATION")));
  const drafts = data.lots.filter((lot) => lot.status === "DRAFT");
  const areas = data.areas.filter((area) => area.status === "NEEDS_ADDITIONAL_INFORMATION");
  const identity = data.profile.status === "NEEDS_ADDITIONAL_INFORMATION" || data.profile.status === "NOT_SUBMITTED";
  return { matches, awards, rounds, toAllocate, drafts, areas, identity, total: matches.length + awards.length + rounds.length + toAllocate.length };
}

export const upcomingSlot = (now = Date.now()) => nextSlot(now);
export const deadlineOf = (date: string) => endOfDay(date);
export const instant = vnInstant;
export const DAYS = DAY;

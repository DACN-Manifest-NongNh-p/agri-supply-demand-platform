// Buyer state and every transition the BRDs allow, in one place. Pages read with useBuyerStore and
// call the actions; an action that breaks a rule returns the errors instead of changing anything.
// The other parties (suppliers, coordinator, matching engine) are simulated here for the demo;
// a backend takes those over later, and the rules stay the same.
import { useSyncExternalStore } from "react";
import { RULES } from "@/lib/site";
import { ensureFulfilment } from "@/lib/fulfilmentStore";
import { buyerProcurementApi, toAllocation, toDemand, toProposal, type AllocationView, type DemandView, type ProposalView } from "@/lib/procurement/api";
import { loadSaved, saveState } from "@/lib/persist";
import type { BuyerProfile as ServerBuyerProfile } from "@/lib/verification/types";
import type { Notice } from "@/components/notifications/NotificationBell";
import { canDeliver, meetsGrade } from "./catalog";
import { runSession, groupKey, type EngineOrder } from "./engine";
import { endOfDay, formatDate, formatDateRange, HOUR, nextSlot, lockedSlot, slotsOn, todayIso, vnDate, type SessionSlot } from "./time";
import {
  validateBuyOrder,
  type BuyOrderDraft,
  type Errors,
} from "./validation";
import * as seed from "./seed";
import { addresses as seedAddresses, type DeliveryAddress } from "../data/mockBuyer";
import type {
  Actor,
  Auction,
  AuctionAllocation,
  AwardAllocation,
  Bid,
  BookOrder,
  BuyerProfile,
  BuyOrder,
  ClearingPrice,
  Demand,
  MatchingSession,
  MatchResult,
  Mechanism,
  OrderStatus,
  Proposal,
  SupplyLot,
  Transaction,
  VerificationStatus,
} from "./types";
import { codeLabel, dataLabel, LOCALE, t } from "@/i18n";

export const SELF = seed.SELF;

/** Hours the other side has to confirm a result. The BRDs leave it open (Q-03); the admin rule applies. */
export const confirmHours = () => RULES.confirmationHours;

export type BuyerData = {
  profile: BuyerProfile;
  lots: SupplyLot[];
  demands: Demand[];
  proposals: Proposal[];
  awardAllocations: AwardAllocation[];
  auctions: Auction[];
  bids: Bid[];
  auctionAllocations: AuctionAllocation[];
  buyOrders: BuyOrder[];
  book: BookOrder[];
  sessions: MatchingSession[];
  prices: ClearingPrice[];
  matches: MatchResult[];
  transactions: Transaction[];
  notices: Notice[];
  /** Saved delivery points, default first; picked when declaring where to receive goods. */
  addresses: DeliveryAddress[];
  seq: number;
};

const KEY = "farmora.buyer.v2";

// Persisted so a cross-role demo (sign out, decide as the coordinator, sign back in) keeps its state.
let state: BuyerData = loadSaved<BuyerData>(KEY, () => ({
  profile: seed.seedProfile,
  lots: seed.seedLots,
  demands: [],
  proposals: [],
  awardAllocations: [],
  auctions: seed.seedAuctions,
  bids: seed.seedBids,
  auctionAllocations: seed.seedAuctionAllocations,
  buyOrders: seed.seedBuyOrders,
  book: seed.seedBook,
  sessions: seed.seedSessions,
  prices: seed.seedPrices,
  matches: seed.seedMatches,
  transactions: seed.seedTransactions,
  notices: [],
  addresses: seedAddresses,
  seq: 100,
}));

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

function set(update: (current: BuyerData) => BuyerData) {
  state = update(state);
  saveState(KEY, state);
  emit();
}

export function getBuyerData() {
  return state;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The whole buyer state; a new object after every change, the same one otherwise. */
export function useBuyerData(): BuyerData {
  return useSyncExternalStore(subscribe, getBuyerData);
}

export type Result<T = undefined> = { ok: true; value: T } | { ok: false; errors: Errors };
const ok = <T,>(value: T): Result<T> => ({ ok: true, value });
const fail = (errors: Errors): Result<never> => ({ ok: false, errors });

/** Ids continue from a counter shared by all entities. */
function nextId(prefix: string) {
  state = { ...state, seq: state.seq + 1 };
  return `${prefix}-${state.seq + 4000}`;
}

const log = (by: Actor, action: string, note?: string) => ({ at: Date.now(), by, action, note });

function notify(notice: Omit<Notice, "id">) {
  set((current) => ({ ...current, notices: [{ ...notice, id: `N-${Date.now()}-${current.notices.length}` }, ...current.notices].slice(0, 30) }));
}

export function dismissNotice(id: string) {
  set((current) => ({ ...current, notices: current.notices.filter((item) => item.id !== id) }));
}

const later = (ms: number, run: () => void) => window.setTimeout(run, ms);

// ── B0-Buyer: the verification gate ────────────────────────────────────────

/** Every action that commits the buyer to a trade goes through this (BR-B0B-07, §6.3). */
export function verificationBlock(): Errors | null {
  const status = state.profile.status;
  if (status === "VERIFIED") return null;
  const why: Record<Exclude<VerificationStatus, "VERIFIED">, string> = {
    NOT_SUBMITTED: t("buyer.activity.submitBusinessProfileVerificationFirst"),
    PENDING_VERIFICATION: t("buyer.activity.profileWaitingReviewTradingOpensOnce"),
    UNDER_REVIEW: t("buyer.activity.profileBeingReviewedTradingOpensOnce"),
    NEEDS_ADDITIONAL_INFORMATION: t("buyer.activity.farmoraAskedMoreInformationProfileTrading"),
    REJECTED: t("buyer.activity.verificationRejectedFixProfileSubmitAgain"),
  };
  return { form: why[status], gate: "verification" };
}

const BUSINESS_TYPES = ["PROCESSING_COMPANY", "DISTRIBUTOR", "WHOLESALER", "RETAILER", "FOOD_SERVICE", "EXPORTER", "COOPERATIVE", "HOUSEHOLD_BUSINESS", "OTHER"];

/** Copies where the business profile stands on the backend into this store, so the trading gate follows it. */
export function syncBuyerProfile(server: ServerBuyerProfile) {
  set((current) => ({
    ...current,
    profile: {
      ...current.profile,
      businessName: server.businessName ?? current.profile.businessName,
      businessType: BUSINESS_TYPES.includes(server.businessType ?? "") ? (server.businessType as BuyerProfile["businessType"]) : current.profile.businessType,
      registrationNumber: server.businessRegNo ?? "",
      taxCode: server.taxCode ?? "",
      industry: server.industry ?? "",
      businessEmail: server.businessEmail ?? "",
      businessPhone: server.businessPhone ?? "",
      country: server.country ?? current.profile.country,
      province: server.province ?? "",
      ward: server.ward ?? "",
      streetAddress: server.streetAddress ?? "",
      representativeName: server.repName ?? "",
      representativePosition: server.repPosition ?? "",
      representativeEmail: server.repEmail ?? "",
      representativePhone: server.repPhone ?? "",
      representativeType: server.repType === "AUTHORIZED_REPRESENTATIVE" ? "AUTHORIZED_REPRESENTATIVE" : "LEGAL_REPRESENTATIVE",
      status: server.review.status,
      verifiedAt: server.review.verifiedAt ? Date.parse(server.review.verifiedAt) : undefined,
      reviewNote: server.review.note ?? undefined,
    },
  }));
}

// ── Supply lots ────────────────────────────────────────────────────────────

export const tradable = (lot?: SupplyLot) => !!lot && (lot.status === "PUBLISHED" || lot.status === "PARTIALLY_RESERVED");

function createTransaction(input: Omit<Transaction, "code" | "status" | "createdAt" | "unit" | "total">, serverCode?: string) {
  const code = serverCode ?? nextId("TX");
  const transaction: Transaction = { ...input, code, unit: "kg", total: input.quantity * input.price, status: "PENDING_TERM_SHEET", createdAt: Date.now() };
  set((current) => ({ ...current, transactions: [transaction, ...current.transactions] }));
  // B4: the system drafts the term sheet straight away (FR-B4-01).
  ensureFulfilment({ code, mechanism: input.mechanism, buyer: SELF, supplier: input.supplier, lotCode: input.lotCode, crop: input.crop, variety: input.variety, quantity: input.quantity, price: input.price, deliveryTerms: input.deliveryTerms, createdAt: transaction.createdAt }, "BUYER");
  notify({
    tone: "info",
    title: t("buyer.common.transactionCreated", { code }),
    detail: t("buyer.activity.kgNextTermSheet", { quantity: input.quantity.toLocaleString(LOCALE), crop: dataLabel(input.crop).toLowerCase(), supplier: input.supplier }),
    link: { label: t("buyer.activity.openTransaction"), to: `/buyer/transactions/${code}` },
  });
  return code;
}

// ── B3.1 Buyer-led procurement (backend: /api/buyer/demands, /api/buyer/proposals) ─────────────

/**
 * An allocation the supplier confirmed formed a transaction on the server. Until the transaction stages (B4–B8)
 * have their own API, the fulfilment demo starts from it here, under the server's code.
 */
function formTransactions(allocations: AllocationView[], proposals: ProposalView[], demands: DemandView[]) {
  for (const allocation of allocations) {
    const code = allocation.transactionCode;
    if (allocation.status !== "CONFIRMED" || !code || state.transactions.some((item) => item.code === code)) continue;
    const proposal = proposals.find((item) => item.code === allocation.proposalCode);
    const demand = demands.find((item) => item.code === allocation.demandCode);
    if (!proposal || !demand) continue;
    createTransaction(
      {
        mechanism: "BUYER_LED_PROCUREMENT",
        sourceRef: allocation.id,
        sourceParent: allocation.demandCode,
        supplier: allocation.supplierName,
        lotCode: allocation.lotCode,
        crop: demand.productName,
        variety: demand.varietyName ?? "",
        quantity: Number(allocation.quantity),
        price: Number(allocation.price),
        qualityTerms: proposal.qualityDescription ?? "",
        deliveryTerms: t("buyer.activity.toOn", { deliveryMethod: proposal.deliveryMethod, deliveryLocation: proposal.deliveryLocation, deliveryDate: formatDate(proposal.deliveryDate) }),
        additionalTerms: allocation.terms ?? undefined,
        buyerConfirmedAt: Date.parse(allocation.createdAt),
        supplierConfirmedAt: allocation.respondedAt ? Date.parse(allocation.respondedAt) : Date.now(),
      },
      code,
    );
  }
}

let lastProcurementSync = 0;

/** Loads the buyer's demands, proposals and allocations from the server (on every visit of the area). */
export async function syncProcurement() {
  lastProcurementSync = Date.now();
  const bundle = await buyerProcurementApi.bundle();
  set((current) => ({
    ...current,
    demands: bundle.demands.map(toDemand),
    proposals: bundle.proposals.map(toProposal),
    awardAllocations: bundle.allocations.map(toAllocation),
  }));
  formTransactions(bundle.allocations, bundle.proposals, bundle.demands);
}

export const pendingRound = (proposal: Proposal) => proposal.negotiations.find((round) => round.status === "PENDING");

// ── B3.3 Order matching ────────────────────────────────────────────────────

const recomputeStatus = (order: BuyOrder): OrderStatus =>
  order.status === "CANCELLED" || order.status === "EXPIRED" ? order.status : order.remaining <= 0 ? "FILLED" : order.remaining < order.requested ? "PARTIALLY_FILLED" : "OPEN";

const orderIsLive = (order: BuyOrder) => order.status === "OPEN" || order.status === "PARTIALLY_FILLED";

/** A buy order is locked from its session's cut-off until the session ran (FR-B3.3-17). */
export function orderLocked(order: BuyOrder, now = Date.now()) {
  const slot = lockedSlot(now);
  return !!slot && orderIsLive(order) && order.priorityTime < slot.cutoff && !state.sessions.some((session) => session.code === slot.code);
}

/** The next session that has not run yet: the one a new order joins (B3.3.1 step 9). */
export function upcomingSlot(now = Date.now(), data = state): SessionSlot {
  let slot = nextSlot(now);
  const locked = lockedSlot(now);
  if (locked && !data.sessions.some((session) => session.code === locked.code)) return locked;
  while (data.sessions.some((session) => session.code === slot.code)) slot = nextSlot(slot.cutoff + 1);
  return slot;
}

export function placeBuyOrder(draft: BuyOrderDraft): Result<string> {
  const blocked = verificationBlock();
  if (blocked) return fail(blocked);
  const errors = validateBuyOrder(draft);
  if (Object.keys(errors).length) return fail(errors);
  const now = Date.now();
  const code = nextId("BO");
  const order: BuyOrder = { ...draft, code, remaining: draft.requested, priorityTime: now, status: "OPEN", createdAt: now, history: [log("BUYER", "CREATED", t("buyer.activity.kgMaxVndKg", { requested: draft.requested.toLocaleString(LOCALE), maxPrice: draft.maxPrice.toLocaleString(LOCALE) }))] };
  set((current) => ({ ...current, buyOrders: [order, ...current.buyOrders] }));
  return ok(code);
}

/** Price change or larger quantity resets time priority; anything else keeps it (A-05). */
export function updateBuyOrder(code: string, draft: BuyOrderDraft): Result {
  const blocked = verificationBlock();
  if (blocked) return fail(blocked);
  const order = state.buyOrders.find((item) => item.code === code);
  if (!order || !orderIsLive(order)) return fail({ form: t("buyer.activity.onlyOpenPartlyFilledOrderChanged") });
  if (orderLocked(order)) return fail({ form: t("buyer.activity.orderLockedRunningSessionTryAgain") });
  const filled = order.requested - order.remaining;
  const errors = validateBuyOrder(draft, filled);
  if (Object.keys(errors).length) return fail(errors);
  const resetPriority = draft.maxPrice !== order.maxPrice || draft.requested > order.requested;
  set((current) => ({
    ...current,
    buyOrders: current.buyOrders.map((item) => {
      if (item.code !== code) return item;
      const next: BuyOrder = {
        ...item,
        ...draft,
        remaining: draft.requested - filled,
        priorityTime: resetPriority ? Date.now() : item.priorityTime,
        history: [...item.history, log("BUYER", "UPDATED", resetPriority ? t("buyer.activity.priceQuantityRaisedTimePriorityReset") : t("buyer.activity.timePriorityKept"))],
      };
      return { ...next, status: recomputeStatus(next) };
    }),
  }));
  return ok(undefined);
}

/** Cancels what is not yet matched; pending match results are not affected. */
export function cancelBuyOrder(code: string): Result {
  const blocked = verificationBlock();
  if (blocked) return fail(blocked);
  const order = state.buyOrders.find((item) => item.code === code);
  if (!order || !orderIsLive(order)) return fail({ form: t("buyer.activity.onlyOpenPartlyFilledOrderCancelled") });
  if (orderLocked(order)) return fail({ form: t("buyer.activity.orderLockedRunningSessionTryAgain") });
  set((current) => ({
    ...current,
    buyOrders: current.buyOrders.map((item) => (item.code === code ? { ...item, status: "CANCELLED", history: [...item.history, log("BUYER", "CANCELLED", t("buyer.activity.kgNotMatchedWereCancelled", { remaining: item.remaining.toLocaleString(LOCALE) }))] } : item)),
  }));
  return ok(undefined);
}

function finishMatch(code: string) {
  const match = state.matches.find((item) => item.code === code)!;
  if (match.buyer !== "CONFIRMED" || match.supplierSide !== "CONFIRMED") return;
  const now = Date.now();
  set((current) => ({ ...current, matches: current.matches.map((item) => (item.code === code ? { ...item, status: "CONFIRMED", confirmedAt: now } : item)) }));
  const order = state.buyOrders.find((item) => item.code === match.buyOrderCode)!;
  const lot = state.lots.find((item) => item.code === match.lotCode);
  createTransaction({
    mechanism: "ORDER_MATCHING",
    sourceRef: code,
    sourceParent: match.buyOrderCode,
    supplier: match.supplier,
    lotCode: match.lotCode,
    crop: match.crop,
    variety: match.variety,
    quantity: match.quantity,
    price: match.clearingPrice,
    qualityTerms: t("buyer.activity.gradeGradeEvidence", { grade: match.grade, evidence: lot ? `, ${lot.qualityEvidence === "DOCUMENT_VERIFIED" ? t("buyer.activity.documentVerified") : t("buyer.activity.selfDeclared")}` : "" }),
    deliveryTerms: t("buyer.activity.toDeliveryLocationDeliveryStartConditions", { deliveryLocation: order.deliveryLocation, deliveryStart: formatDateRange(order.deliveryStart, order.deliveryEnd), conditions: order.deliveryConditions ? `; ${order.deliveryConditions}` : "" }),
    additionalTerms: order.additionalConditions,
    buyerConfirmedAt: now,
    supplierConfirmedAt: now,
  });
}

/** B3.3.5: each side confirms on its own; the transaction exists only when both have. */
export function confirmMatch(code: string): Result {
  const blocked = verificationBlock();
  if (blocked) return fail(blocked);
  const match = state.matches.find((item) => item.code === code);
  if (!match || !["PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"].includes(match.status) || match.buyer !== "PENDING") return fail({ form: t("buyer.activity.resultCannotConfirmed") });
  if (Date.now() > match.deadline) return fail({ form: t("buyer.activity.confirmationDeadlinePassed") });
  set((current) => ({
    ...current,
    matches: current.matches.map((item) => (item.code === code ? { ...item, buyer: "CONFIRMED", status: item.supplierSide === "CONFIRMED" ? item.status : "PARTIALLY_CONFIRMED" } : item)),
  }));
  finishMatch(code);
  return ok(undefined);
}

/** Rejecting gives the quantity back to the order if it is still live (§7.6). */
export function rejectMatch(code: string, reason: string): Result {
  const blocked = verificationBlock();
  if (blocked) return fail(blocked);
  if (!reason.trim()) return fail({ reason: t("common.giveAReason") });
  const match = state.matches.find((item) => item.code === code);
  if (!match || !["PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"].includes(match.status) || match.buyer !== "PENDING") return fail({ form: t("buyer.activity.resultCannotRejected") });
  releaseMatch(code, "REJECTED", reason.trim());
  return ok(undefined);
}

function releaseMatch(code: string, status: "REJECTED" | "EXPIRED", reason: string) {
  const match = state.matches.find((item) => item.code === code)!;
  set((current) => ({
    ...current,
    matches: current.matches.map((item) => (item.code === code ? { ...item, status, buyer: status === "REJECTED" ? "REJECTED" : item.buyer, reason } : item)),
    buyOrders: current.buyOrders.map((order) => {
      if (order.code !== match.buyOrderCode) return order;
      if (!orderIsLive(order) && order.status !== "FILLED") return order;
      const next = { ...order, remaining: order.remaining + match.quantity, history: [...order.history, log("SYSTEM", "UPDATED", t("buyer.activity.kgBackFrom", { quantity: match.quantity.toLocaleString(LOCALE), code, status: codeLabel(status) }))] };
      return { ...next, status: recomputeStatus({ ...next, status: "OPEN" }) };
    }),
    book: current.book.map((order) => (order.code === match.sellOrderCode ? { ...order, remaining: order.remaining + match.quantity } : order)),
  }));
}

/** Demo: the supplier side confirms each new match result a few seconds after the session. */
function simulateSupplierMatchConfirmation(code: string, index: number) {
  later(5000 + index * 2500, () => {
    const match = state.matches.find((item) => item.code === code);
    if (!match || match.supplierSide !== "PENDING" || !["PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"].includes(match.status)) return;
    set((current) => ({
      ...current,
      matches: current.matches.map((item) => (item.code === code ? { ...item, supplierSide: "CONFIRMED", status: item.buyer === "CONFIRMED" ? item.status : "PARTIALLY_CONFIRMED" } : item)),
    }));
    finishMatch(code);
  });
}


/** B3.3.4: snapshot at cut-off, run the engine, create match results, publish prices. */
export function runMatchingSession(slot: SessionSlot) {
  if (state.sessions.some((session) => session.code === slot.code)) return;
  const now = Date.now();
  const mine = state.buyOrders.filter((order) => orderIsLive(order) && order.priorityTime < Math.max(slot.cutoff, now - 1) && order.remaining > 0);
  const snapshot: EngineOrder[] = [
    ...mine.map((order) => ({ code: order.code, side: "BUY" as const, owner: SELF, crop: order.crop, variety: order.variety, grade: order.grade, zone: order.zone, remaining: order.remaining, limitPrice: order.maxPrice, certifications: order.certifications, from: order.deliveryStart, until: order.deliveryEnd, priorityTime: order.priorityTime })),
    ...state.book.filter((order) => order.remaining > 0 && order.until >= vnDate(now)).map((order) => ({ ...order })),
  ];
  const references: Record<string, number> = {};
  for (const price of [...state.prices].sort((a, b) => a.at - b.at)) references[groupKey(price)] = price.price;
  const { matches, prices } = runSession(snapshot, references);

  const sell = new Map(state.book.map((order) => [order.code, order]));
  const created: MatchResult[] = matches
    .filter((match) => mine.some((order) => order.code === match.buy))
    .map((match) => {
      const counter = sell.get(match.sell)!;
      const lot = state.lots.find((item) => item.code === counter.lotCode);
      return {
        code: nextId("MR"),
        sessionCode: slot.code,
        buyOrderCode: match.buy,
        sellOrderCode: match.sell,
        supplier: counter.owner,
        lotCode: counter.lotCode ?? "",
        crop: counter.crop,
        variety: counter.variety ?? lot?.variety ?? "",
        grade: counter.grade,
        quantity: match.quantity,
        clearingPrice: match.price,
        total: match.quantity * match.price,
        buyer: "PENDING" as const,
        supplierSide: "PENDING" as const,
        status: "PENDING_CONFIRMATION" as const,
        deadline: now + confirmHours() * HOUR,
        matchedAt: now,
      };
    });

  const used = new Map<string, number>();
  for (const match of matches) {
    used.set(match.buy, (used.get(match.buy) ?? 0) + match.quantity);
    used.set(match.sell, (used.get(match.sell) ?? 0) + match.quantity);
  }
  const matched = matches.reduce((sum, match) => sum + match.quantity, 0);

  set((current) => ({
    ...current,
    sessions: [
      ...current.sessions,
      { ...slot, status: "COMPLETED", buyOrders: snapshot.filter((order) => order.side === "BUY").length, sellOrders: snapshot.filter((order) => order.side === "SELL").length, matchedQuantity: matched },
    ],
    prices: [...current.prices, ...prices.map((price) => ({ sessionCode: slot.code, crop: price.crop, variety: price.variety, grade: price.grade, zone: price.zone, price: price.price, volume: price.volume, at: now }))],
    matches: [...created, ...current.matches],
    book: current.book.map((order) => (used.has(order.code) ? { ...order, remaining: order.remaining - used.get(order.code)! } : order)),
    buyOrders: current.buyOrders.map((order) => {
      const quantity = used.get(order.code);
      if (!quantity) return order;
      const next = { ...order, remaining: order.remaining - quantity };
      const status = recomputeStatus(next);
      return { ...next, status, history: [...order.history, log("SYSTEM", status, t("buyer.activity.kgMatchedSession", { quantity: quantity.toLocaleString(LOCALE), type: codeLabel(slot.type) }))] };
    }),
  }));

  created.forEach((match, index) => simulateSupplierMatchConfirmation(match.code, index));
  if (created.length > 0) {
    notify({
      tone: "urgent",
      title: t("buyer.activity.matchResultsToConfirm", { created: created.length, pluralSuffix: created.length === 1 ? "" : "s" }),
      detail: t("buyer.activity.sessionConfirmWithinH", { type: codeLabel(slot.type), created: created.map((match) => t("buyer.activity.kgAt", { quantity: match.quantity.toLocaleString(LOCALE), clearingPrice: match.clearingPrice.toLocaleString(LOCALE) })).join(", "), confirmHours: confirmHours() }),
      link: { label: t("buyer.activity.reviewResults"), to: "/buyer/orders?tab=matches" },
    });
  } else if (mine.length > 0) {
    notify({ tone: "info", title: t("buyer.activity.noMatchOrdersSession", { type: codeLabel(slot.type) }), detail: t("buyer.activity.openOrdersCarryOverNextSession"), link: { label: t("buyer.activity.myBuyOrders"), to: "/buyer/orders" } });
  }
}

/** Demo: run the coming session right away instead of waiting for its time. */
export function demoRunNextSession() {
  const slot = upcomingSlot();
  const now = Date.now();
  state = { ...state, seq: state.seq + 1 };
  runMatchingSession({ ...slot, code: `${slot.code}-DEMO-${state.seq}`, cutoff: now, scheduled: now });
}

// ── Clock: everything that happens because time passed ─────────────────────

let started = false;

export function startBuyerClock() {
  if (started) return;
  started = true;
  tick();
  window.setInterval(tick, 1000);
}

function tick() {
  const now = Date.now();
  const today = todayIso();

  // B3.1: the server closes demands at their deadline and lets unanswered awards lapse; while something is
  // waiting on the other side, reload every 30 s so answers and deadlines show up.
  const waiting = state.demands.some((item) => item.status === "PUBLISHED") || state.awardAllocations.some((item) => item.status === "PENDING_SUPPLIER_CONFIRMATION") || state.proposals.some((item) => pendingRound(item));
  if (waiting && now - lastProcurementSync > 30_000) {
    lastProcurementSync = now;
    void syncProcurement().catch(() => undefined);
  }
  // B3.3: sessions run at their time; results and orders expire.
  for (const slot of slotsOn(today)) {
    if (slot.scheduled <= now && now - slot.scheduled < HOUR && !state.sessions.some((session) => session.code === slot.code)) runMatchingSession(slot);
  }
  for (const match of state.matches) {
    if ((match.status === "PENDING_CONFIRMATION" || match.status === "PARTIALLY_CONFIRMED") && match.deadline <= now) releaseMatch(match.code, "EXPIRED", t("buyer.activity.notConfirmedBeforeDeadline"));
  }
  for (const order of state.buyOrders) {
    if (!orderIsLive(order)) continue;
    const end = order.timeInForce === "DAY" ? endOfDay(vnDate(order.createdAt)) : endOfDay(order.validUntil ?? today);
    if (end <= now)
      set((current) => ({
        ...current,
        buyOrders: current.buyOrders.map((item) => (item.code === order.code ? { ...item, status: "EXPIRED", history: [...item.history, log("SYSTEM", "EXPIRED")] } : item)),
      }));
  }
}

// ── Derived views ──────────────────────────────────────────────────────────

export function pendingActions(data: BuyerData, now = Date.now()) {
  return {
    matches: data.matches.filter((match) => match.buyer === "PENDING" && ["PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"].includes(match.status) && match.deadline > now),
    toEvaluate: data.demands.filter((demand) => demand.status === "CLOSED" || demand.status === "UNDER_EVALUATION"),
    counters: data.proposals.filter((proposal) => proposal.status === "UNDER_REVIEW" && pendingRound(proposal)?.by === "SUPPLIER"),
    declinedAwards: data.awardAllocations.filter(
      (item) => item.status === "DECLINED" && !data.awardAllocations.some((other) => other.demandCode === item.demandCode && other.createdAt > item.createdAt),
    ),
  };
}

export function mechanismPath(mechanism: Mechanism, parent: string) {
  if (mechanism === "BUYER_LED_PROCUREMENT") return `/buyer/demands/${parent}`;
  if (mechanism === "SUPPLIER_LED_AUCTION") return `/buyer/auctions/${parent}`;
  return `/buyer/orders/${parent}`;
}

/** Lots a buy order could match on product, grade, certificates, window and route (no prices shown). */
export function compatibleLots(order: Pick<BuyOrder, "crop" | "variety" | "grade" | "certifications" | "zone" | "deliveryStart" | "deliveryEnd">, lots = state.lots) {
  return lots.filter(
    (lot) =>
      tradable(lot) &&
      lot.crop === order.crop &&
      (!order.variety || lot.variety === order.variety) &&
      meetsGrade(lot.grade, order.grade) &&
      order.certifications.every((cert) => lot.certifications.includes(cert)) &&
      lot.availableFrom <= order.deliveryEnd &&
      order.deliveryStart <= lot.availableUntil &&
      canDeliver(lot.zone, order.zone),
  );
}

// ── Delivery points ────────────────────────────────────────────────────────

export function addAddress(address: Omit<DeliveryAddress, "id">) {
  const id = `ADR-${Date.now()}`;
  set((current) => ({ ...current, addresses: [...current.addresses, { ...address, id }] }));
  return id;
}

export function updateAddress(address: DeliveryAddress) {
  set((current) => ({ ...current, addresses: current.addresses.map((item) => (item.id === address.id ? address : item)) }));
}

export function removeAddress(id: string) {
  set((current) => ({ ...current, addresses: current.addresses.filter((item) => item.id !== id) }));
}

export function makeDefaultAddress(id: string) {
  set((current) => ({ ...current, addresses: [...current.addresses.filter((item) => item.id === id), ...current.addresses.filter((item) => item.id !== id)] }));
}

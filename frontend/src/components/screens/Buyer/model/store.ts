// Buyer state and every transition the BRDs allow, in one place. Pages read with useBuyerStore and
// call the actions; an action that breaks a rule returns the errors instead of changing anything.
// The other parties (suppliers, coordinator, matching engine) are simulated here for the demo;
// a backend takes those over later, and the rules stay the same.
import { useSyncExternalStore } from "react";
import { RULES } from "@/lib/site";
import { ensureFulfilment } from "@/lib/fulfilmentStore";
import { buyerProcurementApi, errorsOf, toAllocation, toDemand, toProposal, type AllocationView, type DemandDetail, type DemandView, type ProposalView } from "@/lib/procurement/api";
import { loadSaved, saveState } from "@/lib/persist";
import type { BuyerProfile as ServerBuyerProfile } from "@/lib/verification/types";
import type { Notice } from "@/components/notifications/NotificationBell";
import { canDeliver, meetsGrade } from "./catalog";
import { runSession, groupKey, type EngineOrder } from "./engine";
import { endOfDay, formatDate, formatDateRange, HOUR, nextSlot, lockedSlot, slotsOn, todayIso, vnDate, type SessionSlot } from "./time";
import {
  validateBid,
  validateBuyOrder,
  type BidDraft,
  type BuyOrderDraft,
  type DemandDraft,
  type Errors,
  type PublishDraft,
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

// ── Supply lot counter (FR-B3-03 → 05) ─────────────────────────────────────

function lotStatus(lot: SupplyLot): SupplyLot["status"] {
  if (lot.status === "EXPIRED") return lot.status;
  if (lot.available <= 0) return "FULLY_RESERVED";
  return lot.available < lot.quantity ? "PARTIALLY_RESERVED" : "PUBLISHED";
}

function changeLot(lots: SupplyLot[], code: string, delta: number) {
  return lots.map((lot) => {
    if (lot.code !== code) return lot;
    const next = { ...lot, available: Math.max(0, Math.min(lot.quantity, lot.available + delta)) };
    return { ...next, status: lotStatus(next) };
  });
}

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

/** Replaces one demand, its proposals and allocations with what the server returned. */
function applyDetail(detail: DemandDetail) {
  const demand = toDemand(detail.demand);
  set((current) => ({
    ...current,
    demands: current.demands.some((item) => item.code === demand.code) ? current.demands.map((item) => (item.code === demand.code ? demand : item)) : [demand, ...current.demands],
    proposals: [...current.proposals.filter((item) => item.demandCode !== demand.code), ...detail.proposals.map(toProposal)],
    awardAllocations: [...current.awardAllocations.filter((item) => item.demandCode !== demand.code), ...detail.allocations.map(toAllocation)],
  }));
  formTransactions(detail.allocations, detail.proposals, [detail.demand]);
}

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

/** Runs a call, puts its demand into the store and answers like the other actions. */
async function procurementCall<T = undefined>(call: () => Promise<DemandDetail>, value?: (detail: DemandDetail) => T): Promise<Result<T>> {
  try {
    const detail = await call();
    applyDetail(detail);
    return ok(value ? value(detail) : (undefined as T));
  } catch (error) {
    return fail(errorsOf(error));
  }
}

/** B3.1.1: create or edit a demand while it is a draft. Drafts need no verification (A-03). */
export function saveDemand(draft: DemandDraft, code?: string): Promise<Result<string>> {
  return procurementCall(() => (code ? buyerProcurementApi.update(code, draft) : buyerProcurementApi.create(draft)), (detail) => detail.demand.code);
}

/** B3.1.2: publish. Quantity, quality and criteria are frozen from here (FR-B3.1-07). */
export function publishDemand(code: string, draft: PublishDraft): Promise<Result> {
  const blocked = verificationBlock();
  if (blocked) return Promise.resolve(fail(blocked));
  return procurementCall(() => buyerProcurementApi.publish(code, draft));
}

/** B3.1.4: close early, with a reason. */
export function closeDemandEarly(code: string, reason: string): Promise<Result> {
  return procurementCall(() => buyerProcurementApi.close(code, reason));
}

/** FR-B3.1-21 (Could): reopen a closed demand with a new deadline. */
export function reopenDemand(code: string, deadline: number, reason: string): Promise<Result> {
  const blocked = verificationBlock();
  if (blocked) return Promise.resolve(fail(blocked));
  return procurementCall(() => buyerProcurementApi.reopen(code, deadline, reason));
}

/** FR-B3.1-08: cancel before AWARDED, with a reason; every proposal becomes NOT_SELECTED. */
export function cancelDemand(code: string, reason: string): Promise<Result> {
  return procurementCall(() => buyerProcurementApi.cancel(code, reason));
}

/** B3.1.5 step 1–2: open the evaluation; the server re-checks every proposal against its lot. */
export function startEvaluation(code: string): Promise<Result> {
  return procurementCall(() => buyerProcurementApi.startEvaluation(code));
}

export const pendingRound = (proposal: Proposal) => proposal.negotiations.find((round) => round.status === "PENDING");

/** B3.1.6: the buyer proposes new terms on a proposal under review. */
export function proposeTerms(proposalCode: string, input: { price?: number; quantity?: number; terms?: string; note?: string }): Promise<Result> {
  const blocked = verificationBlock();
  if (blocked) return Promise.resolve(fail(blocked));
  return procurementCall(() => buyerProcurementApi.proposeTerms(proposalCode, input));
}

/** The buyer answers a supplier's counter. */
export function answerCounter(proposalCode: string, answer: "ACCEPT" | "REJECT"): Promise<Result> {
  const blocked = verificationBlock();
  if (blocked) return Promise.resolve(fail(blocked));
  return procurementCall(() => buyerProcurementApi.answerCounter(proposalCode, answer));
}

/** A counter from the buyer closes the supplier's round as COUNTERED and opens a new one. */
export function counterSupplier(proposalCode: string, input: { price?: number; quantity?: number; terms?: string; note?: string }): Promise<Result> {
  return procurementCall(() => buyerProcurementApi.counter(proposalCode, input));
}

export function withdrawTerms(proposalCode: string): Promise<Result> {
  return procurementCall(() => buyerProcurementApi.withdrawTerms(proposalCode));
}

/**
 * B3.1.6 steps 5–8: confirm the award. The server checks VAL17–19 and reserves every lot at once or none
 * (NFR-B3.1-03). Also used to add proposals after a supplier declined (FR-B3.1-35).
 */
export function confirmAward(demandCode: string, proposalCodes: string[]): Promise<Result> {
  const blocked = verificationBlock();
  if (blocked) return Promise.resolve(fail(blocked));
  if (proposalCodes.length === 0) return Promise.resolve(fail({ form: t("buyer.activity.selectLeastOneProposal") }));
  return procurementCall(() => buyerProcurementApi.award(demandCode, proposalCodes));
}

// ── B3.2 Supplier-led auction ──────────────────────────────────────────────

const myBid = (auctionCode: string, data = state) => data.bids.find((bid) => bid.auctionCode === auctionCode && bid.status !== "WITHDRAWN");

/** B3.2.3: one live bid per buyer; a second submit updates it (B3.2.3-E3). */
export function submitBid(auctionCode: string, draft: BidDraft): Result {
  const blocked = verificationBlock();
  if (blocked) return fail(blocked);
  const auction = state.auctions.find((item) => item.code === auctionCode);
  if (!auction) return fail({ form: t("buyer.activity.auctionNotFound") });
  const errors = validateBid(auction, draft, Date.now());
  if (Object.keys(errors).length) return fail(errors);
  const existing = myBid(auctionCode);
  const note = t("buyer.activity.vndKgKg", { price: draft.price.toLocaleString(LOCALE), quantity: draft.quantity.toLocaleString(LOCALE) });
  if (existing && existing.status === "SUBMITTED") {
    set((current) => ({
      ...current,
      bids: current.bids.map((bid) => (bid.code === existing.code ? { ...bid, ...draft, submittedAt: Date.now(), history: [...bid.history, log("BUYER", t("buyer.activity.bidUpdated"), note)] } : bid)),
    }));
  } else {
    const bid: Bid = { code: nextId("BID"), auctionCode, ...draft, status: "SUBMITTED", submittedAt: Date.now(), history: [log("BUYER", t("buyer.activity.bidSubmitted"), note)] };
    set((current) => ({ ...current, bids: [...current.bids, bid] }));
  }
  return ok(undefined);
}

export function withdrawBid(auctionCode: string): Result {
  const blocked = verificationBlock();
  if (blocked) return fail(blocked);
  const auction = state.auctions.find((item) => item.code === auctionCode);
  const bid = myBid(auctionCode);
  if (auction?.status !== "ACTIVE" || bid?.status !== "SUBMITTED") return fail({ form: t("buyer.activity.bidsOnlyWithdrawnWhileAuctionOpen") });
  set((current) => ({ ...current, bids: current.bids.map((item) => (item.code === bid.code ? { ...item, status: "WITHDRAWN", history: [...item.history, log("BUYER", t("buyer.activity.bidWithdrawn"))] } : item)) }));
  return ok(undefined);
}

/** B3.2.5: the buyer confirms or declines what the supplier allocated. Price and quantity are fixed. */
export function answerAuctionAllocation(id: string, answer: "CONFIRM" | "DECLINE", reason?: string): Result {
  const blocked = verificationBlock();
  if (blocked) return fail(blocked);
  const allocation = state.auctionAllocations.find((item) => item.id === id);
  if (allocation?.status !== "PENDING_CONFIRMATION" || Date.now() > allocation.deadline) return fail({ form: t("buyer.activity.resultNoLongerAnswered") });
  if (answer === "DECLINE" && !reason?.trim()) return fail({ reason: t("buyer.activity.tellSupplierWhyDecline") });
  const auction = state.auctions.find((item) => item.code === allocation.auctionCode)!;
  const now = Date.now();
  set((current) => ({
    ...current,
    lots: answer === "DECLINE" ? changeLot(current.lots, auction.lotCode, allocation.quantity) : current.lots,
    auctionAllocations: current.auctionAllocations.map((item) =>
      item.id === id ? { ...item, status: answer === "CONFIRM" ? "CONFIRMED" : "RELEASED", respondedAt: now, declineReason: reason?.trim() } : item,
    ),
    bids: current.bids.map((bid) =>
      bid.code === allocation.bidCode ? { ...bid, status: answer === "CONFIRM" ? "CONFIRMED" : "DECLINED", history: [...bid.history, log("BUYER", answer === "CONFIRM" ? t("buyer.activity.resultConfirmed") : t("buyer.activity.resultDeclined"), reason?.trim())] } : bid,
    ),
    auctions: current.auctions.map((item) => (item.code === auction.code ? { ...item, status: answer === "CONFIRM" ? "COMPLETED" : "NO_WINNER" } : item)),
  }));
  if (answer === "CONFIRM") {
    const lot = state.lots.find((item) => item.code === auction.lotCode)!;
    createTransaction({
      mechanism: "SUPPLIER_LED_AUCTION",
      sourceRef: id,
      sourceParent: auction.code,
      supplier: auction.supplier,
      lotCode: auction.lotCode,
      crop: auction.crop,
      variety: auction.variety,
      quantity: allocation.quantity,
      price: allocation.acceptedPrice,
      qualityTerms: t("buyer.activity.gradeEvidence", { grade: auction.grade, evidence: lot.qualityEvidence === "DOCUMENT_VERIFIED" ? t("buyer.activity.documentVerified") : t("buyer.activity.selfDeclared") }),
      deliveryTerms: [auction.deliveryLocation, auction.deliveryTerms].filter(Boolean).join("; "),
      additionalTerms: auction.additionalConditions,
      buyerConfirmedAt: now,
      supplierConfirmedAt: allocation.createdAt,
    });
  }
  return ok(undefined);
}

/** Demo: when an auction this buyer bid on ends, the supplier picks bids a few seconds later. */
function simulateSupplierSelection(auctionCode: string) {
  later(7000, () => {
    const auction = state.auctions.find((item) => item.code === auctionCode);
    const bid = myBid(auctionCode);
    if (auction?.status !== "ENDED") return;
    if (!bid || bid.status !== "SUBMITTED") {
      set((current) => ({ ...current, auctions: current.auctions.map((item) => (item.code === auctionCode ? { ...item, status: "COMPLETED" } : item)) }));
      return;
    }
    const chosen = bid.price >= auction.startingPrice * 1.04;
    const now = Date.now();
    if (!chosen) {
      set((current) => ({
        ...current,
        bids: current.bids.map((item) => (item.code === bid.code ? { ...item, status: "REJECTED", history: [...item.history, log("SUPPLIER", t("common.notSelected"))] } : item)),
        auctions: current.auctions.map((item) => (item.code === auctionCode ? { ...item, status: "COMPLETED" } : item)),
      }));
      notify({ tone: "info", title: t("buyer.activity.bidNotSelected", { auctionCode }), detail: t("buyer.activity.choseOtherBids", { supplier: auction.supplier }), link: { label: t("buyer.activity.openAuction"), to: `/buyer/auctions/${auctionCode}` } });
      return;
    }
    const quantity = Math.min(bid.quantity, auction.quantity);
    const allocation: AuctionAllocation = { id: nextId("AL"), auctionCode, bidCode: bid.code, quantity, acceptedPrice: bid.price, deadline: now + confirmHours() * HOUR, status: "PENDING_CONFIRMATION", createdAt: now };
    set((current) => ({
      ...current,
      auctionAllocations: [...current.auctionAllocations, allocation],
      bids: current.bids.map((item) => (item.code === bid.code ? { ...item, status: "ACCEPTED", history: [...item.history, log("SUPPLIER", t("buyer.activity.bidSelected"), t("buyer.activity.kgAllocated", { quantity: quantity.toLocaleString(LOCALE) }))] } : item)),
      auctions: current.auctions.map((item) => (item.code === auctionCode ? { ...item, status: "PENDING_CONFIRMATION" } : item)),
    }));
    notify({ tone: "urgent", title: t("buyer.activity.wonConfirmWithinH", { auctionCode, confirmHours: confirmHours() }), detail: t("buyer.activity.kgVndKg", { quantity: quantity.toLocaleString(LOCALE), price: bid.price.toLocaleString(LOCALE), supplier: auction.supplier }), link: { label: t("buyer.common.confirmResult"), to: `/buyer/auctions/${auctionCode}` } });
  });
}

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
  // B3.2: auctions start and end on time; allocations expire.
  for (const auction of state.auctions) {
    if (auction.status === "SCHEDULED" && auction.startTime <= now)
      set((current) => ({ ...current, auctions: current.auctions.map((item) => (item.code === auction.code ? { ...item, status: "ACTIVE" } : item)) }));
    if (auction.status === "ACTIVE" && auction.endTime <= now) {
      set((current) => ({ ...current, auctions: current.auctions.map((item) => (item.code === auction.code ? { ...item, status: "ENDED", endedAt: now, endReason: t("buyer.activity.endTimeReached") } : item)) }));
      simulateSupplierSelection(auction.code);
    }
  }
  for (const allocation of state.auctionAllocations) {
    if (allocation.status === "PENDING_CONFIRMATION" && allocation.deadline <= now) {
      const auction = state.auctions.find((item) => item.code === allocation.auctionCode)!;
      set((current) => ({
        ...current,
        lots: changeLot(current.lots, auction.lotCode, allocation.quantity),
        auctionAllocations: current.auctionAllocations.map((item) => (item.id === allocation.id ? { ...item, status: "RELEASED" } : item)),
        bids: current.bids.map((bid) => (bid.code === allocation.bidCode ? { ...bid, status: "EXPIRED" } : bid)),
        auctions: current.auctions.map((item) => (item.code === auction.code ? { ...item, status: "NO_WINNER" } : item)),
      }));
    }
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
    auctionResults: data.auctionAllocations.filter((item) => item.status === "PENDING_CONFIRMATION" && item.deadline > now),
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

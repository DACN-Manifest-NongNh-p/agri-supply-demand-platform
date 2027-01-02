// Labels and tones of record states. Every page takes them from here.
import { Ban, CalendarX, CircleCheck, CircleDashed, CircleX, Clock, FilePen, FileSearch, FileSignature, Info, PenLine, RotateCcw, Scale, TriangleAlert, Truck, Wallet, type LucideIcon } from "lucide-react";
import { codeLabel, t, translated } from "@/i18n";

/** A colour says what a state means to the user, not what kind of data it is. */
export type Tone = "neutral" | "info" | "success" | "warning" | "danger";

export const TONE_ICON: Record<Tone, LucideIcon> = {
  neutral: CircleDashed,
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleX,
};

export const TONE_CLASS: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  info: "bg-info-soft text-info",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-destructive-soft text-destructive",
};

type Status = { label: string; tone: Tone; icon?: LucideIcon };

const VERIFICATION = translated(() => ({
  NOT_SUBMITTED: { label: t("common.notSubmitted"), tone: "neutral" },
  PENDING_VERIFICATION: { label: t("verification.statusPending"), tone: "info", icon: Clock },
  UNDER_REVIEW: { label: t("verification.statusPending"), tone: "info", icon: Clock },
  NEEDS_ADDITIONAL_INFORMATION: { label: t("verification.statusNeedsMore"), tone: "warning" },
  VERIFIED: { label: t("landing.trustLabels.identity"), tone: "success" },
  REJECTED: { label: t("verification.statusRejected"), tone: "danger" },
} satisfies Record<string, Status>));

export const STATUS = translated(() => ({
  /** An account or a production area. */
  verification: VERIFICATION,
  /** A production area, as its owner sees it: the origin is declared until a coordinator checked it. */
  production_area: {
    NOT_SUBMITTED: { label: t("supplier.verification.originDeclared"), tone: "neutral" },
    PENDING_VERIFICATION: { label: t("supplier.areas.waiting"), tone: "info", icon: Clock },
    UNDER_REVIEW: { label: t("supplier.areas.waiting"), tone: "info", icon: Clock },
    NEEDS_ADDITIONAL_INFORMATION: { label: t("verification.statusNeedsMore"), tone: "warning" },
    VERIFIED: { label: t("landing.trustLabels.origin"), tone: "success" },
    REJECTED: { label: t("verification.statusRejected"), tone: "danger" },
  },
  /** A season plan; growing and harvesting are both "active" on the server. */
  plan: {
    GROWING: { label: t("supplier.plans.growing"), tone: "info" },
    HARVESTING: { label: t("supplier.plans.harvesting"), tone: "success" },
    CLOSED: { label: t("common.closed"), tone: "neutral" },
    CANCELLED: { label: t("common.cancelled"), tone: "neutral" },
  },
  /** A lot: the market shows the first two; the rest only its owner sees. */
  lot: {
    PUBLISHED: { label: t("buyer.supplyMarket.onOffer"), tone: "success" },
    PARTIALLY_RESERVED: { label: t("buyer.supplyMarket.onOffer"), tone: "success" },
    DRAFT: { label: t("common.draft"), tone: "neutral" },
    FULLY_RESERVED: { label: t("common.fullyReserved"), tone: "warning" },
    IN_TRANSACTION: { label: t("common.inTransaction"), tone: "info" },
    COMPLETED: { label: t("common.completed"), tone: "neutral" },
    CANCELLED: { label: t("common.cancelled"), tone: "neutral" },
    EXPIRED: { label: t("common.expired"), tone: "neutral" },
  },
  /** A buyer's demand. */
  demand: {
    DRAFT: { label: t("common.draft"), tone: "neutral" },
    PUBLISHED: { label: t("buyer.demands.statusPublished"), tone: "success" },
    CLOSED: { label: t("buyer.demands.statusClosed"), tone: "warning" },
    UNDER_EVALUATION: { label: t("buyer.demands.statusChoosing"), tone: "warning" },
    AWARDED: { label: t("buyer.demands.statusAwarded"), tone: "info" },
    NO_PROPOSAL: { label: t("buyer.demands.statusNoProposal"), tone: "neutral" },
    CANCELLED: { label: t("common.cancelled"), tone: "neutral" },
  },
  /** One supplier's proposal, worded for the buyer. */
  proposal: {
    SUBMITTED: { label: t("buyer.demandDetail.proposalReceived"), tone: "info" },
    UNDER_REVIEW: { label: t("buyer.demandDetail.proposalUnderReview"), tone: "info" },
    SELECTED: { label: t("buyer.demandDetail.proposalSelected"), tone: "success" },
    NOT_SELECTED: { label: t("buyer.demandDetail.proposalNotSelected"), tone: "neutral" },
    INVALID: { label: t("buyer.demandDetail.proposalInvalid"), tone: "danger" },
    WITHDRAWN: { label: t("common.withdrawn"), tone: "neutral" },
  },
  /** The supplier's own proposal, with what the negotiation and the award add to it. */
  supplierProposal: {
    SUBMITTED: { label: t("supplier.demands.state.sent"), tone: "info" },
    UNDER_REVIEW: { label: t("supplier.demands.state.underReview"), tone: "info" },
    ANSWER: { label: t("supplier.demands.state.answer"), tone: "warning" },
    WAIT_BUYER: { label: t("supplier.demands.state.waitBuyer"), tone: "info", icon: Clock },
    AWARD_PENDING: { label: t("supplier.demands.awardWaiting"), tone: "warning" },
    AWARD_CONFIRMED: { label: t("supplier.demands.state.ordered"), tone: "success" },
    AWARD_DECLINED: { label: t("supplier.demands.state.declined"), tone: "neutral" },
    AWARD_LAPSED: { label: t("supplier.demands.state.lapsed"), tone: "neutral", icon: CalendarX },
    SELECTED: { label: t("supplier.demands.awardWaiting"), tone: "warning" },
    NOT_SELECTED: { label: t("supplier.demands.state.notSelected"), tone: "neutral" },
    INVALID: { label: t("supplier.demands.state.invalid"), tone: "danger" },
    WITHDRAWN: { label: t("common.withdrawn"), tone: "neutral" },
  },
  /** The supplier's own auction: what waits for it is the allocation. */
  supplierAuction: {
    DRAFT: { label: t("common.draft"), tone: "neutral" },
    SCHEDULED: { label: t("buyer.auctions.statusScheduled"), tone: "info", icon: Clock },
    ACTIVE: { label: t("buyer.auctions.statusActive"), tone: "success", icon: Clock },
    ENDED: { label: t("supplier.auctions.groupToAllocate"), tone: "warning" },
    PENDING_CONFIRMATION: { label: t("supplier.auctions.stateConfirming"), tone: "info", icon: Clock },
    COMPLETED: { label: t("common.completed"), tone: "success" },
    NO_WINNER: { label: t("common.noWinner"), tone: "neutral" },
    CANCELLED: { label: t("common.cancelled"), tone: "neutral", icon: Ban },
  },
  /** A buyer's bid, as the supplier reads it. */
  supplierBid: {
    SUBMITTED: { label: t("supplier.auctions.bidWaiting"), tone: "info" },
    ACCEPTED: { label: t("supplier.auctions.bidChosen"), tone: "warning" },
    CONFIRMED: { label: t("supplier.auctions.bidConfirmed"), tone: "success" },
    REJECTED: { label: t("supplier.auctions.bidNotChosen"), tone: "neutral" },
    WITHDRAWN: { label: t("common.withdrawn"), tone: "neutral" },
    DECLINED: { label: t("supplier.auctions.bidDeclined"), tone: "danger" },
    EXPIRED: { label: t("supplier.auctions.bidExpired"), tone: "neutral", icon: CalendarX },
  },
  /** What a winner answered. */
  supplierAllocation: {
    PENDING_CONFIRMATION: { label: t("supplier.auctions.stateConfirming"), tone: "warning", icon: Clock },
    CONFIRMED: { label: t("supplier.auctions.bidConfirmed"), tone: "success" },
    DECLINED: { label: t("supplier.auctions.bidDeclined"), tone: "danger" },
    EXPIRED: { label: t("supplier.auctions.bidExpired"), tone: "neutral", icon: CalendarX },
  },
  /** What a supplier answered to an award. */
  award: {
    PENDING_SUPPLIER_CONFIRMATION: { label: t("buyer.demandDetail.awardPending"), tone: "warning" },
    CONFIRMED: { label: t("buyer.demandDetail.awardConfirmed"), tone: "success" },
    DECLINED: { label: t("buyer.demandDetail.awardDeclined"), tone: "danger" },
  },
  /** A negotiation round. */
  round: {
    PENDING: { label: t("buyer.demandDetail.roundPending"), tone: "warning" },
    ACCEPTED: { label: t("buyer.demandDetail.roundAccepted"), tone: "success" },
    REJECTED: { label: t("buyer.demandDetail.roundRejected"), tone: "danger" },
    COUNTERED: { label: t("buyer.demandDetail.roundCountered"), tone: "neutral" },
    WITHDRAWN: { label: t("common.withdrawn"), tone: "neutral" },
  },
  /** A supplier-led auction, worded for a buyer. */
  auction: {
    SCHEDULED: { label: t("buyer.auctions.statusScheduled"), tone: "info", icon: Clock },
    ACTIVE: { label: t("buyer.auctions.statusActive"), tone: "success", icon: Clock },
    ENDED: { label: t("buyer.auctions.statusChoosing"), tone: "warning" },
    PENDING_CONFIRMATION: { label: t("buyer.auctions.statusConfirming"), tone: "warning" },
    COMPLETED: { label: t("buyer.auctions.statusCompleted"), tone: "neutral" },
    NO_WINNER: { label: t("buyer.auctions.statusNoWinner"), tone: "neutral" },
    CANCELLED: { label: t("common.cancelled"), tone: "neutral" },
  },
  /** The buyer's own bid. */
  bid: {
    SUBMITTED: { label: t("buyer.auctions.bidSubmitted"), tone: "info" },
    ACCEPTED: { label: t("buyer.auctions.bidAccepted"), tone: "warning" },
    CONFIRMED: { label: t("buyer.auctions.bidConfirmed"), tone: "success" },
    REJECTED: { label: t("buyer.auctions.bidRejected"), tone: "neutral" },
    WITHDRAWN: { label: t("common.withdrawn"), tone: "neutral" },
    DECLINED: { label: t("buyer.auctions.bidDeclined"), tone: "neutral" },
    EXPIRED: { label: t("buyer.auctions.bidExpired"), tone: "danger" },
  },
  /** Where a confirmed order stands. */
  order: {
    WAITING_CONTRACT: { label: t("buyer.transactions.stageContract"), tone: "warning", icon: FileSignature },
    SHIPPING: { label: t("buyer.transactions.stageShipping"), tone: "info", icon: Truck },
    WAITING_ACCEPTANCE: { label: t("buyer.transactions.stageAcceptance"), tone: "warning", icon: Scale },
    SETTLING: { label: t("buyer.transactions.stageSettlement"), tone: "info", icon: Wallet },
    DONE: { label: t("common.completed"), tone: "success" },
    DISPUTED: { label: t("buyer.transactions.stageDisputed"), tone: "danger" },
    EXPIRED: { label: t("buyer.transactions.stageExpired"), tone: "neutral", icon: CalendarX },
    CANCELLED: { label: t("common.cancelled"), tone: "neutral", icon: Ban },
  },
  /** The term sheet, then the contract, of an order, worded for the buyer. */
  contract: {
    PENDING_SUPPLIER_INPUT: { label: t("contract.state.supplierWriting"), tone: "info", icon: Clock },
    REVISION_REQUESTED: { label: t("contract.state.supplierRevising"), tone: "info", icon: RotateCcw },
    PENDING_BUYER_REVIEW: { label: t("contract.state.yourReview"), tone: "warning", icon: FileSearch },
    CONFIRMED: { label: t("contract.state.termsAgreed"), tone: "success" },
    PENDING_REVIEW: { label: t("contract.state.waitingBoth"), tone: "warning", icon: FileSignature },
    PARTIALLY_SIGNED: { label: t("contract.state.oneSigned"), tone: "info", icon: PenLine },
    ACTIVE: { label: t("contract.state.active"), tone: "success" },
    EXPIRED: { label: t("contract.state.expired"), tone: "neutral", icon: CalendarX },
    TERMINATED: { label: t("contract.state.terminated"), tone: "danger" },
    CANCELLED: { label: t("common.cancelled"), tone: "neutral", icon: Ban },
  },
  /** The same states, worded for the supplier. */
  supplierContract: {
    PENDING_SUPPLIER_INPUT: { label: t("contract.state.writeTerms"), tone: "warning", icon: FilePen },
    REVISION_REQUESTED: { label: t("contract.state.buyerAsksChange"), tone: "warning", icon: RotateCcw },
    PENDING_BUYER_REVIEW: { label: t("contract.waitingForBuyerReview"), tone: "info", icon: Clock },
    CONFIRMED: { label: t("contract.state.termsAgreed"), tone: "success" },
    PENDING_REVIEW: { label: t("contract.state.waitingBoth"), tone: "warning", icon: FileSignature },
    PARTIALLY_SIGNED: { label: t("contract.state.oneSigned"), tone: "info", icon: PenLine },
    ACTIVE: { label: t("contract.state.active"), tone: "success" },
    EXPIRED: { label: t("contract.state.expired"), tone: "neutral", icon: CalendarX },
    TERMINATED: { label: t("contract.state.terminated"), tone: "danger" },
    CANCELLED: { label: t("common.cancelled"), tone: "neutral", icon: Ban },
  },
  /** An amendment of a contract. */
  amendment: {
    PENDING_APPROVAL: { label: t("contract.state.amendmentPending"), tone: "warning", icon: Clock },
    APPROVED: { label: t("common.approved"), tone: "success" },
    REJECTED: { label: t("common.rejected"), tone: "danger" },
    CANCELLED: { label: t("common.withdrawn"), tone: "neutral", icon: Ban },
  },
  /** One profile sent for review. */
  profile: { ...VERIFICATION, VERIFIED: { label: t("common.verified"), tone: "success" } },
} satisfies Record<string, Record<string, Status>>));

export type StatusGroup = keyof typeof STATUS;

/** A code without an entry is shown in plain words. */
export const statusOf = (group: StatusGroup, code: string): Status => (STATUS[group] as Record<string, Status>)[code] ?? { label: codeLabel(code), tone: "neutral" };

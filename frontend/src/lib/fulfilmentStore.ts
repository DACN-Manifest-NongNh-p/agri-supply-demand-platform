// Post-B3 transaction lifecycle store (BRDs 4–8), shared by Buyer, Supplier and Coordinator screens.
//
//   B4 Term sheet → contract    refactored to SRD-04 (immutable transaction_snapshot, 8-group
//                               additional_terms, TermSheetVersion + TermSheetReview, Contract Draft,
//                               independent ContractSigning with Confirm/Reject, ContractAmendment,
//                               SLA alerts, cancellation & Coordinator exception support).
//   B5 Transportation plan      one side proposes who carries the goods, when and how; the other confirms.
//   B6 Tracking and incidents   departure, progress, arrival, incidents with evidence & escalation.
//   B7 Delivery and acceptance  buyer records what arrived against contract criteria & tolerance.
//   B8 Settlement and payment   computed from accepted quantity + adjustments; obligations from instalments.
//
// Farmora records each step; it never moves money, books trucks or tracks vehicles (BRD scope).
import { createStore } from "./store";
import { RULES } from "./site";
import { computeDefaultContractDates } from "./contract/document";
import { COST_BEARER_LABEL, DELIVERY_METHOD_LABEL, TERM_SHEET_STATUS_LABEL } from "./contract/labels";
import { validateAmendmentProposal, validateTermSheetReview, validateTermSheetSubmit } from "./contract/validation";
import type {
  AdditionalTerms,
  Contract,
  ContractActor,
  ContractAmendment,
  ContractStatus,
  DeliveryMethod,
  PartySide,
  PaymentInstalment,
  TermSheet,
  TermSheetReview,
  TermSheetReviewResult,
  TermSheetStatus,
  TermSheetVersion,
  TradeMechanism,
  TransactionSnapshot,
} from "./contract/types";

export type Side = PartySide;
export type Actor = ContractActor;
export type Mechanism = TradeMechanism;
export type {
  AdditionalTerms,
  Contract,
  ContractAmendment,
  ContractStatus,
  DeliveryMethod,
  PaymentInstalment,
  TermSheet,
  TermSheetReview,
  TermSheetReviewResult,
  TermSheetStatus,
  TermSheetVersion,
  TransactionSnapshot,
};

export type TxInfo = {
  code: string;
  mechanism: Mechanism;
  buyer: string;
  supplier: string;
  lotCode: string;
  crop: string;
  variety: string;
  quantity: number;
  price: number;
  deliveryTerms: string;
  createdAt: number;
  sourceRef?: string;
  qualityTerms?: string;
};

/** Who moves the goods (transportation_plan.responsible_party): a third-party carrier, the supplier's own vehicle, or the buyer. */
export type CarrierSource = "THIRD_PARTY" | "SUPPLIER" | "BUYER";
export type PlanStatus = "PENDING_CONFIRMATION" | "REVISION_REQUESTED" | "CONFIRMED";
export type TransportPlan = {
  status: PlanStatus;
  proposedBy: Side;
  carrierSource: CarrierSource;
  carrierName: string;
  vehicle: string;
  driverContact: string;
  pickupLocation: string;
  pickupAt: number;
  deliveryLocation: string;
  etaAt: number;
  note?: string;
  requestNote?: string;
  version: number;
};

export type ShipmentStatus = "PLANNED" | "DEPARTED" | "ARRIVED";
export type TrackingEventType = "DEPARTED" | "IN_TRANSIT" | "DELAYED" | "ARRIVED";
export type TrackingEvent = { id: string; at: number; by: Actor; kind: TrackingEventType; note: string };
export type IncidentType = "DELIVERY_DELAY" | "VEHICLE_BREAKDOWN" | "CARGO_DAMAGE" | "TEMPERATURE_ISSUE" | "ROUTE_DISRUPTION" | "OTHER";
export type Incident = {
  id: string;
  at: number;
  by: Side;
  type: IncidentType;
  severity: "LOW" | "MEDIUM" | "HIGH";
  description: string;
  evidence: string[];
  /** IN_PROGRESS: raised to the coordinator. */
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED";
  resolution?: string;
};

export type DiscrepancyType = "QUANTITY_DISCREPANCY" | "PRODUCT_DISCREPANCY" | "QUALITY_DEFECT" | "PACKAGING_DEFECT" | "DELIVERY_CONDITION_ISSUE" | "OTHER";
export type Discrepancy = { type: DiscrepancyType; quantity: number; description: string };
export type AcceptanceResult = "FULLY_ACCEPTED" | "PARTIALLY_ACCEPTED" | "REJECTED";
/**
 * delivery_record.status: INSPECTED waits for the supplier's answer, DISCREPANCY_PROCESSING is disputed,
 * CONFIRMED is agreed, CONFIRMED_WITH_DISPUTE was settled by the coordinator after a dispute.
 */
export type DeliveryStatus = "INSPECTED" | "DISCREPANCY_PROCESSING" | "CONFIRMED" | "CONFIRMED_WITH_DISPUTE";
export type Acceptance = {
  receivedAt: number;
  deliveredQty: number;
  checks: { criterion: string; passed: boolean }[];
  result: AcceptanceResult;
  acceptedQty: number;
  discrepancies: Discrepancy[];
  evidence: string[];
  note?: string;
  status: DeliveryStatus;
  supplierNote?: string;
  resolution?: string;
};

export type Adjustment = { id: string; by: Side; kind: "DEDUCTION" | "ADDITION"; amount: number; reason: string; status: "PROPOSED" | "ACCEPTED" | "REJECTED" };
export type Settlement = {
  acceptedQty: number;
  unitPrice: number;
  gross: number;
  adjustments: Adjustment[];
  status: "PENDING_CONFIRMATION" | "CONFIRMED" | "DISPUTED";
  buyerConfirmedAt?: number;
  supplierConfirmedAt?: number;
};
export type Obligation = {
  id: string;
  label: string;
  amount: number;
  dueAt: number;
  /** payment_obligation.status; a declared payment waits for the supplier while the obligation stays PENDING. */
  status: "PENDING" | "PAID";
  declaration?: { amount: number; paidAt: number; reference: string; evidence: string };
  confirmedAt?: number;
};

export type CaseKind = "CONTRACT" | "INCIDENT" | "ACCEPTANCE" | "SETTLEMENT";
export type SupportCase = {
  id: string;
  txCode: string;
  kind: CaseKind;
  ref?: string;
  title: string;
  detail: string;
  openedBy: Side;
  at: number;
  status: "OPEN" | "RESOLVED";
  resolution?: string;
  resolvedAt?: number;
};

export type Fulfilment = {
  tx: TxInfo;
  self: Side;
  termSheet: TermSheet;
  contract?: Contract;
  plan?: TransportPlan;
  shipment: { status: ShipmentStatus; events: TrackingEvent[]; incidents: Incident[] };
  acceptance?: Acceptance;
  settlement?: Settlement;
  obligations: Obligation[];
  cancelled?: { at: number; by: Actor; reason: string };
  history: { at: number; by: Actor; action: string; note?: string }[];
};

type Task = { at: number; code: string; kind: string; arg?: string };
type State = { records: Record<string, Fulfilment>; cases: SupportCase[]; tasks: Task[]; seq: number };

export type Stage = "TERM_SHEET" | "CONTRACT" | "TRANSPORT_PLAN" | "IN_TRANSIT" | "ACCEPTANCE" | "SETTLEMENT" | "PAYMENT" | "COMPLETED";

export const STAGES: { id: Stage; label: string; brd: string }[] = [
  { id: "TERM_SHEET", label: "Term sheet", brd: "B4" },
  { id: "CONTRACT", label: "Contract", brd: "B4" },
  { id: "TRANSPORT_PLAN", label: "Transport plan", brd: "B5" },
  { id: "IN_TRANSIT", label: "Shipment", brd: "B6" },
  { id: "ACCEPTANCE", label: "Acceptance", brd: "B7" },
  { id: "SETTLEMENT", label: "Settlement", brd: "B8" },
  { id: "PAYMENT", label: "Payment", brd: "B8" },
  { id: "COMPLETED", label: "Completed", brd: "" },
];

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const REPLY_MS = 4000;

const store = createStore<State>("farmora.fulfilment.v3", () => ({ records: {}, cases: [], tasks: [], seq: 100 }));

export const useFulfilmentState = store.use;
export const getFulfilmentState = store.get;

export function useFulfilment(code: string | undefined) {
  const state = store.use();
  return code ? state.records[code] : undefined;
}

// ── helpers ─────────────────────────────────────────────────────────────────

const other = (side: Side): Side => (side === "BUYER" ? "SUPPLIER" : "BUYER");
const fmt = (value: number) => value.toLocaleString("en-GB");

function nextId(prefix: string) {
  let id = "";
  store.set((state) => {
    id = `${prefix}-${state.seq + 1}`;
    return { ...state, seq: state.seq + 1 };
  });
  return id;
}

function patch(code: string, change: (record: Fulfilment) => Partial<Fulfilment>, by?: Actor, action?: string, note?: string) {
  store.set((state) => {
    const record = state.records[code];
    if (!record) return state;
    const next = { ...record, ...change(record) };
    if (by && action) next.history = [...next.history, { at: Date.now(), by, action, note }];
    return { ...state, records: { ...state.records, [code]: next } };
  });
}

function schedule(code: string, kind: string, delay = REPLY_MS, arg?: string) {
  store.set((state) => ({ ...state, tasks: [...state.tasks, { at: Date.now() + delay, code, kind, arg }] }));
}

const simulated = (record: Fulfilment, side: Side) => record.self !== side;

export function netAmount(settlement: Settlement) {
  return settlement.adjustments
    .filter((item) => item.status === "ACCEPTED")
    .reduce((sum, item) => sum + (item.kind === "ADDITION" ? item.amount : -item.amount), settlement.gross);
}

export function stageOf(record: Fulfilment): Stage {
  if (record.termSheet.status !== "CONFIRMED") return "TERM_SHEET";
  if (record.contract?.status !== "ACTIVE") return "CONTRACT";
  if (record.plan?.status !== "CONFIRMED") return "TRANSPORT_PLAN";
  if (record.shipment.status !== "ARRIVED" || !record.acceptance) return record.shipment.status === "ARRIVED" ? "ACCEPTANCE" : "IN_TRANSIT";
  if (record.acceptance.status === "INSPECTED" || record.acceptance.status === "DISCREPANCY_PROCESSING") return "ACCEPTANCE";
  if (record.settlement?.status !== "CONFIRMED") return "SETTLEMENT";
  if (record.obligations.some((item) => item.status !== "PAID")) return "PAYMENT";
  return "COMPLETED";
}

/** The BRD 3 / M10 transaction status this lifecycle implies. */
export function transactionStatus(record: Fulfilment): "PENDING_TERM_SHEET" | "PENDING_CONTRACT" | "ACTIVE" | "COMPLETED" | "CANCELLED" {
  if (record.cancelled || record.termSheet.status === "CANCELLED" || record.contract?.status === "CANCELLED") return "CANCELLED";
  const stage = stageOf(record);
  if (stage === "TERM_SHEET") return "PENDING_TERM_SHEET";
  if (stage === "CONTRACT") return "PENDING_CONTRACT";
  return stage === "COMPLETED" ? "COMPLETED" : "ACTIVE";
}

export const isOverdue = (item: Obligation, now = Date.now()) => item.status === "PENDING" && now > item.dueAt;

export function nextStep(record: Fulfilment): { who: Side | "COORDINATOR" | null; text: string } {
  if (record.cancelled || record.termSheet.status === "CANCELLED" || record.contract?.status === "CANCELLED") {
    return { who: null, text: "Transaction cancelled" };
  }
  const ts = record.termSheet;
  if (ts.status === "PENDING_SUPPLIER_INPUT" || ts.status === "REVISION_REQUESTED") {
    return { who: "SUPPLIER", text: ts.status === "PENDING_SUPPLIER_INPUT" ? "Supplier completes the term sheet" : "Supplier revises the term sheet" };
  }
  if (ts.status === "PENDING_BUYER_REVIEW") return { who: "BUYER", text: "Buyer reviews the term sheet" };

  const c = record.contract;
  if (c) {
    if (c.status === "TERMINATED") return { who: null, text: "Contract terminated" };
    if (c.status === "EXPIRED") return { who: null, text: "Contract expired" };
    if (c.signings.BUYER.status === "REJECTED" || c.signings.SUPPLIER.status === "REJECTED") {
      return { who: "COORDINATOR", text: "Contract confirmation rejected — coordinator review needed" };
    }
    if (c.status !== "ACTIVE") {
      const buyerSigned = c.signings.BUYER.status === "SIGNED";
      const supplierSigned = c.signings.SUPPLIER.status === "SIGNED";
      if (!buyerSigned && !supplierSigned) return { who: null, text: "Both sides confirm the contract" };
      return { who: supplierSigned ? "BUYER" : "SUPPLIER", text: `${supplierSigned ? "Buyer" : "Supplier"} confirms the contract` };
    }
    const pendingAmendment = c.amendments.find((item) => item.status === "PENDING_APPROVAL");
    if (pendingAmendment) return { who: other(pendingAmendment.proposedBy), text: "Answer the contract amendment" };
  }

  const plan = record.plan;
  if (!plan) return { who: null, text: "Agree the transportation plan" };
  if (plan.status !== "CONFIRMED") {
    return {
      who: plan.status === "PENDING_CONFIRMATION" ? other(plan.proposedBy) : plan.proposedBy,
      text: plan.status === "PENDING_CONFIRMATION" ? "Confirm the transportation plan" : "Revise the transportation plan",
    };
  }
  if (record.shipment.status === "PLANNED") return { who: "SUPPLIER", text: "Record the departure" };
  if (record.shipment.status === "DEPARTED") return { who: null, text: "On the way" };

  const a = record.acceptance;
  if (!a) return { who: "BUYER", text: "Buyer records delivery and acceptance" };
  if (a.status === "INSPECTED") return { who: "SUPPLIER", text: "Supplier answers the acceptance result" };
  if (a.status === "DISCREPANCY_PROCESSING") return { who: "COORDINATOR", text: "Coordinator resolves the acceptance dispute" };

  const s = record.settlement;
  if (s && s.status === "DISPUTED") return { who: "COORDINATOR", text: "Coordinator resolves the settlement dispute" };
  if (s && s.status !== "CONFIRMED") {
    if (s.adjustments.some((item) => item.status === "PROPOSED")) return { who: null, text: "Answer the proposed adjustment" };
    if (!s.buyerConfirmedAt && !s.supplierConfirmedAt) return { who: null, text: "Both sides confirm the settlement" };
    return { who: s.buyerConfirmedAt ? "SUPPLIER" : "BUYER", text: `${s.buyerConfirmedAt ? "Supplier" : "Buyer"} confirms the settlement` };
  }

  const due = record.obligations.find((item) => item.status !== "PAID");
  if (due) {
    return due.status === "PENDING"
      ? { who: "BUYER", text: `Buyer pays “${due.label}” and declares it` }
      : { who: "SUPPLIER", text: `Supplier confirms receipt of “${due.label}”` };
  }
  return { who: null, text: "Completed" };
}

// ── B4 Term Sheet & Contract (SRD-04) ──────────────────────────────────────

const DEFAULT_CRITERIA = [
  "Delivered quantity matches the delivery note",
  "Grade and size match the Supply Lot declaration",
  "No mould, rot, or crushed produce beyond the agreed tolerance",
  "Packaging is intact and labelled with the lot code",
];

function buildSnapshot(tx: TxInfo): TransactionSnapshot {
  return {
    transactionCode: tx.code,
    sourceMechanism: tx.mechanism,
    sourceRef: tx.sourceRef ?? tx.code,
    confirmedAt: tx.createdAt,
    buyerName: tx.buyer,
    supplierName: tx.supplier,
    lotCode: tx.lotCode,
    crop: tx.crop,
    variety: tx.variety,
    quantity: tx.quantity,
    quantityUnit: "kg",
    agreedPrice: tx.price,
    priceUnit: "VND/kg",
    currency: "VND",
    totalAmount: Math.round(tx.quantity * tx.price),
    qualitySummary: tx.qualityTerms ?? `${tx.crop}, ${tx.variety}, as declared on supply lot ${tx.lotCode}`,
    basicDeliveryTerms: tx.deliveryTerms,
  };
}

function draftAdditionalTerms(tx: TxInfo): AdditionalTerms {
  const days = (offset: number) => new Date(tx.createdAt + offset * DAY).toISOString().slice(0, 10);
  return {
    packaging: {
      specification: "",
      material: "",
      unitWeight: "20 kg / crate",
      labelling: `Lot code ${tx.lotCode}, harvest date, net weight`,
    },
    storage: {
      temperature: "",
      humidityAndVentilation: "85–90% RH, ventilated",
      preHandoverRequirement: "",
    },
    transportation: {
      deliveryLocation: tx.deliveryTerms,
      deliveryFrom: days(2),
      deliveryTo: days(4),
      deliveryMethod: "THIRD_PARTY_LOGISTICS",
      transportCostBy: "SUPPLIER",
      vehicleAndLoading: "Insulated/refrigerated truck; supplier loads at packhouse, buyer unloads at receiving dock",
    },
    inspection: {
      method: "Visual inspection and random sampling (5% of crates)",
      timingAndLocation: "Upon arrival at buyer's receiving dock",
      evaluationNotes: "",
    },
    acceptance: {
      criteria: DEFAULT_CRITERIA,
      tolerancePercent: RULES.quantityTolerancePercent,
      acceptanceWindow: `Within ${RULES.acceptanceWindowHours} hours of arrival`,
    },
    rejection: {
      conditions: "",
      handlingProcedure: "",
    },
    settlement: {
      paymentMethod: "Bank transfer",
      instalments: [{ label: "Payment on acceptance", percent: 100, dueDays: 7 }],
      requiredDocuments: "Signed delivery note, acceptance record, and bank transfer slip",
    },
    otherTerms: {
      penalties: "",
      disputeResolution: "Negotiation first with Farmora Coordinator support; then the competent court.",
      notes: "",
    },
  };
}

function completedSampleTerms(tx: TxInfo): AdditionalTerms {
  const base = draftAdditionalTerms(tx);
  return {
    ...base,
    packaging: {
      ...base.packaging,
      specification: "20 kg lined crates, stacked max 5 high with corner protectors",
      material: "Food-grade ventilated plastic crates",
    },
    storage: {
      ...base.storage,
      temperature: "8–12 °C",
      preHandoverRequirement: "Pre-cooled at packhouse within 4 hours of harvest",
    },
    rejection: {
      conditions: "Rejected if damaged/rotten ratio exceeds 10% or wrong variety/grade is delivered",
      handlingProcedure: "Buyer records discrepancy with photo evidence on Farmora; supplier collects rejected crates within 24 hours",
    },
    otherTerms: {
      ...base.otherTerms,
      penalties: "0.1% of contract value per day of late delivery without prior notice",
    },
  };
}

function createContractFromVersion(ts: TermSheet, version: TermSheetVersion, createdAt: number): Contract {
  const { effectiveDate, expiryDate } = computeDefaultContractDates(version.additionalTerms, createdAt);
  const suffix = ts.transactionCode.replace(/^TX-/, "");
  return {
    contractCode: `CT-${suffix}`,
    transactionCode: ts.transactionCode,
    termSheetCode: ts.termSheetCode,
    termSheetVersionId: version.versionId,
    termSheetVersionNumber: version.versionNumber,
    contractType: "SPOT_SUPPLY_CONTRACT",
    effectiveDate,
    expiryDate,
    status: "PENDING_REVIEW",
    displayVersion: 1,
    createdAt,
    signings: {
      BUYER: { signingId: `SG-${suffix}-B`, partyRole: "BUYER", signingMethod: "PLATFORM_CONFIRMATION", status: "PENDING" },
      SUPPLIER: { signingId: `SG-${suffix}-S`, partyRole: "SUPPLIER", signingMethod: "PLATFORM_CONFIRMATION", status: "PENDING" },
    },
    amendments: [],
  };
}

export type Preset = "CONTRACT" | "IN_TRANSIT" | "COMPLETED";

export function presetFor(status: string): Preset | undefined {
  return status === "COMPLETED" ? "COMPLETED" : status === "ACTIVE" ? "IN_TRANSIT" : status === "PENDING_CONTRACT" ? "CONTRACT" : undefined;
}

/** B4.1 – Idempotent Term Sheet Draft Generation (SRD04-F01). */
export function ensureFulfilment(tx: TxInfo, self: Side, preset?: Preset) {
  if (store.get().records[tx.code]) return;
  const snapshot = buildSnapshot(tx);
  const suffix = tx.code.replace(/^TX-/, "");
  const termSheet: TermSheet = {
    termSheetCode: `TS-${suffix}`,
    transactionCode: tx.code,
    versionNumber: 0,
    transactionSnapshot: snapshot,
    additionalTerms: draftAdditionalTerms(tx),
    status: "PENDING_SUPPLIER_INPUT",
    generatedAt: tx.createdAt,
    revisionCount: 0,
    versions: [],
    reviews: [],
  };
  const record: Fulfilment = {
    tx,
    self,
    termSheet,
    shipment: { status: "PLANNED", events: [], incidents: [] },
    obligations: [],
    history: [
      {
        at: tx.createdAt,
        by: "SYSTEM",
        action: `Term sheet ${termSheet.termSheetCode} drafted`,
        note: `${fmt(tx.quantity)} kg at ${fmt(tx.price)} ₫/kg locked in transaction snapshot`,
      },
    ],
  };
  store.set((state) => ({ ...state, records: { ...state.records, [tx.code]: preset ? advanced(record, preset) : record } }));
  if (!preset && simulated(record, "SUPPLIER")) schedule(tx.code, "SUPPLIER_SUBMITS_TERMS");
  if (preset === "IN_TRANSIT" && self === "SUPPLIER") schedule(tx.code, "ARRIVE", 30000);
  if (preset === "CONTRACT" && self === "SUPPLIER") schedule(tx.code, "SIGN", REPLY_MS * 2, "BUYER");
}

function advanced(record: Fulfilment, preset: Preset): Fulfilment {
  const t = record.tx.createdAt;
  const terms = completedSampleTerms(record.tx);
  const total = Math.round(record.tx.quantity * record.tx.price);
  const v1Id = `TSV-${record.tx.code.replace(/^TX-/, "")}-1`;
  const v1: TermSheetVersion = {
    versionId: v1Id,
    versionNumber: 1,
    transactionSnapshot: record.termSheet.transactionSnapshot,
    additionalTerms: terms,
    changeReason: "Initial term sheet submission",
    status: "CONFIRMED",
    submittedBy: "SUPPLIER",
    createdAt: t + 2 * HOUR,
  };
  const review1: TermSheetReview = {
    reviewId: `TSR-${record.tx.code.replace(/^TX-/, "")}-1`,
    versionId: v1Id,
    versionNumber: 1,
    reviewedBy: "BUYER",
    result: "CONFIRMED",
    comment: "Agreed with all commercial and operational terms.",
    reviewedAt: t + 4 * HOUR,
  };
  const confirmedTs: TermSheet = {
    ...record.termSheet,
    versionNumber: 1,
    additionalTerms: terms,
    status: "CONFIRMED",
    submittedAt: t + 2 * HOUR,
    confirmedAt: t + 4 * HOUR,
    versions: [v1],
    reviews: [review1],
  };
  const draftContract = createContractFromVersion(confirmedTs, v1, t + 4 * HOUR);

  if (preset === "CONTRACT") {
    const partialContract: Contract = {
      ...draftContract,
      status: "PARTIALLY_SIGNED",
      signings: {
        ...draftContract.signings,
        SUPPLIER: {
          ...draftContract.signings.SUPPLIER,
          status: "SIGNED",
          signedBy: record.tx.supplier,
          signedAt: t + 5 * HOUR,
          confirmedAt: t + 5 * HOUR,
        },
      },
    };
    return {
      ...record,
      termSheet: confirmedTs,
      contract: partialContract,
      history: [
        ...record.history,
        { at: t + 2 * HOUR, by: "SUPPLIER", action: "Submitted term sheet v1" },
        { at: t + 4 * HOUR, by: "BUYER", action: `Confirmed term sheet v1; contract ${partialContract.contractCode} drafted` },
        { at: t + 5 * HOUR, by: "SUPPLIER", action: "Confirmed the contract" },
      ],
    };
  }

  const activeContract: Contract = {
    ...draftContract,
    status: "ACTIVE",
    activatedAt: t + 6 * HOUR,
    signings: {
      SUPPLIER: {
        ...draftContract.signings.SUPPLIER,
        status: "SIGNED",
        signedBy: record.tx.supplier,
        signedAt: t + 5 * HOUR,
        confirmedAt: t + 5 * HOUR,
      },
      BUYER: {
        ...draftContract.signings.BUYER,
        status: "SIGNED",
        signedBy: record.tx.buyer,
        signedAt: t + 6 * HOUR,
        confirmedAt: t + 6 * HOUR,
      },
    },
  };

  const out: Fulfilment = {
    ...record,
    termSheet: confirmedTs,
    contract: activeContract,
    plan: {
      status: "CONFIRMED",
      proposedBy: "SUPPLIER",
      carrierSource: "THIRD_PARTY",
      carrierName: "Delta Cold Chain",
      vehicle: "Refrigerated truck 51C-482.19",
      driverContact: "Tran Van Hung · 0908 551 220",
      pickupLocation: "Supplier packhouse",
      pickupAt: t + 20 * HOUR,
      deliveryLocation: terms.transportation.deliveryLocation,
      etaAt: t + 30 * HOUR,
      version: 1,
    },
    shipment: {
      status: "DEPARTED",
      events: [
        { id: "EV-1", at: t + 20 * HOUR, by: "SUPPLIER", kind: "DEPARTED", note: "Loaded and left the packhouse" },
        { id: "EV-2", at: t + 24 * HOUR, by: "SUPPLIER", kind: "IN_TRANSIT", note: "Passed Dau Giay toll station" },
      ],
      incidents: [],
    },
    history: [
      ...record.history,
      { at: t + 4 * HOUR, by: "BUYER", action: `Confirmed term sheet v1; contract ${activeContract.contractCode} drafted` },
      { at: t + 6 * HOUR, by: "SYSTEM", action: `Contract ${activeContract.contractCode} active (both sides confirmed)` },
      { at: t + 12 * HOUR, by: "BUYER", action: "Transportation plan confirmed" },
      { at: t + 20 * HOUR, by: "SUPPLIER", action: "Departed" },
    ],
  };

  if (preset === "IN_TRANSIT") return out;

  return {
    ...out,
    shipment: {
      ...out.shipment,
      status: "ARRIVED",
      events: [...out.shipment.events, { id: "EV-3", at: t + 30 * HOUR, by: "BUYER", kind: "ARRIVED", note: "Arrived at the receiving dock" }],
    },
    acceptance: {
      receivedAt: t + 31 * HOUR,
      deliveredQty: record.tx.quantity,
      checks: terms.acceptance.criteria.map((criterion) => ({ criterion, passed: true })),
      result: "FULLY_ACCEPTED",
      acceptedQty: record.tx.quantity,
      discrepancies: [],
      evidence: ["delivery-note.pdf"],
      status: "CONFIRMED",
    },
    settlement: {
      acceptedQty: record.tx.quantity,
      unitPrice: record.tx.price,
      gross: total,
      adjustments: [],
      status: "CONFIRMED",
      buyerConfirmedAt: t + 2 * DAY,
      supplierConfirmedAt: t + 2 * DAY,
    },
    obligations: [
      {
        id: "PO-1",
        label: "Payment on acceptance",
        amount: total,
        dueAt: t + 9 * DAY,
        status: "PAID",
        declaration: { amount: total, paidAt: t + 4 * DAY, reference: "UNC 004512", evidence: "unc-004512.pdf" },
        confirmedAt: t + 4 * DAY + 3 * HOUR,
      },
    ],
  };
}

/** B4.2 – Save Term Sheet draft without creating a new TermSheetVersion (SRD04-FR-08). */
export function saveTermSheetDraft(code: string, terms: AdditionalTerms): string | null {
  const record = store.get().records[code];
  if (!record || !["PENDING_SUPPLIER_INPUT", "REVISION_REQUESTED"].includes(record.termSheet.status)) {
    return "The term sheet cannot be edited in its current state.";
  }
  patch(code, (r) => ({ termSheet: { ...r.termSheet, additionalTerms: terms } }), "SUPPLIER", "Saved term sheet draft");
  return null;
}

/** B4.2 – Validate & submit Term Sheet to Buyer, creating an immutable TermSheetVersion (SRD04-FR-09 → FR-11). */
export function submitTermSheet(code: string, terms: AdditionalTerms, changeReason?: string): Record<string, string> | null {
  const record = store.get().records[code];
  if (!record) return { form: "Transaction not found." };
  const errors = validateTermSheetSubmit(record.termSheet, terms, changeReason);
  if (Object.keys(errors).length > 0) return errors;

  const now = Date.now();
  const nextVersionNumber = record.termSheet.versionNumber + 1;
  const reason =
    record.termSheet.status === "PENDING_SUPPLIER_INPUT"
      ? changeReason?.trim() || "Initial term sheet submission"
      : changeReason!.trim();

  const newVersion: TermSheetVersion = {
    versionId: nextId("TSV"),
    versionNumber: nextVersionNumber,
    transactionSnapshot: record.termSheet.transactionSnapshot,
    additionalTerms: {
      ...terms,
      acceptance: {
        ...terms.acceptance,
        criteria: terms.acceptance.criteria.map((c) => c.trim()).filter(Boolean),
      },
    },
    changeReason: reason,
    status: "SUBMITTED",
    submittedBy: "SUPPLIER",
    createdAt: now,
  };

  patch(
    code,
    (r) => ({
      termSheet: {
        ...r.termSheet,
        versionNumber: nextVersionNumber,
        additionalTerms: newVersion.additionalTerms,
        status: "PENDING_BUYER_REVIEW",
        submittedAt: now,
        versions: [...r.termSheet.versions, newVersion],
      },
    }),
    "SUPPLIER",
    `Submitted term sheet v${nextVersionNumber} for buyer review`,
    reason
  );

  if (simulated(record, "BUYER")) schedule(code, "BUYER_CONFIRMS_TERMS");
  return null;
}

/** B4.3 – Buyer reviews the latest TermSheetVersion: CONFIRMED or REVISION_REQUESTED (SRD04-F03). */
export function reviewTermSheet(code: string, versionId: string, result: TermSheetReviewResult, comment?: string): string | null {
  const record = store.get().records[code];
  if (!record) return "Transaction not found.";
  const error = validateTermSheetReview(record.termSheet, versionId, result, comment);
  if (error) return error;

  const now = Date.now();
  const latest = record.termSheet.versions[record.termSheet.versions.length - 1];
  const review: TermSheetReview = {
    reviewId: nextId("TSR"),
    versionId: latest.versionId,
    versionNumber: latest.versionNumber,
    reviewedBy: "BUYER",
    result,
    comment: comment?.trim() ?? "",
    reviewedAt: now,
  };

  if (result === "REVISION_REQUESTED") {
    patch(
      code,
      (r) => ({
        termSheet: {
          ...r.termSheet,
          status: "REVISION_REQUESTED",
          revisionCount: r.termSheet.revisionCount + 1,
          latestReviewComment: review.comment,
          versions: r.termSheet.versions.map((v) => (v.versionId === latest.versionId ? { ...v, status: "SUPERSEDED" } : v)),
          reviews: [...r.termSheet.reviews, review],
        },
      }),
      "BUYER",
      `Requested revision on term sheet v${latest.versionNumber}`,
      review.comment
    );
    if (simulated(record, "SUPPLIER")) schedule(code, "SUPPLIER_REVISES_TERMS");
    return null;
  }

  // CONFIRMED → lock version & auto-generate Contract Draft (SRD04-F04)
  const confirmedVersion: TermSheetVersion = { ...latest, status: "CONFIRMED" };
  const confirmedTs: TermSheet = {
    ...record.termSheet,
    status: "CONFIRMED",
    confirmedAt: now,
    latestReviewComment: review.comment || undefined,
    versions: record.termSheet.versions.map((v) => (v.versionId === latest.versionId ? confirmedVersion : v)),
    reviews: [...record.termSheet.reviews, review],
  };
  const contract = record.contract && record.contract.status !== "CANCELLED" ? record.contract : createContractFromVersion(confirmedTs, confirmedVersion, now);

  patch(
    code,
    () => ({ termSheet: confirmedTs, contract }),
    "BUYER",
    `Confirmed term sheet v${latest.versionNumber}; contract ${contract.contractCode} drafted`,
    review.comment || undefined
  );

  if (simulated(record, "SUPPLIER")) schedule(code, "SIGN", REPLY_MS, "SUPPLIER");
  if (simulated(record, "BUYER")) schedule(code, "SIGN", REPLY_MS * 2, "BUYER");
  return null;
}

/** B4.4 – Confirm Contract on platform (SRD04-F05, FR-22 → FR-24). */
export function confirmContract(code: string, side: Side): string | null {
  const record = store.get().records[code];
  const contract = record?.contract;
  if (!contract || !["PENDING_REVIEW", "PARTIALLY_SIGNED"].includes(contract.status)) {
    return "The contract is not waiting for confirmation.";
  }
  if (contract.signings.BUYER.status === "REJECTED" || contract.signings.SUPPLIER.status === "REJECTED") {
    return "Cannot activate a contract that has been rejected by a party. Resolve with Coordinator first.";
  }
  if (contract.signings[side].status === "SIGNED") {
    return "You have already confirmed this contract.";
  }

  const now = Date.now();
  const nextSignings = {
    ...contract.signings,
    [side]: {
      ...contract.signings[side],
      status: "SIGNED" as const,
      signedBy: side === "BUYER" ? record.tx.buyer : record.tx.supplier,
      signedAt: now,
      confirmedAt: now,
    },
  };
  const bothSigned = nextSignings.BUYER.status === "SIGNED" && nextSignings.SUPPLIER.status === "SIGNED";
  const nextStatus: ContractStatus = bothSigned ? "ACTIVE" : "PARTIALLY_SIGNED";

  patch(
    code,
    () => ({
      contract: {
        ...contract,
        status: nextStatus,
        effectiveDate: bothSigned ? new Date(now).toISOString().slice(0, 10) : contract.effectiveDate,
        activatedAt: bothSigned ? now : contract.activatedAt,
        signings: nextSignings,
      },
    }),
    side,
    bothSigned ? `Confirmed contract ${contract.contractCode}; contract is now ACTIVE` : `Confirmed contract ${contract.contractCode} (waiting for ${other(side).toLowerCase()})`
  );

  if (bothSigned && simulated(record, "SUPPLIER")) schedule(code, "SUPPLIER_PROPOSES_PLAN");
  return null;
}

/** B4.4 – Reject Contract with mandatory reason (SRD04-FR-25, B4-VAL16). */
export function rejectContract(code: string, side: Side, reason: string): string | null {
  const record = store.get().records[code];
  const contract = record?.contract;
  if (!contract || !["PENDING_REVIEW", "PARTIALLY_SIGNED"].includes(contract.status)) {
    return "The contract is not waiting for confirmation.";
  }
  if (!reason.trim()) return "Provide a reason for rejecting the contract.";

  const now = Date.now();
  patch(
    code,
    () => ({
      contract: {
        ...contract,
        signings: {
          ...contract.signings,
          [side]: {
            ...contract.signings[side],
            status: "REJECTED",
            signedBy: side === "BUYER" ? record.tx.buyer : record.tx.supplier,
            signedAt: now,
            rejectionReason: reason.trim(),
          },
        },
      },
    }),
    side,
    `Rejected contract ${contract.contractCode}`,
    reason.trim()
  );
  openCase(code, "CONTRACT", contract.contractCode, `Contract ${contract.contractCode} rejected`, reason.trim(), side);
  return null;
}

/** B4.4 – Propose ContractAmendment on ACTIVE contract (SRD04-FR-27, B4-VAL19). */
export function proposeAmendment(code: string, by: Side, description: string, documentName?: string): string | null {
  const record = store.get().records[code];
  const contract = record?.contract;
  if (!contract) return "Contract not found.";
  const error = validateAmendmentProposal(contract, description);
  if (error) return error;

  const id = nextId("AM");
  const amendment: ContractAmendment = {
    amendmentId: id,
    amendmentCode: `AM-${contract.contractCode.replace(/^CT-/, "")}-${contract.amendments.length + 1}`,
    proposedBy: by,
    description: description.trim(),
    documentName: documentName?.trim() || undefined,
    status: "PENDING_APPROVAL",
    createdAt: Date.now(),
  };

  patch(
    code,
    (r) => ({ contract: { ...r.contract!, amendments: [...r.contract!.amendments, amendment] } }),
    by,
    `Proposed amendment ${amendment.amendmentCode}`,
    amendment.description
  );

  if (simulated(record, other(by))) schedule(code, "ACCEPT_AMENDMENT", REPLY_MS, id);
  return null;
}

/** B4.4 – Counterparty approves or rejects a pending amendment (SRD04-FR-28). */
export function answerAmendment(code: string, id: string, by: Side, approve: boolean, reason?: string): string | null {
  const record = store.get().records[code];
  const amendment = record?.contract?.amendments.find((item) => item.amendmentId === id);
  if (!amendment || amendment.status !== "PENDING_APPROVAL" || amendment.proposedBy === by) {
    return "This amendment is not waiting for your response.";
  }
  if (!approve && !reason?.trim()) return "Provide a reason for rejecting the amendment.";

  const now = Date.now();
  patch(
    code,
    (r) => ({
      contract: {
        ...r.contract!,
        displayVersion: approve ? r.contract!.displayVersion + 1 : r.contract!.displayVersion,
        amendments: r.contract!.amendments.map((item) =>
          item.amendmentId === id
            ? {
                ...item,
                status: approve ? "APPROVED" : "REJECTED",
                respondedBy: by,
                respondedAt: now,
                approvedAt: approve ? now : undefined,
                responseNote: reason?.trim() || undefined,
              }
            : item
        ),
      },
    }),
    by,
    approve ? `Approved amendment ${amendment.amendmentCode}` : `Rejected amendment ${amendment.amendmentCode}`,
    reason?.trim()
  );
  return null;
}

/** B4.4 – Proposer cancels a pending amendment before counterparty responds (SRD04-FR-28). */
export function cancelAmendment(code: string, id: string, by: Side): string | null {
  const record = store.get().records[code];
  const amendment = record?.contract?.amendments.find((item) => item.amendmentId === id);
  if (!amendment || amendment.status !== "PENDING_APPROVAL" || amendment.proposedBy !== by) {
    return "Only the proposing party can cancel a pending amendment.";
  }
  patch(
    code,
    (r) => ({
      contract: {
        ...r.contract!,
        amendments: r.contract!.amendments.map((item) =>
          item.amendmentId === id ? { ...item, status: "CANCELLED", respondedAt: Date.now() } : item
        ),
      },
    }),
    by,
    `Cancelled amendment ${amendment.amendmentCode}`
  );
  return null;
}

/** B4.4 – Terminate an ACTIVE contract with mandatory reason (SRD04-FR-29). */
export function terminateContract(code: string, by: Actor, reason: string): string | null {
  const record = store.get().records[code];
  if (!record?.contract || record.contract.status !== "ACTIVE") {
    return "Only an active contract can be terminated.";
  }
  if (!reason.trim()) return "Provide a reason for termination.";

  const now = Date.now();
  patch(
    code,
    (r) => ({
      contract: {
        ...r.contract!,
        status: "TERMINATED",
        terminatedAt: now,
        terminationReason: reason.trim(),
      },
    }),
    by,
    `Terminated contract ${record.contract.contractCode}`,
    reason.trim()
  );
  return null;
}

/** B4 – Cancel pre-ACTIVE transaction, cascading to TermSheet & Contract (SRD04-FR-31, FR-32). */
export function cancelTransactionInB4(code: string, by: Actor, reason: string): string | null {
  const record = store.get().records[code];
  if (!record) return "Transaction not found.";
  if (record.contract?.status === "ACTIVE") {
    return "Cannot cancel after the contract is active; use contract termination instead.";
  }
  if (!reason.trim()) return "Provide a reason for cancelling the transaction.";

  const now = Date.now();
  patch(
    code,
    (r) => ({
      cancelled: { at: now, by, reason: reason.trim() },
      termSheet: r.termSheet.status === "CONFIRMED" ? r.termSheet : { ...r.termSheet, status: "CANCELLED", cancelledAt: now },
      contract: r.contract && r.contract.status !== "ACTIVE" ? { ...r.contract, status: "CANCELLED", cancelledAt: now } : r.contract,
    }),
    by,
    "Cancelled transaction before contract activation (supply lot quantity released)",
    reason.trim()
  );
  return null;
}

// ── B5 transportation plan ─────────────────────────────────────────────────

export type PlanDraft = Omit<TransportPlan, "status" | "proposedBy" | "requestNote" | "version">;

export function validatePlan(draft: PlanDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.carrierName.trim()) errors.carrierName = draft.carrierSource === "THIRD_PARTY" ? "Choose a carrier from the directory." : "Name who carries the goods.";
  if (!draft.vehicle.trim()) errors.vehicle = "Describe the vehicle (type and plate if known).";
  if (!draft.driverContact.trim()) errors.driverContact = "Give a contact for the day.";
  if (!draft.pickupLocation.trim()) errors.pickupLocation = "Enter the pickup location.";
  if (!draft.deliveryLocation.trim()) errors.deliveryLocation = "Enter the delivery location.";
  if (!(draft.pickupAt > 0) || !(draft.etaAt > draft.pickupAt)) errors.etaAt = "The expected arrival is after the pickup.";
  return errors;
}

export function proposePlan(code: string, by: Side, draft: PlanDraft): Record<string, string> | null {
  const record = store.get().records[code];
  if (record?.contract?.status !== "ACTIVE") return { form: "Plan the transport once the contract is active." };
  if (record.plan?.status === "CONFIRMED") return { form: "The plan is already confirmed." };
  const errors = validatePlan(draft);
  if (Object.keys(errors).length) return errors;
  const version = (record.plan?.version ?? 0) + 1;
  patch(code, () => ({ plan: { ...draft, status: "PENDING_CONFIRMATION", proposedBy: by, version } }), by, `Proposed transportation plan v${version}`, `${draft.carrierName} · ${draft.vehicle}`);
  if (simulated(record, other(by))) schedule(code, "CONFIRM_PLAN", REPLY_MS, other(by));
  return null;
}

export function answerPlan(code: string, by: Side, confirm: boolean, note?: string) {
  const record = store.get().records[code];
  const plan = record?.plan;
  if (!plan || plan.status !== "PENDING_CONFIRMATION" || plan.proposedBy === by) return "The plan is not waiting for you.";
  if (!confirm && !note?.trim()) return "Say what should change.";
  patch(code, (r) => ({ plan: { ...r.plan!, status: confirm ? "CONFIRMED" : "REVISION_REQUESTED", requestNote: confirm ? undefined : note!.trim() } }), by, confirm ? "Confirmed the transportation plan" : "Asked for changes to the plan", note);
  if (confirm && simulated(record, "SUPPLIER")) schedule(code, "SUPPLIER_DEPARTS", 6000);
  if (!confirm && simulated(record, plan.proposedBy)) schedule(code, "REVISE_PLAN", REPLY_MS, plan.proposedBy);
  return null;
}

// ── B6 tracking and incidents ──────────────────────────────────────────────

export function recordEvent(code: string, by: Side, kind: TrackingEvent["kind"], note: string) {
  const record = store.get().records[code];
  if (record?.plan?.status !== "CONFIRMED") return "Tracking starts once the transportation plan is confirmed.";
  const status = record.shipment.status;
  if (kind === "DEPARTED" && status !== "PLANNED") return "The departure is already recorded.";
  if (kind !== "DEPARTED" && status === "PLANNED") return "Record the departure first.";
  if (status === "ARRIVED") return "The shipment has arrived.";
  if (kind !== "DEPARTED" && kind !== "ARRIVED" && !note.trim()) return "Add a short note.";
  const id = nextId("EV");
  const next: ShipmentStatus = kind === "DEPARTED" ? "DEPARTED" : kind === "ARRIVED" ? "ARRIVED" : status;
  const label = { DEPARTED: "Departed", IN_TRANSIT: "Progress update", DELAYED: "Delay reported", ARRIVED: "Arrived" }[kind];
  patch(code, (r) => ({ shipment: { ...r.shipment, status: next, events: [...r.shipment.events, { id, at: Date.now(), by, kind, note: note.trim() || label }] } }), by, label, note.trim() || undefined);
  if (kind === "DEPARTED" && simulated(record, "SUPPLIER")) schedule(code, "ARRIVE", 15000);
  if (kind === "DEPARTED" && simulated(record, "BUYER")) schedule(code, "ARRIVE", 15000);
  if (kind === "ARRIVED" && simulated(record, "BUYER")) schedule(code, "BUYER_ACCEPTS", 5000);
  return null;
}

export function reportIncident(code: string, by: Side, input: Pick<Incident, "type" | "severity" | "description" | "evidence">) {
  const record = store.get().records[code];
  if (!record?.plan || record.plan.status !== "CONFIRMED") return "Incidents are reported once transport is planned.";
  if (!input.description.trim()) return "Describe what happened.";
  const id = nextId("IN");
  patch(code, (r) => ({ shipment: { ...r.shipment, incidents: [...r.shipment.incidents, { ...input, description: input.description.trim(), id, at: Date.now(), by, status: "OPEN" }] } }), by, `Reported an incident (${INCIDENT_LABEL[input.type].toLowerCase()})`, input.description.trim());
  return null;
}

export function resolveIncident(code: string, id: string, by: Side, resolution: string) {
  if (!resolution.trim()) return "Say how it was handled.";
  patch(code, (r) => ({ shipment: { ...r.shipment, incidents: r.shipment.incidents.map((item) => (item.id === id ? { ...item, status: "RESOLVED", resolution: resolution.trim() } : item)) } }), by, "Incident resolved", resolution.trim());
  return null;
}

export function escalateIncident(code: string, id: string, by: Side) {
  const record = store.get().records[code];
  const incident = record?.shipment.incidents.find((item) => item.id === id);
  if (!incident || incident.status !== "OPEN") return "Only an open incident can be escalated.";
  patch(code, (r) => ({ shipment: { ...r.shipment, incidents: r.shipment.incidents.map((item) => (item.id === id ? { ...item, status: "IN_PROGRESS" } : item)) } }), by, "Escalated an incident to the coordinator");
  openCase(code, "INCIDENT", id, `Incident: ${INCIDENT_LABEL[incident.type]}`, incident.description, by);
  return null;
}

// ── B7 delivery and acceptance ─────────────────────────────────────────────

export type AcceptanceDraft = Pick<Acceptance, "deliveredQty" | "checks" | "result" | "acceptedQty" | "discrepancies" | "evidence" | "note">;

export function validateAcceptance(record: Fulfilment, draft: AcceptanceDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  const tolerancePercent = record.termSheet.additionalTerms.acceptance.tolerancePercent;
  if (!(draft.deliveredQty >= 0) || draft.deliveredQty > record.tx.quantity * 1.2) errors.deliveredQty = "Enter the quantity that arrived.";
  if (!(draft.acceptedQty >= 0) || draft.acceptedQty > draft.deliveredQty) errors.acceptedQty = "The accepted quantity is at most what arrived.";
  if (draft.result === "FULLY_ACCEPTED" && draft.acceptedQty !== draft.deliveredQty) errors.result = "Accepting everything means accepted = delivered.";
  if (draft.result === "REJECTED" && draft.acceptedQty !== 0) errors.result = "Rejecting means accepting 0 kg.";
  if (draft.result === "PARTIALLY_ACCEPTED" && !(draft.acceptedQty > 0 && draft.acceptedQty < draft.deliveredQty)) errors.result = "A partial acceptance is between 0 and what arrived.";
  if (draft.checks.some((item) => !item.passed) && draft.result === "FULLY_ACCEPTED") errors.result = "A criterion failed; accept part, reject, or tick it as met.";
  const tolerance = (tolerancePercent / 100) * record.tx.quantity;
  const shortfall = record.tx.quantity - draft.acceptedQty;
  if (shortfall > tolerance && draft.discrepancies.length === 0) errors.discrepancies = `The accepted quantity is ${fmt(shortfall)} kg short, more than the ${tolerancePercent} % tolerance: record the discrepancy.`;
  if (draft.discrepancies.some((item) => !item.description.trim())) errors.discrepancies = "Describe each discrepancy.";
  if (draft.discrepancies.length > 0 && draft.evidence.length === 0) errors.evidence = "Attach evidence for the discrepancies (photos, delivery note).";
  return errors;
}

export function recordAcceptance(code: string, draft: AcceptanceDraft): Record<string, string> | null {
  const record = store.get().records[code];
  if (!record || record.shipment.status !== "ARRIVED") return { form: "Record acceptance once the shipment has arrived." };
  if (record.acceptance) return { form: "Acceptance is already recorded." };
  const errors = validateAcceptance(record, draft);
  if (Object.keys(errors).length) return errors;
  patch(code, () => ({ acceptance: { ...draft, receivedAt: Date.now(), status: "INSPECTED" } }), "BUYER", `Recorded acceptance: ${ACCEPTANCE_LABEL[draft.result].toLowerCase()}`, `${fmt(draft.acceptedQty)} of ${fmt(draft.deliveredQty)} kg accepted`);
  if (simulated(record, "SUPPLIER")) schedule(code, "SUPPLIER_AGREES_ACCEPTANCE");
  return null;
}

export function answerAcceptance(code: string, agree: boolean, note?: string) {
  const record = store.get().records[code];
  if (record?.acceptance?.status !== "INSPECTED") return "The acceptance result is not waiting for you.";
  if (!agree && !note?.trim()) return "Explain why you dispute it.";
  patch(code, (r) => ({ acceptance: { ...r.acceptance!, status: agree ? "CONFIRMED" : "DISCREPANCY_PROCESSING", supplierNote: note?.trim() || undefined } }), "SUPPLIER", agree ? "Agreed with the acceptance result" : "Disputed the acceptance result", note);
  if (agree) startSettlement(code);
  else openCase(code, "ACCEPTANCE", undefined, "Acceptance disputed", note!.trim(), "SUPPLIER");
  return null;
}

// ── B8 settlement and payment ──────────────────────────────────────────────

function startSettlement(code: string) {
  const record = store.get().records[code];
  if (!record?.acceptance || record.settlement) return;
  const acceptedQty = record.acceptance.acceptedQty;
  patch(code, () => ({ settlement: { acceptedQty, unitPrice: record.tx.price, gross: acceptedQty * record.tx.price, adjustments: [], status: "PENDING_CONFIRMATION" } }), "SYSTEM", "Settlement drafted", `${fmt(acceptedQty)} kg × ${fmt(record.tx.price)} ₫/kg`);
}

export function proposeAdjustment(code: string, by: Side, input: Pick<Adjustment, "kind" | "amount" | "reason">) {
  const record = store.get().records[code];
  const settlement = record?.settlement;
  if (!settlement || settlement.status !== "PENDING_CONFIRMATION") return "Adjustments are proposed before the settlement is confirmed.";
  if (!(input.amount > 0)) return "Enter an amount above 0.";
  if (!input.reason.trim()) return "Give the reason.";
  const id = nextId("AD");
  patch(code, (r) => ({ settlement: { ...r.settlement!, buyerConfirmedAt: undefined, supplierConfirmedAt: undefined, adjustments: [...r.settlement!.adjustments, { ...input, reason: input.reason.trim(), id, by, status: "PROPOSED" }] } }), by, `Proposed ${input.kind === "DEDUCTION" ? "a deduction" : "an addition"} of ${fmt(input.amount)} ₫`, input.reason.trim());
  if (simulated(record, other(by))) schedule(code, "ACCEPT_ADJUSTMENT", REPLY_MS, id);
  return null;
}

export function answerAdjustment(code: string, id: string, by: Side, accept: boolean) {
  const record = store.get().records[code];
  const item = record?.settlement?.adjustments.find((entry) => entry.id === id);
  if (!item || item.status !== "PROPOSED" || item.by === by) return "This adjustment is not waiting for you.";
  patch(code, (r) => ({ settlement: { ...r.settlement!, adjustments: r.settlement!.adjustments.map((entry) => (entry.id === id ? { ...entry, status: accept ? "ACCEPTED" : "REJECTED" } : entry)) } }), by, accept ? "Accepted the adjustment" : "Rejected the adjustment");
  return null;
}

export function confirmSettlement(code: string, side: Side) {
  const record = store.get().records[code];
  const settlement = record?.settlement;
  if (!settlement || settlement.status !== "PENDING_CONFIRMATION") return "The settlement is not waiting for confirmation.";
  if (settlement.adjustments.some((item) => item.status === "PROPOSED")) return "Answer the proposed adjustments first.";
  if (side === "BUYER" ? settlement.buyerConfirmedAt : settlement.supplierConfirmedAt) return "You already confirmed it.";
  const next = { ...settlement, [side === "BUYER" ? "buyerConfirmedAt" : "supplierConfirmedAt"]: Date.now() };
  const done = !!next.buyerConfirmedAt && !!next.supplierConfirmedAt;
  const net = netAmount(next);
  let obligations: Obligation[] = record.obligations;
  if (done) {
    const instalments = record.termSheet.additionalTerms.settlement.instalments;
    let left = net;
    obligations = instalments.map((item, index) => {
      const amount = index === instalments.length - 1 ? left : Math.round((net * item.percent) / 100);
      left -= amount;
      return { id: `PO-${index + 1}`, label: item.label, amount, dueAt: Date.now() + item.dueDays * DAY, status: "PENDING" };
    });
  }
  patch(code, () => ({ settlement: { ...next, status: done ? "CONFIRMED" : "PENDING_CONFIRMATION" }, obligations }), side, done ? `Confirmed the settlement; ${obligations.length} payment obligation${obligations.length === 1 ? "" : "s"} created` : "Confirmed the settlement", done ? `${fmt(net)} ₫` : undefined);
  if (!done && simulated(record, other(side))) schedule(code, "CONFIRM_SETTLEMENT", REPLY_MS, other(side));
  if (done && simulated(record, "BUYER")) schedule(code, "BUYER_PAYS", 6000);
  return null;
}

export function disputeSettlement(code: string, side: Side, reason: string) {
  const record = store.get().records[code];
  if (record?.settlement?.status !== "PENDING_CONFIRMATION") return "Only an unconfirmed settlement can be disputed.";
  if (!reason.trim()) return "Explain what is wrong.";
  patch(code, (r) => ({ settlement: { ...r.settlement!, status: "DISPUTED" } }), side, "Disputed the settlement", reason.trim());
  openCase(code, "SETTLEMENT", undefined, "Settlement disputed", reason.trim(), side);
  return null;
}

export function declarePayment(code: string, id: string, input: { amount: number; paidAt: number; reference: string; evidence: string }) {
  const record = store.get().records[code];
  const item = record?.obligations.find((entry) => entry.id === id);
  if (!item || item.status !== "PENDING") return "This payment is not waiting to be declared.";
  if (!(input.amount > 0)) return "Enter the amount paid.";
  if (input.amount !== item.amount) return `Declare the full instalment, ${fmt(item.amount)} ₫.`;
  if (!input.reference.trim()) return "Enter the bank reference.";
  if (!input.evidence.trim()) return "Attach the transfer slip.";
  patch(code, (r) => ({ obligations: r.obligations.map((entry) => (entry.id === id ? { ...entry, declaration: { ...input, reference: input.reference.trim() } } : entry)) }), "BUYER", `Declared payment of ${fmt(input.amount)} ₫`, input.reference.trim());
  if (simulated(record, "SUPPLIER")) schedule(code, "SUPPLIER_CONFIRMS_PAYMENT", REPLY_MS, id);
  return null;
}

export function confirmPayment(code: string, id: string, received: boolean, note?: string) {
  const record = store.get().records[code];
  const item = record?.obligations.find((entry) => entry.id === id);
  if (!item || item.status !== "PENDING" || !item.declaration) return "No declared payment waits for confirmation.";
  if (!received && !note?.trim()) return "Say what does not match.";
  patch(code, (r) => ({ obligations: r.obligations.map((entry) => (entry.id === id ? (received ? { ...entry, status: "PAID", confirmedAt: Date.now() } : { ...entry, status: "PENDING", declaration: undefined }) : entry)) }), "SUPPLIER", received ? `Confirmed receipt of ${fmt(item.amount)} ₫` : "Did not find the payment", note);
  const after = store.get().records[code];
  if (after && stageOf(after) === "COMPLETED") patch(code, () => ({}), "SYSTEM", "Transaction completed");
  if (!received && simulated(record, "BUYER")) schedule(code, "BUYER_PAYS", 6000);
  return null;
}

// ── Coordinator cases ──────────────────────────────────────────────────────

function openCase(code: string, kind: CaseKind, ref: string | undefined, title: string, detail: string, by: Side) {
  const id = nextId("CS");
  store.set((state) => ({ ...state, cases: [{ id, txCode: code, kind, ref, title, detail, openedBy: by, at: Date.now(), status: "OPEN" }, ...state.cases] }));
}

export function raiseContractIssue(code: string, by: Side, detail: string) {
  if (!detail.trim()) return "Describe the problem.";
  openCase(code, "CONTRACT", undefined, "Contract / Term sheet issue", detail.trim(), by);
  patch(code, () => ({}), by, "Asked the coordinator for help with term sheet / contract", detail.trim());
  return null;
}

export function resolveCase(id: string, resolution: string, input: { acceptedQty?: number } = {}) {
  const item = store.get().cases.find((entry) => entry.id === id);
  if (!item || item.status !== "OPEN") return "This case is closed.";
  if (!resolution.trim()) return "Write the outcome; both sides see it.";
  const record = store.get().records[item.txCode];
  if (item.kind === "ACCEPTANCE" && record?.acceptance) {
    const qty = input.acceptedQty ?? record.acceptance.acceptedQty;
    if (!(qty >= 0 && qty <= record.acceptance.deliveredQty)) return `The accepted quantity is between 0 and ${fmt(record.acceptance.deliveredQty)} kg.`;
    patch(item.txCode, (r) => ({ acceptance: { ...r.acceptance!, acceptedQty: qty, status: "CONFIRMED_WITH_DISPUTE", resolution: resolution.trim() } }), "COORDINATOR", "Resolved the acceptance dispute", `${fmt(qty)} kg accepted · ${resolution.trim()}`);
    startSettlement(item.txCode);
  }
  if (item.kind === "SETTLEMENT" && record?.settlement) patch(item.txCode, (r) => ({ settlement: { ...r.settlement!, status: "PENDING_CONFIRMATION", buyerConfirmedAt: undefined, supplierConfirmedAt: undefined } }), "COORDINATOR", "Resolved the settlement dispute", resolution.trim());
  if (item.kind === "INCIDENT" && item.ref) patch(item.txCode, (r) => ({ shipment: { ...r.shipment, incidents: r.shipment.incidents.map((entry) => (entry.id === item.ref ? { ...entry, status: "RESOLVED", resolution: resolution.trim() } : entry)) } }), "COORDINATOR", "Resolved an escalated incident", resolution.trim());
  if (item.kind === "CONTRACT") patch(item.txCode, () => ({}), "COORDINATOR", "Answered the contract issue", resolution.trim());
  store.set((state) => ({ ...state, cases: state.cases.map((entry) => (entry.id === id ? { ...entry, status: "RESOLVED", resolution: resolution.trim(), resolvedAt: Date.now() } : entry)) }));
  return null;
}

// ── Simulated other side ───────────────────────────────────────────────────

function run(task: Task) {
  const record = store.get().records[task.code];
  if (!record || record.cancelled) return;
  const tx = record.tx;
  switch (task.kind) {
    case "SUPPLIER_SUBMITS_TERMS":
    case "SUPPLIER_REVISES_TERMS": {
      const sample = completedSampleTerms(tx);
      const current = record.termSheet.additionalTerms;
      const merged: AdditionalTerms = {
        ...sample,
        ...current,
        packaging: {
          ...sample.packaging,
          ...current.packaging,
          specification: current.packaging.specification || sample.packaging.specification,
          material: current.packaging.material || sample.packaging.material,
        },
        storage: {
          ...sample.storage,
          ...current.storage,
          temperature: current.storage.temperature || sample.storage.temperature,
          preHandoverRequirement: current.storage.preHandoverRequirement || sample.storage.preHandoverRequirement,
        },
        rejection: {
          ...sample.rejection,
          ...current.rejection,
          conditions: current.rejection.conditions || sample.rejection.conditions,
          handlingProcedure: current.rejection.handlingProcedure || sample.rejection.handlingProcedure,
        },
      };
      submitTermSheet(
        task.code,
        merged,
        task.kind === "SUPPLIER_REVISES_TERMS" ? `Updated per buyer note: ${record.termSheet.latestReviewComment ?? "clarified terms"}` : undefined
      );
      break;
    }
    case "BUYER_CONFIRMS_TERMS": {
      const latest = record.termSheet.versions[record.termSheet.versions.length - 1];
      if (latest && latest.status === "SUBMITTED") {
        reviewTermSheet(task.code, latest.versionId, "CONFIRMED", "Confirmed all terms.");
      }
      break;
    }
    case "SIGN":
      confirmContract(task.code, task.arg as Side);
      break;
    case "ACCEPT_AMENDMENT":
      answerAmendment(task.code, task.arg!, other(record.self), true, "Approved");
      break;
    case "SUPPLIER_PROPOSES_PLAN":
    case "REVISE_PLAN": {
      const side = (task.arg as Side) ?? "SUPPLIER";
      if (record.plan?.status === "CONFIRMED" || (record.plan?.status === "PENDING_CONFIRMATION" && task.kind === "SUPPLIER_PROPOSES_PLAN")) break;
      const pickupAt = Date.now() + DAY;
      proposePlan(task.code, side, {
        carrierSource: "THIRD_PARTY",
        carrierName: "Delta Cold Chain",
        vehicle: "Refrigerated truck 51C-482.19",
        driverContact: "Tran Van Hung · 0908 551 220",
        pickupLocation: `${tx.supplier} packhouse`,
        pickupAt,
        deliveryLocation: record.termSheet.additionalTerms.transportation.deliveryLocation,
        etaAt: pickupAt + 10 * HOUR,
        note: task.kind === "REVISE_PLAN" ? `Revised: ${record.plan?.requestNote ?? ""}` : undefined,
      });
      break;
    }
    case "CONFIRM_PLAN":
      answerPlan(task.code, task.arg as Side, true);
      break;
    case "SUPPLIER_DEPARTS":
      recordEvent(task.code, "SUPPLIER", "DEPARTED", "Loaded and left the packhouse");
      break;
    case "ARRIVE":
      if (record.shipment.status === "DEPARTED") recordEvent(task.code, other(record.self), "ARRIVED", "Arrived at the delivery point");
      break;
    case "BUYER_ACCEPTS": {
      const short = Math.round(tx.quantity * 0.015);
      const checks = record.termSheet.additionalTerms.acceptance.criteria.map((criterion, index) => ({ criterion, passed: index !== 2 }));
      recordAcceptance(task.code, {
        deliveredQty: tx.quantity,
        checks,
        result: "PARTIALLY_ACCEPTED",
        acceptedQty: tx.quantity - short,
        discrepancies: [{ type: "QUALITY_DEFECT", quantity: short, description: `${fmt(short)} kg crushed or soft on arrival` }],
        evidence: ["dock-photos.zip", "delivery-note-signed.pdf"],
        note: "Rest of the load in good condition.",
      });
      break;
    }
    case "SUPPLIER_AGREES_ACCEPTANCE":
      answerAcceptance(task.code, true, "Agreed");
      break;
    case "ACCEPT_ADJUSTMENT":
      answerAdjustment(task.code, task.arg!, other(record.self), true);
      break;
    case "CONFIRM_SETTLEMENT":
      confirmSettlement(task.code, task.arg as Side);
      break;
    case "BUYER_PAYS": {
      const due = record.obligations.find((item) => item.status === "PENDING");
      if (due) {
        declarePayment(task.code, due.id, { amount: due.amount, paidAt: Date.now(), reference: `UNC ${String(Date.now()).slice(-6)}`, evidence: "transfer-slip.pdf" });
        if (record.obligations.filter((item) => item.status === "PENDING").length > 1) schedule(task.code, "BUYER_PAYS", 12000);
      }
      break;
    }
    case "SUPPLIER_CONFIRMS_PAYMENT":
      confirmPayment(task.code, task.arg!, true);
      break;
  }
}

let clock = 0;
export function startFulfilmentClock() {
  if (clock) return;
  clock = window.setInterval(() => {
    const now = Date.now();
    const due = store.get().tasks.filter((task) => task.at <= now);
    if (due.length === 0) return;
    store.set((state) => ({ ...state, tasks: state.tasks.filter((task) => task.at > now) }));
    due.forEach(run);
  }, 1000);
}

// ── Labels ─────────────────────────────────────────────────────────────────

export const TERM_SHEET_LABEL = TERM_SHEET_STATUS_LABEL;
export { DELIVERY_METHOD_LABEL };
export const COST_BY_LABEL = COST_BEARER_LABEL;
export const CARRIER_SOURCE_LABEL: Record<CarrierSource, string> = { THIRD_PARTY: "Carrier from the Farmora directory", SUPPLIER: "Supplier's own vehicle", BUYER: "Buyer collects" };
export const PLAN_LABEL: Record<PlanStatus, string> = { PENDING_CONFIRMATION: "Waiting for confirmation", REVISION_REQUESTED: "Changes requested", CONFIRMED: "Confirmed" };
export const SHIPMENT_LABEL: Record<ShipmentStatus, string> = { PLANNED: "Not departed", DEPARTED: "On the way", ARRIVED: "Arrived" };
export const INCIDENT_LABEL: Record<IncidentType, string> = { DELIVERY_DELAY: "Delay", VEHICLE_BREAKDOWN: "Vehicle breakdown", CARGO_DAMAGE: "Damage to goods", TEMPERATURE_ISSUE: "Temperature out of range", ROUTE_DISRUPTION: "Route disrupted (weather, roadworks)", OTHER: "Other" };
export const ACCEPTANCE_LABEL: Record<AcceptanceResult, string> = { FULLY_ACCEPTED: "Accepted in full", PARTIALLY_ACCEPTED: "Accepted in part", REJECTED: "Rejected" };
export const DISCREPANCY_LABEL: Record<DiscrepancyType, string> = { QUANTITY_DISCREPANCY: "Short quantity", PRODUCT_DISCREPANCY: "Not the product agreed", QUALITY_DEFECT: "Quality below the contract", PACKAGING_DEFECT: "Packaging", DELIVERY_CONDITION_ISSUE: "Damaged in transit", OTHER: "Other" };
export const CASE_KIND_LABEL: Record<CaseKind, string> = { CONTRACT: "Contract / Term sheet (B4)", INCIDENT: "Transport incident (B6)", ACCEPTANCE: "Acceptance dispute (B7)", SETTLEMENT: "Settlement dispute (B8)" };

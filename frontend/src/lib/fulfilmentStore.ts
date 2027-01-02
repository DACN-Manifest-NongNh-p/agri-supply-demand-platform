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
import { dataLabel, LOCALE, t as tr, translated } from "@/i18n";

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

export const STAGES: { id: Stage; label: string; brd: string }[] = translated(() => [
  { id: "TERM_SHEET", label: tr("common.termSheet"), brd: "B4" },
  { id: "CONTRACT", label: tr("common.contract"), brd: "B4" },
  { id: "TRANSPORT_PLAN", label: tr("fulfilment.transportPlan"), brd: "B5" },
  { id: "IN_TRANSIT", label: tr("common.shipment"), brd: "B6" },
  { id: "ACCEPTANCE", label: tr("common.acceptance"), brd: "B7" },
  { id: "SETTLEMENT", label: tr("common.settlement"), brd: "B8" },
  { id: "PAYMENT", label: tr("common.payment"), brd: "B8" },
  { id: "COMPLETED", label: tr("common.completed"), brd: "" },
]);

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
const fmt = (value: number) => value.toLocaleString(LOCALE);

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
    return { who: null, text: tr("common.transactionCancelled") };
  }
  const ts = record.termSheet;
  if (ts.status === "PENDING_SUPPLIER_INPUT" || ts.status === "REVISION_REQUESTED") {
    return { who: "SUPPLIER", text: ts.status === "PENDING_SUPPLIER_INPUT" ? tr("fulfilment.supplierCompletesTermSheet") : tr("fulfilment.supplierRevisesTermSheet") };
  }
  if (ts.status === "PENDING_BUYER_REVIEW") return { who: "BUYER", text: tr("fulfilment.buyerReviewsTermSheet") };

  const c = record.contract;
  if (c) {
    if (c.status === "TERMINATED") return { who: null, text: tr("fulfilment.contractTerminated") };
    if (c.status === "EXPIRED") return { who: null, text: tr("fulfilment.contractExpired") };
    if (c.signings.BUYER.status === "REJECTED" || c.signings.SUPPLIER.status === "REJECTED") {
      return { who: "COORDINATOR", text: tr("fulfilment.contractConfirmationRejectedCoordinatorReviewNeeded") };
    }
    if (c.status !== "ACTIVE") {
      const buyerSigned = c.signings.BUYER.status === "SIGNED";
      const supplierSigned = c.signings.SUPPLIER.status === "SIGNED";
      if (!buyerSigned && !supplierSigned) return { who: null, text: tr("fulfilment.bothSidesConfirmContract") };
      return { who: supplierSigned ? "BUYER" : "SUPPLIER", text: tr("fulfilment.confirmsTheContract", { party: supplierSigned ? tr("common.buyer") : tr("common.supplier") }) };
    }
    const pendingAmendment = c.amendments.find((item) => item.status === "PENDING_APPROVAL");
    if (pendingAmendment) return { who: other(pendingAmendment.proposedBy), text: tr("fulfilment.answerTheContractAmendment") };
  }

  const plan = record.plan;
  if (!plan) return { who: null, text: tr("fulfilment.agreeTheTransportationPlan") };
  if (plan.status !== "CONFIRMED") {
    return {
      who: plan.status === "PENDING_CONFIRMATION" ? other(plan.proposedBy) : plan.proposedBy,
      text: plan.status === "PENDING_CONFIRMATION" ? tr("fulfilment.confirmTheTransportationPlan") : tr("fulfilment.reviseTheTransportationPlan"),
    };
  }
  if (record.shipment.status === "PLANNED") return { who: "SUPPLIER", text: tr("fulfilment.recordTheDeparture") };
  if (record.shipment.status === "DEPARTED") return { who: null, text: tr("common.onTheWay") };

  const a = record.acceptance;
  if (!a) return { who: "BUYER", text: tr("fulfilment.buyerRecordsDeliveryAcceptance") };
  if (a.status === "INSPECTED") return { who: "SUPPLIER", text: tr("fulfilment.supplierAnswersAcceptanceResult") };
  if (a.status === "DISCREPANCY_PROCESSING") return { who: "COORDINATOR", text: tr("fulfilment.coordinatorResolvesAcceptanceDispute") };

  const s = record.settlement;
  if (s && s.status === "DISPUTED") return { who: "COORDINATOR", text: tr("fulfilment.coordinatorResolvesSettlementDispute") };
  if (s && s.status !== "CONFIRMED") {
    if (s.adjustments.some((item) => item.status === "PROPOSED")) return { who: null, text: tr("fulfilment.answerTheProposedAdjustment") };
    if (!s.buyerConfirmedAt && !s.supplierConfirmedAt) return { who: null, text: tr("fulfilment.bothSidesConfirmSettlement") };
    return { who: s.buyerConfirmedAt ? "SUPPLIER" : "BUYER", text: tr("fulfilment.confirmsTheSettlement", { party: s.buyerConfirmedAt ? tr("common.supplier") : tr("common.buyer") }) };
  }

  const due = record.obligations.find((item) => item.status !== "PAID");
  if (due) {
    return due.status === "PENDING"
      ? { who: "BUYER", text: tr("fulfilment.buyerPaysDeclares", { label: due.label }) }
      : { who: "SUPPLIER", text: tr("fulfilment.supplierConfirmsReceiptOf", { label: due.label }) };
  }
  return { who: null, text: tr("common.completed") };
}

// ── B4 Term Sheet & Contract (SRD-04) ──────────────────────────────────────

const DEFAULT_CRITERIA = translated(() => [
  tr("fulfilment.deliveredQuantityMatchesDeliveryNote"),
  tr("fulfilment.gradeSizeMatchSupplyLotDeclaration"),
  tr("fulfilment.noMouldRotCrushedProduceBeyond"),
  tr("fulfilment.packagingIntactLabelledLotCode"),
]);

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
    qualitySummary: tx.qualityTerms ?? tr("fulfilment.declaredSupplyLot", { crop: dataLabel(tx.crop), variety: dataLabel(tx.variety), lotCode: tx.lotCode }),
    basicDeliveryTerms: tx.deliveryTerms,
  };
}

function draftAdditionalTerms(tx: TxInfo): AdditionalTerms {
  const days = (offset: number) => new Date(tx.createdAt + offset * DAY).toISOString().slice(0, 10);
  return {
    packaging: {
      specification: "",
      material: "",
      unitWeight: tr("common.crateOf20Kg"),
      labelling: tr("fulfilment.lotCodeHarvestDateNetWeight", { lotCode: tx.lotCode }),
    },
    storage: {
      temperature: "",
      humidityAndVentilation: tr("common.humidity85To90Ventilated"),
      preHandoverRequirement: "",
    },
    transportation: {
      deliveryLocation: tx.deliveryTerms,
      deliveryFrom: days(2),
      deliveryTo: days(4),
      deliveryMethod: "THIRD_PARTY_LOGISTICS",
      transportCostBy: "SUPPLIER",
      vehicleAndLoading: tr("fulfilment.insulatedRefrigeratedTruckSupplierLoadsPackhouse"),
    },
    inspection: {
      method: tr("fulfilment.visualInspectionRandomSampling5Crates"),
      timingAndLocation: tr("fulfilment.uponArrivalBuyersReceivingDock"),
      evaluationNotes: "",
    },
    acceptance: {
      criteria: DEFAULT_CRITERIA,
      tolerancePercent: RULES.quantityTolerancePercent,
      acceptanceWindow: tr("fulfilment.withinHoursOfArrival", { acceptanceWindowHours: RULES.acceptanceWindowHours }),
    },
    rejection: {
      conditions: "",
      handlingProcedure: "",
    },
    settlement: {
      paymentMethod: tr("common.bankTransfer"),
      instalments: [{ label: tr("fulfilment.paymentOnAcceptance"), percent: 100, dueDays: 7 }],
      requiredDocuments: tr("fulfilment.signedDeliveryNoteAcceptanceRecordBank"),
    },
    otherTerms: {
      penalties: "",
      disputeResolution: tr("common.negotiationFirstFarmoraCoordinatorSupportCompetent"),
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
      specification: tr("fulfilment.quantity20KgLinedCratesStackedMax"),
      material: tr("fulfilment.foodGradeVentilatedPlasticCrates"),
    },
    storage: {
      ...base.storage,
      temperature: "8–12 °C",
      preHandoverRequirement: tr("fulfilment.preCooledPackhouseWithin4Hours"),
    },
    rejection: {
      conditions: tr("fulfilment.rejectedDamagedRottenRatioExceeds10"),
      handlingProcedure: tr("fulfilment.buyerRecordsDiscrepancyPhotoEvidenceFarmora"),
    },
    otherTerms: {
      ...base.otherTerms,
      penalties: tr("fulfilment.value01ContractValuePerDay"),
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
  const record = draftRecord(tx, self);
  store.set((state) => ({ ...state, records: { ...state.records, [tx.code]: preset ? advanced(record, preset) : record } }));
  if (!preset && simulated(record, "SUPPLIER")) schedule(tx.code, "SUPPLIER_SUBMITS_TERMS");
  if (preset === "IN_TRANSIT" && self === "SUPPLIER") schedule(tx.code, "ARRIVE", 30000);
  if (preset === "CONTRACT" && self === "SUPPLIER") schedule(tx.code, "SIGN", REPLY_MS * 2, "BUYER");
}

/** A transaction right after B3: an empty term sheet and nothing else. */
function draftRecord(tx: TxInfo, self: Side): Fulfilment {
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
        action: tr("fulfilment.termSheetDrafted", { termSheetCode: termSheet.termSheetCode }),
        note: tr("fulfilment.kgPerKgLockedTransactionSnapshot", { quantity: fmt(tx.quantity), price: fmt(tx.price) }),
      },
    ],
  };
  return record;
}

/** The state of a trade the server knows (BUY-08, SUP-10). */
export type ServerTradeState = {
  termSheetStatus: TermSheetStatus | null;
  termSheetVersion: number;
  contractCode: string | null;
  contractStatus: ContractStatus | null;
  contractCreatedAt: number | null;
  activatedAt: number | null;
  signings: Record<Side, "PENDING" | "SIGNED" | "REJECTED">;
};

/**
 * Copies the server's term sheet and contract state into the browser's record of the order, creating it if needed.
 * What was recorded here about transport, acceptance and payment stays. Nothing is simulated. The wording of the
 * terms is still the sample one until the contract screens read it from the server (BUY-09).
 */
export function syncFulfilmentFromTrade(tx: TxInfo, self: Side, server: ServerTradeState) {
  const stored = store.get().records[tx.code] ?? draftRecord(tx, self);
  // Before a contract, what "Farmora" wrote here is a draft made in this browser, dated when it was made rather than
  // when the order was. The server's events already tell that part.
  const record = stored.contract ? stored : { ...stored, history: stored.history.filter((entry) => entry.by !== "SYSTEM") };
  const status = server.termSheetStatus ?? "PENDING_SUPPLIER_INPUT";
  let versions = record.termSheet.versions;
  if (versions.length === 0 && status !== "PENDING_SUPPLIER_INPUT") {
    versions = [
      {
        versionId: `TSV-${tx.code.replace(/^TX-/, "")}-1`,
        versionNumber: server.termSheetVersion || 1,
        transactionSnapshot: record.termSheet.transactionSnapshot,
        additionalTerms: completedSampleTerms(tx),
        changeReason: tr("fulfilment.initialTermSheetSubmission"),
        status: status === "CONFIRMED" ? "CONFIRMED" : "SUBMITTED",
        submittedBy: "SUPPLIER",
        createdAt: tx.createdAt,
      },
    ];
  }
  const latest = versions[versions.length - 1];
  const termSheet: TermSheet = { ...record.termSheet, status, versions, versionNumber: latest?.versionNumber ?? 0, additionalTerms: latest?.additionalTerms ?? record.termSheet.additionalTerms };

  let contract: Contract | undefined;
  if (server.contractStatus && latest) {
    const base = record.contract ?? createContractFromVersion(termSheet, latest, server.contractCreatedAt ?? tx.createdAt);
    const signing = (side: Side) => ({ ...base.signings[side], status: server.signings[side] });
    contract = {
      ...base,
      contractCode: server.contractCode ?? base.contractCode,
      status: server.contractStatus,
      activatedAt: server.activatedAt ?? undefined,
      signings: { BUYER: signing("BUYER"), SUPPLIER: signing("SUPPLIER") },
    };
  }
  const next: Fulfilment = { ...record, tx, self, termSheet, contract };
  if (JSON.stringify(next) === JSON.stringify(store.get().records[tx.code])) return;
  store.set((state) => ({ ...state, records: { ...state.records, [tx.code]: next } }));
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
    changeReason: tr("fulfilment.initialTermSheetSubmission"),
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
    comment: tr("fulfilment.agreedAllCommercialOperationalTerms"),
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
        { at: t + 2 * HOUR, by: "SUPPLIER", action: tr("fulfilment.submittedTermSheetV1") },
        { at: t + 4 * HOUR, by: "BUYER", action: tr("fulfilment.confirmedTermSheetV1ContractDrafted", { contractCode: partialContract.contractCode }) },
        { at: t + 5 * HOUR, by: "SUPPLIER", action: tr("fulfilment.confirmedTheContract") },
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
      carrierName: tr("fulfilment.deltaColdChain"),
      vehicle: tr("fulfilment.refrigeratedTruck51C48219"),
      driverContact: tr("fulfilment.tranVanHung0908551220"),
      pickupLocation: tr("fulfilment.supplierPackhouse"),
      pickupAt: t + 20 * HOUR,
      deliveryLocation: terms.transportation.deliveryLocation,
      etaAt: t + 30 * HOUR,
      version: 1,
    },
    shipment: {
      status: "DEPARTED",
      events: [
        { id: "EV-1", at: t + 20 * HOUR, by: "SUPPLIER", kind: "DEPARTED", note: tr("fulfilment.loadedLeftPackhouse") },
        { id: "EV-2", at: t + 24 * HOUR, by: "SUPPLIER", kind: "IN_TRANSIT", note: tr("fulfilment.passedDauGiayTollStation") },
      ],
      incidents: [],
    },
    history: [
      ...record.history,
      { at: t + 4 * HOUR, by: "BUYER", action: tr("fulfilment.confirmedTermSheetV1ContractDrafted", { contractCode: activeContract.contractCode }) },
      { at: t + 6 * HOUR, by: "SYSTEM", action: tr("fulfilment.contractActiveBothSidesConfirmed", { contractCode: activeContract.contractCode }) },
      { at: t + 12 * HOUR, by: "BUYER", action: tr("fulfilment.transportationPlanConfirmed") },
      { at: t + 20 * HOUR, by: "SUPPLIER", action: tr("fulfilment.departed") },
    ],
  };

  if (preset === "IN_TRANSIT") return out;

  return {
    ...out,
    shipment: {
      ...out.shipment,
      status: "ARRIVED",
      events: [...out.shipment.events, { id: "EV-3", at: t + 30 * HOUR, by: "BUYER", kind: "ARRIVED", note: tr("fulfilment.arrivedReceivingDock") }],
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
        label: tr("fulfilment.paymentOnAcceptance"),
        amount: total,
        dueAt: t + 9 * DAY,
        status: "PAID",
        declaration: { amount: total, paidAt: t + 4 * DAY, reference: tr("fulfilment.unc004512"), evidence: "unc-004512.pdf" },
        confirmedAt: t + 4 * DAY + 3 * HOUR,
      },
    ],
  };
}

/** B4.2 – Save Term Sheet draft without creating a new TermSheetVersion (SRD04-FR-08). */
export function saveTermSheetDraft(code: string, terms: AdditionalTerms): string | null {
  const record = store.get().records[code];
  if (!record || !["PENDING_SUPPLIER_INPUT", "REVISION_REQUESTED"].includes(record.termSheet.status)) {
    return tr("fulfilment.termSheetCannotEditedCurrentState");
  }
  patch(code, (r) => ({ termSheet: { ...r.termSheet, additionalTerms: terms } }), "SUPPLIER", tr("fulfilment.savedTermSheetDraft"));
  return null;
}

/** B4.2 – Validate & submit Term Sheet to Buyer, creating an immutable TermSheetVersion (SRD04-FR-09 → FR-11). */
export function submitTermSheet(code: string, terms: AdditionalTerms, changeReason?: string): Record<string, string> | null {
  const record = store.get().records[code];
  if (!record) return { form: tr("fulfilment.transactionNotFound") };
  const errors = validateTermSheetSubmit(record.termSheet, terms, changeReason);
  if (Object.keys(errors).length > 0) return errors;

  const now = Date.now();
  const nextVersionNumber = record.termSheet.versionNumber + 1;
  const reason =
    record.termSheet.status === "PENDING_SUPPLIER_INPUT"
      ? changeReason?.trim() || tr("fulfilment.initialTermSheetSubmission")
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
    tr("fulfilment.submittedTermSheetVBuyerReview", { nextVersionNumber }),
    reason
  );

  if (simulated(record, "BUYER")) schedule(code, "BUYER_CONFIRMS_TERMS");
  return null;
}

/** B4.3 – Buyer reviews the latest TermSheetVersion: CONFIRMED or REVISION_REQUESTED (SRD04-F03). */
export function reviewTermSheet(code: string, versionId: string, result: TermSheetReviewResult, comment?: string): string | null {
  const record = store.get().records[code];
  if (!record) return tr("fulfilment.transactionNotFound");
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
      tr("fulfilment.requestedRevisionTermSheetV", { versionNumber: latest.versionNumber }),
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
    tr("fulfilment.confirmedTermSheetVContractDrafted", { versionNumber: latest.versionNumber, contractCode: contract.contractCode }),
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
    return tr("fulfilment.contractNotWaitingConfirmation");
  }
  if (contract.signings.BUYER.status === "REJECTED" || contract.signings.SUPPLIER.status === "REJECTED") {
    return tr("fulfilment.cannotActivateContractBeenRejectedParty");
  }
  if (contract.signings[side].status === "SIGNED") {
    return tr("fulfilment.alreadyConfirmedContract");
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
    bothSigned ? tr("fulfilment.confirmedContractContractNowActive", { contractCode: contract.contractCode }) : tr("fulfilment.confirmedContractWaitingFor", { contractCode: contract.contractCode, side: other(side).toLowerCase() })
  );

  if (bothSigned && simulated(record, "SUPPLIER")) schedule(code, "SUPPLIER_PROPOSES_PLAN");
  return null;
}

/** B4.4 – Reject Contract with mandatory reason (SRD04-FR-25, B4-VAL16). */
export function rejectContract(code: string, side: Side, reason: string): string | null {
  const record = store.get().records[code];
  const contract = record?.contract;
  if (!contract || !["PENDING_REVIEW", "PARTIALLY_SIGNED"].includes(contract.status)) {
    return tr("fulfilment.contractNotWaitingConfirmation");
  }
  if (!reason.trim()) return tr("fulfilment.provideReasonRejectingContract");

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
    tr("fulfilment.rejectedContract", { contractCode: contract.contractCode }),
    reason.trim()
  );
  openCase(code, "CONTRACT", contract.contractCode, tr("fulfilment.contractRejected", { contractCode: contract.contractCode }), reason.trim(), side);
  return null;
}

/** B4.4 – Propose ContractAmendment on ACTIVE contract (SRD04-FR-27, B4-VAL19). */
export function proposeAmendment(code: string, by: Side, description: string, documentName?: string): string | null {
  const record = store.get().records[code];
  const contract = record?.contract;
  if (!contract) return tr("fulfilment.contractNotFound");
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
    tr("fulfilment.proposedAmendment", { amendmentCode: amendment.amendmentCode }),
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
    return tr("fulfilment.amendmentNotWaitingResponse");
  }
  if (!approve && !reason?.trim()) return tr("fulfilment.provideReasonRejectingAmendment");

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
    approve ? tr("fulfilment.approvedAmendment", { amendmentCode: amendment.amendmentCode }) : tr("fulfilment.rejectedAmendment", { amendmentCode: amendment.amendmentCode }),
    reason?.trim()
  );
  return null;
}

/** B4.4 – Proposer cancels a pending amendment before counterparty responds (SRD04-FR-28). */
export function cancelAmendment(code: string, id: string, by: Side): string | null {
  const record = store.get().records[code];
  const amendment = record?.contract?.amendments.find((item) => item.amendmentId === id);
  if (!amendment || amendment.status !== "PENDING_APPROVAL" || amendment.proposedBy !== by) {
    return tr("fulfilment.onlyProposingPartyCancelPendingAmendment");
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
    tr("fulfilment.cancelledAmendment", { amendmentCode: amendment.amendmentCode })
  );
  return null;
}

/** B4.4 – Terminate an ACTIVE contract with mandatory reason (SRD04-FR-29). */
export function terminateContract(code: string, by: Actor, reason: string): string | null {
  const record = store.get().records[code];
  if (!record?.contract || record.contract.status !== "ACTIVE") {
    return tr("fulfilment.onlyActiveContractTerminated");
  }
  if (!reason.trim()) return tr("fulfilment.provideReasonTermination");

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
    tr("fulfilment.terminatedContract", { contractCode: record.contract.contractCode }),
    reason.trim()
  );
  return null;
}

/** B4 – Cancel pre-ACTIVE transaction, cascading to TermSheet & Contract (SRD04-FR-31, FR-32). */
export function cancelTransactionInB4(code: string, by: Actor, reason: string): string | null {
  const record = store.get().records[code];
  if (!record) return tr("fulfilment.transactionNotFound");
  if (record.contract?.status === "ACTIVE") {
    return tr("fulfilment.cannotCancelAfterContractActiveUse");
  }
  if (!reason.trim()) return tr("fulfilment.provideReasonCancellingTransaction");

  const now = Date.now();
  patch(
    code,
    (r) => ({
      cancelled: { at: now, by, reason: reason.trim() },
      termSheet: r.termSheet.status === "CONFIRMED" ? r.termSheet : { ...r.termSheet, status: "CANCELLED", cancelledAt: now },
      contract: r.contract && r.contract.status !== "ACTIVE" ? { ...r.contract, status: "CANCELLED", cancelledAt: now } : r.contract,
    }),
    by,
    tr("fulfilment.cancelledTransactionBeforeContractActivationSupply"),
    reason.trim()
  );
  return null;
}

// ── B5 transportation plan ─────────────────────────────────────────────────

export type PlanDraft = Omit<TransportPlan, "status" | "proposedBy" | "requestNote" | "version">;

export function validatePlan(draft: PlanDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.carrierName.trim()) errors.carrierName = draft.carrierSource === "THIRD_PARTY" ? tr("fulfilment.chooseCarrierDirectory") : tr("fulfilment.nameCarriesGoods");
  if (!draft.vehicle.trim()) errors.vehicle = tr("fulfilment.describeVehicleTypePlateKnown");
  if (!draft.driverContact.trim()) errors.driverContact = tr("fulfilment.giveContactDay");
  if (!draft.pickupLocation.trim()) errors.pickupLocation = tr("fulfilment.enterThePickupLocation");
  if (!draft.deliveryLocation.trim()) errors.deliveryLocation = tr("common.enterTheDeliveryLocation");
  if (!(draft.pickupAt > 0) || !(draft.etaAt > draft.pickupAt)) errors.etaAt = tr("fulfilment.expectedArrivalAfterPickup");
  return errors;
}

export function proposePlan(code: string, by: Side, draft: PlanDraft): Record<string, string> | null {
  const record = store.get().records[code];
  if (record?.contract?.status !== "ACTIVE") return { form: tr("fulfilment.planTransportOnceContractActive") };
  if (record.plan?.status === "CONFIRMED") return { form: tr("fulfilment.planAlreadyConfirmed") };
  const errors = validatePlan(draft);
  if (Object.keys(errors).length) return errors;
  const version = (record.plan?.version ?? 0) + 1;
  patch(code, () => ({ plan: { ...draft, status: "PENDING_CONFIRMATION", proposedBy: by, version } }), by, tr("fulfilment.proposedTransportationPlanV", { version }), `${draft.carrierName} · ${draft.vehicle}`);
  if (simulated(record, other(by))) schedule(code, "CONFIRM_PLAN", REPLY_MS, other(by));
  return null;
}

export function answerPlan(code: string, by: Side, confirm: boolean, note?: string) {
  const record = store.get().records[code];
  const plan = record?.plan;
  if (!plan || plan.status !== "PENDING_CONFIRMATION" || plan.proposedBy === by) return tr("fulfilment.planNotWaiting");
  if (!confirm && !note?.trim()) return tr("fulfilment.sayWhatShouldChange");
  patch(code, (r) => ({ plan: { ...r.plan!, status: confirm ? "CONFIRMED" : "REVISION_REQUESTED", requestNote: confirm ? undefined : note!.trim() } }), by, confirm ? tr("fulfilment.confirmedTheTransportationPlan") : tr("fulfilment.askedChangesPlan"), note);
  if (confirm && simulated(record, "SUPPLIER")) schedule(code, "SUPPLIER_DEPARTS", 6000);
  if (!confirm && simulated(record, plan.proposedBy)) schedule(code, "REVISE_PLAN", REPLY_MS, plan.proposedBy);
  return null;
}

// ── B6 tracking and incidents ──────────────────────────────────────────────

export function recordEvent(code: string, by: Side, kind: TrackingEvent["kind"], note: string) {
  const record = store.get().records[code];
  if (record?.plan?.status !== "CONFIRMED") return tr("fulfilment.trackingStartsOnceTransportationPlanConfirmed");
  const status = record.shipment.status;
  if (kind === "DEPARTED" && status !== "PLANNED") return tr("fulfilment.departureAlreadyRecorded");
  if (kind !== "DEPARTED" && status === "PLANNED") return tr("fulfilment.recordTheDepartureFirst");
  if (status === "ARRIVED") return tr("fulfilment.theShipmentHasArrived");
  if (kind !== "DEPARTED" && kind !== "ARRIVED" && !note.trim()) return tr("fulfilment.addAShortNote");
  const id = nextId("EV");
  const next: ShipmentStatus = kind === "DEPARTED" ? "DEPARTED" : kind === "ARRIVED" ? "ARRIVED" : status;
  const label = { DEPARTED: tr("fulfilment.departed"), IN_TRANSIT: tr("fulfilment.progressUpdate"), DELAYED: tr("fulfilment.delayReported"), ARRIVED: tr("fulfilment.arrived") }[kind];
  patch(code, (r) => ({ shipment: { ...r.shipment, status: next, events: [...r.shipment.events, { id, at: Date.now(), by, kind, note: note.trim() || label }] } }), by, label, note.trim() || undefined);
  if (kind === "DEPARTED" && simulated(record, "SUPPLIER")) schedule(code, "ARRIVE", 15000);
  if (kind === "DEPARTED" && simulated(record, "BUYER")) schedule(code, "ARRIVE", 15000);
  if (kind === "ARRIVED" && simulated(record, "BUYER")) schedule(code, "BUYER_ACCEPTS", 5000);
  return null;
}

export function reportIncident(code: string, by: Side, input: Pick<Incident, "type" | "severity" | "description" | "evidence">) {
  const record = store.get().records[code];
  if (!record?.plan || record.plan.status !== "CONFIRMED") return tr("fulfilment.incidentsReportedOnceTransportPlanned");
  if (!input.description.trim()) return tr("fulfilment.describeWhatHappened");
  const id = nextId("IN");
  patch(code, (r) => ({ shipment: { ...r.shipment, incidents: [...r.shipment.incidents, { ...input, description: input.description.trim(), id, at: Date.now(), by, status: "OPEN" }] } }), by, tr("fulfilment.reportedAnIncident", { incident: INCIDENT_LABEL[input.type].toLowerCase() }), input.description.trim());
  return null;
}

export function resolveIncident(code: string, id: string, by: Side, resolution: string) {
  if (!resolution.trim()) return tr("fulfilment.sayHowHandled");
  patch(code, (r) => ({ shipment: { ...r.shipment, incidents: r.shipment.incidents.map((item) => (item.id === id ? { ...item, status: "RESOLVED", resolution: resolution.trim() } : item)) } }), by, tr("fulfilment.incidentResolved"), resolution.trim());
  return null;
}

export function escalateIncident(code: string, id: string, by: Side) {
  const record = store.get().records[code];
  const incident = record?.shipment.incidents.find((item) => item.id === id);
  if (!incident || incident.status !== "OPEN") return tr("fulfilment.onlyOpenIncidentEscalated");
  patch(code, (r) => ({ shipment: { ...r.shipment, incidents: r.shipment.incidents.map((item) => (item.id === id ? { ...item, status: "IN_PROGRESS" } : item)) } }), by, tr("fulfilment.escalatedIncidentCoordinator"));
  openCase(code, "INCIDENT", id, tr("fulfilment.incident", { incident: INCIDENT_LABEL[incident.type] }), incident.description, by);
  return null;
}

// ── B7 delivery and acceptance ─────────────────────────────────────────────

export type AcceptanceDraft = Pick<Acceptance, "deliveredQty" | "checks" | "result" | "acceptedQty" | "discrepancies" | "evidence" | "note">;

export function validateAcceptance(record: Fulfilment, draft: AcceptanceDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  const tolerancePercent = record.termSheet.additionalTerms.acceptance.tolerancePercent;
  if (!(draft.deliveredQty >= 0) || draft.deliveredQty > record.tx.quantity * 1.2) errors.deliveredQty = tr("fulfilment.enterQuantityArrived");
  if (!(draft.acceptedQty >= 0) || draft.acceptedQty > draft.deliveredQty) errors.acceptedQty = tr("fulfilment.acceptedQuantityMostArrived");
  if (draft.result === "FULLY_ACCEPTED" && draft.acceptedQty !== draft.deliveredQty) errors.result = tr("fulfilment.acceptingEverythingMeansAcceptedDelivered");
  if (draft.result === "REJECTED" && draft.acceptedQty !== 0) errors.result = tr("fulfilment.rejectingMeansAccepting0Kg");
  if (draft.result === "PARTIALLY_ACCEPTED" && !(draft.acceptedQty > 0 && draft.acceptedQty < draft.deliveredQty)) errors.result = tr("fulfilment.partialAcceptanceBetween0Arrived");
  if (draft.checks.some((item) => !item.passed) && draft.result === "FULLY_ACCEPTED") errors.result = tr("fulfilment.criterionFailedAcceptPartRejectTick");
  const tolerance = (tolerancePercent / 100) * record.tx.quantity;
  const shortfall = record.tx.quantity - draft.acceptedQty;
  if (shortfall > tolerance && draft.discrepancies.length === 0) errors.discrepancies = tr("fulfilment.acceptedQuantityKgShortMoreTolerance", { shortfall: fmt(shortfall), tolerancePercent });
  if (draft.discrepancies.some((item) => !item.description.trim())) errors.discrepancies = tr("fulfilment.describeEachDiscrepancy");
  if (draft.discrepancies.length > 0 && draft.evidence.length === 0) errors.evidence = tr("fulfilment.attachEvidenceDiscrepanciesPhotosDeliveryNote");
  return errors;
}

export function recordAcceptance(code: string, draft: AcceptanceDraft): Record<string, string> | null {
  const record = store.get().records[code];
  if (!record || record.shipment.status !== "ARRIVED") return { form: tr("fulfilment.recordAcceptanceOnceShipmentArrived") };
  if (record.acceptance) return { form: tr("fulfilment.acceptanceIsAlreadyRecorded") };
  const errors = validateAcceptance(record, draft);
  if (Object.keys(errors).length) return errors;
  patch(code, () => ({ acceptance: { ...draft, receivedAt: Date.now(), status: "INSPECTED" } }), "BUYER", tr("fulfilment.recordedAcceptance", { acceptance: ACCEPTANCE_LABEL[draft.result].toLowerCase() }), tr("fulfilment.ofKgAccepted", { acceptedQty: fmt(draft.acceptedQty), deliveredQty: fmt(draft.deliveredQty) }));
  if (simulated(record, "SUPPLIER")) schedule(code, "SUPPLIER_AGREES_ACCEPTANCE");
  return null;
}

export function answerAcceptance(code: string, agree: boolean, note?: string) {
  const record = store.get().records[code];
  if (record?.acceptance?.status !== "INSPECTED") return tr("fulfilment.acceptanceResultNotWaiting");
  if (!agree && !note?.trim()) return tr("fulfilment.explainWhyDispute");
  patch(code, (r) => ({ acceptance: { ...r.acceptance!, status: agree ? "CONFIRMED" : "DISCREPANCY_PROCESSING", supplierNote: note?.trim() || undefined } }), "SUPPLIER", agree ? tr("fulfilment.agreedAcceptanceResult") : tr("fulfilment.disputedTheAcceptanceResult"), note);
  if (agree) startSettlement(code);
  else openCase(code, "ACCEPTANCE", undefined, tr("fulfilment.acceptanceDisputed"), note!.trim(), "SUPPLIER");
  return null;
}

// ── B8 settlement and payment ──────────────────────────────────────────────

function startSettlement(code: string) {
  const record = store.get().records[code];
  if (!record?.acceptance || record.settlement) return;
  const acceptedQty = record.acceptance.acceptedQty;
  patch(code, () => ({ settlement: { acceptedQty, unitPrice: record.tx.price, gross: acceptedQty * record.tx.price, adjustments: [], status: "PENDING_CONFIRMATION" } }), "SYSTEM", tr("fulfilment.settlementDrafted"), tr("fulfilment.kgPerKg", { acceptedQty: fmt(acceptedQty), price: fmt(record.tx.price) }));
}

export function proposeAdjustment(code: string, by: Side, input: Pick<Adjustment, "kind" | "amount" | "reason">) {
  const record = store.get().records[code];
  const settlement = record?.settlement;
  if (!settlement || settlement.status !== "PENDING_CONFIRMATION") return tr("fulfilment.adjustmentsProposedBeforeSettlementConfirmed");
  if (!(input.amount > 0)) return tr("fulfilment.enterAmountAbove0");
  if (!input.reason.trim()) return tr("fulfilment.giveTheReason");
  const id = nextId("AD");
  patch(code, (r) => ({ settlement: { ...r.settlement!, buyerConfirmedAt: undefined, supplierConfirmedAt: undefined, adjustments: [...r.settlement!.adjustments, { ...input, reason: input.reason.trim(), id, by, status: "PROPOSED" }] } }), by, tr("fulfilment.proposedOf", { adjustment: input.kind === "DEDUCTION" ? tr("fulfilment.aDeduction") : tr("fulfilment.anAddition"), amount: fmt(input.amount) }), input.reason.trim());
  if (simulated(record, other(by))) schedule(code, "ACCEPT_ADJUSTMENT", REPLY_MS, id);
  return null;
}

export function answerAdjustment(code: string, id: string, by: Side, accept: boolean) {
  const record = store.get().records[code];
  const item = record?.settlement?.adjustments.find((entry) => entry.id === id);
  if (!item || item.status !== "PROPOSED" || item.by === by) return tr("fulfilment.adjustmentNotWaiting");
  patch(code, (r) => ({ settlement: { ...r.settlement!, adjustments: r.settlement!.adjustments.map((entry) => (entry.id === id ? { ...entry, status: accept ? "ACCEPTED" : "REJECTED" } : entry)) } }), by, accept ? tr("fulfilment.acceptedTheAdjustment") : tr("fulfilment.rejectedTheAdjustment"));
  return null;
}

export function confirmSettlement(code: string, side: Side) {
  const record = store.get().records[code];
  const settlement = record?.settlement;
  if (!settlement || settlement.status !== "PENDING_CONFIRMATION") return tr("fulfilment.settlementNotWaitingConfirmation");
  if (settlement.adjustments.some((item) => item.status === "PROPOSED")) return tr("fulfilment.answerProposedAdjustmentsFirst");
  if (side === "BUYER" ? settlement.buyerConfirmedAt : settlement.supplierConfirmedAt) return tr("fulfilment.youAlreadyConfirmedIt");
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
  patch(code, () => ({ settlement: { ...next, status: done ? "CONFIRMED" : "PENDING_CONFIRMATION" }, obligations }), side, done ? tr("fulfilment.confirmedSettlementPaymentObligationsCreated", { obligations: obligations.length, pluralSuffix: obligations.length === 1 ? "" : "s" }) : tr("fulfilment.confirmedTheSettlement"), done ? `${fmt(net)} ₫` : undefined);
  if (!done && simulated(record, other(side))) schedule(code, "CONFIRM_SETTLEMENT", REPLY_MS, other(side));
  if (done && simulated(record, "BUYER")) schedule(code, "BUYER_PAYS", 6000);
  return null;
}

export function disputeSettlement(code: string, side: Side, reason: string) {
  const record = store.get().records[code];
  if (record?.settlement?.status !== "PENDING_CONFIRMATION") return tr("fulfilment.onlyUnconfirmedSettlementDisputed");
  if (!reason.trim()) return tr("fulfilment.explainWhatIsWrong");
  patch(code, (r) => ({ settlement: { ...r.settlement!, status: "DISPUTED" } }), side, tr("fulfilment.disputedTheSettlement"), reason.trim());
  openCase(code, "SETTLEMENT", undefined, tr("fulfilment.settlementDisputed"), reason.trim(), side);
  return null;
}

export function declarePayment(code: string, id: string, input: { amount: number; paidAt: number; reference: string; evidence: string }) {
  const record = store.get().records[code];
  const item = record?.obligations.find((entry) => entry.id === id);
  if (!item || item.status !== "PENDING") return tr("fulfilment.paymentNotWaitingDeclared");
  if (!(input.amount > 0)) return tr("fulfilment.enterTheAmountPaid");
  if (input.amount !== item.amount) return tr("fulfilment.declareTheFullInstalment", { amount: fmt(item.amount) });
  if (!input.reference.trim()) return tr("fulfilment.enterTheBankReference");
  if (!input.evidence.trim()) return tr("fulfilment.attachTheTransferSlip");
  patch(code, (r) => ({ obligations: r.obligations.map((entry) => (entry.id === id ? { ...entry, declaration: { ...input, reference: input.reference.trim() } } : entry)) }), "BUYER", tr("fulfilment.declaredPaymentOf", { amount: fmt(input.amount) }), input.reference.trim());
  if (simulated(record, "SUPPLIER")) schedule(code, "SUPPLIER_CONFIRMS_PAYMENT", REPLY_MS, id);
  return null;
}

export function confirmPayment(code: string, id: string, received: boolean, note?: string) {
  const record = store.get().records[code];
  const item = record?.obligations.find((entry) => entry.id === id);
  if (!item || item.status !== "PENDING" || !item.declaration) return tr("fulfilment.noDeclaredPaymentWaitsConfirmation");
  if (!received && !note?.trim()) return tr("fulfilment.sayDoesNotMatch");
  patch(code, (r) => ({ obligations: r.obligations.map((entry) => (entry.id === id ? (received ? { ...entry, status: "PAID", confirmedAt: Date.now() } : { ...entry, status: "PENDING", declaration: undefined }) : entry)) }), "SUPPLIER", received ? tr("fulfilment.confirmedReceiptOf", { amount: fmt(item.amount) }) : tr("fulfilment.didNotFindPayment"), note);
  const after = store.get().records[code];
  if (after && stageOf(after) === "COMPLETED") patch(code, () => ({}), "SYSTEM", tr("fulfilment.transactionCompleted"));
  if (!received && simulated(record, "BUYER")) schedule(code, "BUYER_PAYS", 6000);
  return null;
}

// ── Coordinator cases ──────────────────────────────────────────────────────

function openCase(code: string, kind: CaseKind, ref: string | undefined, title: string, detail: string, by: Side) {
  const id = nextId("CS");
  store.set((state) => ({ ...state, cases: [{ id, txCode: code, kind, ref, title, detail, openedBy: by, at: Date.now(), status: "OPEN" }, ...state.cases] }));
}

export function raiseContractIssue(code: string, by: Side, detail: string) {
  if (!detail.trim()) return tr("fulfilment.describeTheProblem");
  openCase(code, "CONTRACT", undefined, tr("fulfilment.contractTermSheetIssue"), detail.trim(), by);
  patch(code, () => ({}), by, tr("fulfilment.askedCoordinatorHelpTermSheetContract"), detail.trim());
  return null;
}

export function resolveCase(id: string, resolution: string, input: { acceptedQty?: number } = {}) {
  const item = store.get().cases.find((entry) => entry.id === id);
  if (!item || item.status !== "OPEN") return tr("fulfilment.thisCaseIsClosed");
  if (!resolution.trim()) return tr("fulfilment.writeOutcomeBothSidesSee");
  const record = store.get().records[item.txCode];
  if (item.kind === "ACCEPTANCE" && record?.acceptance) {
    const qty = input.acceptedQty ?? record.acceptance.acceptedQty;
    if (!(qty >= 0 && qty <= record.acceptance.deliveredQty)) return tr("fulfilment.acceptedQuantityBetween0Kg", { deliveredQty: fmt(record.acceptance.deliveredQty) });
    patch(item.txCode, (r) => ({ acceptance: { ...r.acceptance!, acceptedQty: qty, status: "CONFIRMED_WITH_DISPUTE", resolution: resolution.trim() } }), "COORDINATOR", tr("fulfilment.resolvedTheAcceptanceDispute"), tr("fulfilment.kgAccepted", { qty: fmt(qty), resolution: resolution.trim() }));
    startSettlement(item.txCode);
  }
  if (item.kind === "SETTLEMENT" && record?.settlement) patch(item.txCode, (r) => ({ settlement: { ...r.settlement!, status: "PENDING_CONFIRMATION", buyerConfirmedAt: undefined, supplierConfirmedAt: undefined } }), "COORDINATOR", tr("fulfilment.resolvedTheSettlementDispute"), resolution.trim());
  if (item.kind === "INCIDENT" && item.ref) patch(item.txCode, (r) => ({ shipment: { ...r.shipment, incidents: r.shipment.incidents.map((entry) => (entry.id === item.ref ? { ...entry, status: "RESOLVED", resolution: resolution.trim() } : entry)) } }), "COORDINATOR", tr("fulfilment.resolvedAnEscalatedIncident"), resolution.trim());
  if (item.kind === "CONTRACT") patch(item.txCode, () => ({}), "COORDINATOR", tr("fulfilment.answeredTheContractIssue"), resolution.trim());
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
        task.kind === "SUPPLIER_REVISES_TERMS" ? tr("fulfilment.updatedPerBuyerNote", { latestReviewComment: record.termSheet.latestReviewComment ?? tr("fulfilment.clarifiedTerms") }) : undefined
      );
      break;
    }
    case "BUYER_CONFIRMS_TERMS": {
      const latest = record.termSheet.versions[record.termSheet.versions.length - 1];
      if (latest && latest.status === "SUBMITTED") {
        reviewTermSheet(task.code, latest.versionId, "CONFIRMED", tr("fulfilment.confirmedAllTerms"));
      }
      break;
    }
    case "SIGN":
      confirmContract(task.code, task.arg as Side);
      break;
    case "ACCEPT_AMENDMENT":
      answerAmendment(task.code, task.arg!, other(record.self), true, tr("common.approved"));
      break;
    case "SUPPLIER_PROPOSES_PLAN":
    case "REVISE_PLAN": {
      const side = (task.arg as Side) ?? "SUPPLIER";
      if (record.plan?.status === "CONFIRMED" || (record.plan?.status === "PENDING_CONFIRMATION" && task.kind === "SUPPLIER_PROPOSES_PLAN")) break;
      const pickupAt = Date.now() + DAY;
      proposePlan(task.code, side, {
        carrierSource: "THIRD_PARTY",
        carrierName: tr("fulfilment.deltaColdChain"),
        vehicle: tr("fulfilment.refrigeratedTruck51C48219"),
        driverContact: tr("fulfilment.tranVanHung0908551220"),
        pickupLocation: tr("fulfilment.packhouseOf", { supplier: tx.supplier }),
        pickupAt,
        deliveryLocation: record.termSheet.additionalTerms.transportation.deliveryLocation,
        etaAt: pickupAt + 10 * HOUR,
        note: task.kind === "REVISE_PLAN" ? tr("fulfilment.revisedRequestNote", { requestNote: record.plan?.requestNote ?? "" }) : undefined,
      });
      break;
    }
    case "CONFIRM_PLAN":
      answerPlan(task.code, task.arg as Side, true);
      break;
    case "SUPPLIER_DEPARTS":
      recordEvent(task.code, "SUPPLIER", "DEPARTED", tr("fulfilment.loadedLeftPackhouse"));
      break;
    case "ARRIVE":
      if (record.shipment.status === "DEPARTED") recordEvent(task.code, other(record.self), "ARRIVED", tr("fulfilment.arrivedDeliveryPoint"));
      break;
    case "BUYER_ACCEPTS": {
      const short = Math.round(tx.quantity * 0.015);
      const checks = record.termSheet.additionalTerms.acceptance.criteria.map((criterion, index) => ({ criterion, passed: index !== 2 }));
      recordAcceptance(task.code, {
        deliveredQty: tx.quantity,
        checks,
        result: "PARTIALLY_ACCEPTED",
        acceptedQty: tx.quantity - short,
        discrepancies: [{ type: "QUALITY_DEFECT", quantity: short, description: tr("fulfilment.kgCrushedSoftArrival", { short: fmt(short) }) }],
        evidence: ["dock-photos.zip", "delivery-note-signed.pdf"],
        note: tr("fulfilment.restLoadGoodCondition"),
      });
      break;
    }
    case "SUPPLIER_AGREES_ACCEPTANCE":
      answerAcceptance(task.code, true, tr("fulfilment.agreed"));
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
        declarePayment(task.code, due.id, { amount: due.amount, paidAt: Date.now(), reference: tr("fulfilment.uncNow", { now: String(Date.now()).slice(-6) }), evidence: "transfer-slip.pdf" });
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
export const CARRIER_SOURCE_LABEL: Record<CarrierSource, string> = translated(() => ({ THIRD_PARTY: tr("fulfilment.carrierFarmoraDirectory"), SUPPLIER: tr("fulfilment.suppliersOwnVehicle"), BUYER: tr("fulfilment.buyerCollects") }));
export const PLAN_LABEL: Record<PlanStatus, string> = translated(() => ({ PENDING_CONFIRMATION: tr("fulfilment.waitingForConfirmation"), REVISION_REQUESTED: tr("fulfilment.changesRequested"), CONFIRMED: tr("common.confirmed") }));
export const SHIPMENT_LABEL: Record<ShipmentStatus, string> = translated(() => ({ PLANNED: tr("fulfilment.notDeparted"), DEPARTED: tr("common.onTheWay"), ARRIVED: tr("fulfilment.arrived") }));
export const INCIDENT_LABEL: Record<IncidentType, string> = translated(() => ({ DELIVERY_DELAY: tr("fulfilment.delay"), VEHICLE_BREAKDOWN: tr("fulfilment.vehicleBreakdown"), CARGO_DAMAGE: tr("fulfilment.damageToGoods"), TEMPERATURE_ISSUE: tr("fulfilment.temperatureOutOfRange"), ROUTE_DISRUPTION: tr("fulfilment.routeDisruptedWeatherRoadworks"), OTHER: tr("common.other") }));
export const ACCEPTANCE_LABEL: Record<AcceptanceResult, string> = translated(() => ({ FULLY_ACCEPTED: tr("fulfilment.acceptedInFull"), PARTIALLY_ACCEPTED: tr("fulfilment.acceptedInPart"), REJECTED: tr("common.rejected") }));
export const DISCREPANCY_LABEL: Record<DiscrepancyType, string> = translated(() => ({ QUANTITY_DISCREPANCY: tr("fulfilment.shortQuantity"), PRODUCT_DISCREPANCY: tr("fulfilment.notTheProductAgreed"), QUALITY_DEFECT: tr("fulfilment.qualityBelowTheContract"), PACKAGING_DEFECT: tr("common.packaging"), DELIVERY_CONDITION_ISSUE: tr("fulfilment.damagedInTransit"), OTHER: tr("common.other") }));
export const CASE_KIND_LABEL: Record<CaseKind, string> = translated(() => ({ CONTRACT: tr("fulfilment.contractTermSheetB4"), INCIDENT: tr("fulfilment.transportIncidentB6"), ACCEPTANCE: tr("fulfilment.acceptanceDisputeB7"), SETTLEMENT: tr("fulfilment.settlementDisputeB8") }));

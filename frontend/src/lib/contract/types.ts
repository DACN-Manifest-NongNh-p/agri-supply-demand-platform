// Domain types for SRD-04 – Term Sheet & Contract Management (BRD B4, Data Spec M11).

export type PartySide = "BUYER" | "SUPPLIER";
export type ContractActor = PartySide | "COORDINATOR" | "SYSTEM";
export type TradeMechanism = "BUYER_LED_PROCUREMENT" | "SUPPLIER_LED_AUCTION" | "ORDER_MATCHING";
export type DeliveryMethod = "SUPPLIER_DELIVERY" | "BUYER_PICKUP" | "THIRD_PARTY_LOGISTICS";
export type TransportCostBearer = "SUPPLIER" | "BUYER" | "SHARED";

// E-B4-01
export type TermSheetStatus =
  | "PENDING_SUPPLIER_INPUT"
  | "PENDING_BUYER_REVIEW"
  | "REVISION_REQUESTED"
  | "CONFIRMED"
  | "CANCELLED";

// E-B4-02
export type TermSheetVersionStatus = "SUBMITTED" | "SUPERSEDED" | "CONFIRMED";

// E-B4-03
export type TermSheetReviewResult = "CONFIRMED" | "REVISION_REQUESTED";

// E-B4-04 (SRD04-D03: PENDING_REVIEW -> PARTIALLY_SIGNED -> ACTIVE)
export type ContractStatus =
  | "PENDING_REVIEW"
  | "PARTIALLY_SIGNED"
  | "ACTIVE"
  | "EXPIRED"
  | "TERMINATED"
  | "CANCELLED";

// E-B4-05
export type SigningMethod = "PLATFORM_CONFIRMATION";

// E-B4-06
export type ContractSigningStatus = "PENDING" | "SIGNED" | "REJECTED";

// E-B4-07
export type AmendmentStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "CANCELLED";

/** Immutable snapshot captured from Transaction and linked entities at B4.1 (FR-02, B4-VAL06). */
export type TransactionSnapshot = {
  transactionCode: string;
  sourceMechanism: TradeMechanism;
  sourceRef: string;
  confirmedAt: number;
  buyerName: string;
  supplierName: string;
  lotCode: string;
  crop: string;
  variety: string;
  quantity: number;
  quantityUnit: string;
  agreedPrice: number;
  priceUnit: string;
  currency: string;
  totalAmount: number;
  qualitySummary: string;
  basicDeliveryTerms: string;
};

/** One payment instalment inside additional_terms.settlement (SRD04-D01). */
export type PaymentInstalment = {
  label: string;
  percent: number;
  dueDays: number;
};

/** 8 structured groups of Additional Commercial Terms (SRD04-D01, §5.2). */
export type AdditionalTerms = {
  packaging: {
    specification: string;
    material: string;
    unitWeight: string;
    labelling: string;
  };
  storage: {
    temperature: string;
    humidityAndVentilation: string;
    preHandoverRequirement: string;
  };
  transportation: {
    deliveryLocation: string;
    deliveryFrom: string;
    deliveryTo: string;
    deliveryMethod: DeliveryMethod;
    transportCostBy: TransportCostBearer;
    vehicleAndLoading: string;
  };
  inspection: {
    method: string;
    timingAndLocation: string;
    evaluationNotes: string;
  };
  acceptance: {
    criteria: string[];
    tolerancePercent: number;
    acceptanceWindow: string;
  };
  rejection: {
    conditions: string;
    handlingProcedure: string;
  };
  settlement: {
    paymentMethod: string;
    instalments: PaymentInstalment[];
    requiredDocuments: string;
  };
  otherTerms: {
    penalties: string;
    disputeResolution: string;
    notes: string;
  };
};

export type TermSheetVersion = {
  versionId: string;
  versionNumber: number;
  transactionSnapshot: TransactionSnapshot;
  additionalTerms: AdditionalTerms;
  changeReason: string;
  status: TermSheetVersionStatus;
  submittedBy: PartySide;
  createdAt: number;
};

export type TermSheetReview = {
  reviewId: string;
  versionId: string;
  versionNumber: number;
  reviewedBy: PartySide;
  result: TermSheetReviewResult;
  comment: string;
  reviewedAt: number;
};

export type TermSheet = {
  termSheetCode: string;
  transactionCode: string;
  versionNumber: number;
  transactionSnapshot: TransactionSnapshot;
  additionalTerms: AdditionalTerms;
  status: TermSheetStatus;
  generatedAt: number;
  submittedAt?: number;
  confirmedAt?: number;
  cancelledAt?: number;
  revisionCount: number;
  latestReviewComment?: string;
  versions: TermSheetVersion[];
  reviews: TermSheetReview[];
};

export type ContractSigning = {
  signingId: string;
  partyRole: PartySide;
  signingMethod: SigningMethod;
  status: ContractSigningStatus;
  signedBy?: string;
  signedAt?: number;
  confirmedAt?: number;
  rejectionReason?: string;
};

export type ContractAmendment = {
  amendmentId: string;
  amendmentCode: string;
  proposedBy: PartySide;
  description: string;
  documentName?: string;
  status: AmendmentStatus;
  createdAt: number;
  respondedBy?: PartySide;
  respondedAt?: number;
  approvedAt?: number;
  responseNote?: string;
};

export type Contract = {
  contractCode: string;
  transactionCode: string;
  termSheetCode: string;
  termSheetVersionId: string;
  termSheetVersionNumber: number;
  contractType: string;
  effectiveDate: string;
  expiryDate: string;
  status: ContractStatus;
  displayVersion: number;
  createdAt: number;
  activatedAt?: number;
  terminatedAt?: number;
  terminationReason?: string;
  cancelledAt?: number;
  signings: Record<PartySide, ContractSigning>;
  amendments: ContractAmendment[];
};

export type SlaAlert = {
  stage: "TERM_SHEET" | "CONTRACT";
  dueAt: number;
  overdue: boolean;
  waitingFor: PartySide | "BOTH";
  label: string;
};

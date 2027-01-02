// Shapes of the supply management API (SRD-02): production plans, supply lots, the market, notices.
// They mirror farmora-backend dto/SupplyDtos.java. Numbers come as JSON numbers, dates as yyyy-mm-dd,
// instants as ISO strings.

export type PlanStatus = "ACTIVE" | "CLOSED" | "CANCELLED";
export type LotStatus = "DRAFT" | "PUBLISHED" | "PARTIALLY_RESERVED" | "FULLY_RESERVED" | "IN_TRANSACTION" | "COMPLETED" | "CANCELLED" | "EXPIRED";
export type Season = "DONG_XUAN" | "HE_THU" | "THU_DONG" | "MUA_KHO" | "MUA_MUA" | "QUANH_NAM";
export type CultivationMethod = "CONVENTIONAL" | "VIETGAP" | "GLOBALGAP" | "ORGANIC";
export type ProductionType = "OUTDOOR" | "GREENHOUSE" | "OTHER";
export type EvidenceType = "PRODUCT_IMAGE" | "HARVEST_MEDIA" | "TEST_RESULT" | "STANDARD_CERTIFICATE" | "OTHER";
export type DeliveryMethod = "SUPPLIER_DELIVERY" | "BUYER_PICKUP" | "THIRD_PARTY_LOGISTICS";
export type PackagingType = "CARTON" | "CRATE" | "BAG" | "BASKET" | "BULK" | "OTHER";
/** Field groups a lot may change in its state (SRD-02 §5.7). */
export type EditGroup =
  | "DESCRIPTION"
  | "TOTAL_QUANTITY"
  | "QUANTITY_UNIT"
  | "HARVEST_DATE"
  | "ACTUAL_HARVEST_DATE"
  | "AVAILABLE_FROM"
  | "AVAILABLE_UNTIL"
  | "EXTEND_ONLY"
  | "QUALITY"
  | "EVIDENCE_ADD"
  | "EVIDENCE_REMOVE"
  | "PRICE"
  | "DELIVERY_TERMS";

// ── Production plans ─────────────────────────────────────────────────────────

export type PlanInput = {
  productionAreaId: string;
  varietyId: number | null;
  productionYear: number | null;
  season: Season | "";
  productionStart: string;
  productionEnd: string;
  sowingDate: string;
  growthDays: number | null;
  harvestStart: string;
  harvestEnd: string;
  cultivationAreaHa: number | null;
  cultivationMethod: CultivationMethod | "";
  productionType: ProductionType | "";
  expectedQuantity: number | null;
  quantityUnit: string;
  technicalInfo: string;
  notes: string;
  yieldFactors: string;
};

export type PlanArea = {
  id: string;
  areaCode: string;
  areaName: string;
  province: string;
  ward: string;
  detailAddress: string;
  totalAreaHa: number;
  status: string;
};

export type PlanLotSummary = {
  id: string;
  lotCode: string;
  lotName: string | null;
  status: LotStatus;
  totalQuantity: number;
  quantityUnit: string;
  harvestDate: string | null;
  expectedHarvestDate: string | null;
};

export type Plan = {
  id: string;
  planCode: string;
  status: PlanStatus;
  area: PlanArea;
  productId: number;
  productName: string;
  productNameVi: string | null;
  varietyId: number;
  varietyName: string;
  productionYear: number;
  season: Season;
  productionStart: string;
  productionEnd: string;
  sowingDate: string;
  growthDays: number | null;
  harvestStart: string;
  harvestEnd: string;
  cultivationAreaHa: number;
  cultivationMethod: CultivationMethod;
  productionType: ProductionType;
  expectedQuantity: number;
  quantityUnit: string;
  technicalInfo: string | null;
  notes: string | null;
  yieldFactors: string | null;
  usable: boolean;
  unusableReason: string | null;
  lotCount: number;
  declaredQuantity: number;
  lockedFields: string[];
  lots: PlanLotSummary[];
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  cancelledAt: string | null;
};

export type PlanChange = { id: number; changes: Record<string, { from: string | null; to: string | null }>; changedBy: string; changedByName: string | null; changedAt: string };

export type Capacity = { productionAreaId: string; totalAreaHa: number; plannedHa: number; freeHa: number };

// ── Supply lots ──────────────────────────────────────────────────────────────

export type LotBasics = {
  lotName: string;
  description: string;
  additionalInfo: string;
  additionalSupply: string;
  totalQuantity: number | null;
  quantityUnit: string;
  harvestDate: string;
  expectedHarvestDate: string;
  availableFrom: string;
  availableUntil: string;
};

export type StandardInput = { standardCode: string | null; otherName: string | null; certificateEvidenceId: string | null };

export type LotQuality = {
  gradeCode: string;
  attributes: Record<string, string>;
  standards: StandardInput[];
  packagingType: PackagingType | "";
  packagingSpec: string;
  storageCondition: string;
  storageTemperature: string;
};

export type LotTerms = {
  askingPrice: number | null;
  currency: string;
  priceUnit: string;
  priceNote: string;
  deliveryProvince: string;
  deliveryWard: string;
  deliveryAddress: string;
  deliveryLocationSource: "SUGGESTION" | "MANUAL" | "";
  deliveryPlaceRef: string;
  deliveryLatitude: number | null;
  deliveryLongitude: number | null;
  deliveryMethod: DeliveryMethod | "";
  transportConditions: string;
  transitStorageConditions: string;
  partialSupplyAllowed: boolean;
  minimumOrderQuantity: number | null;
  offerValidUntil: string;
  termsDescription: string;
};

export type LotOrigin = {
  planId: string;
  planCode: string;
  season: Season;
  productionYear: number;
  productionStart: string;
  productionEnd: string;
  cultivationMethod: CultivationMethod;
  areaId: string;
  areaCode: string;
  areaName: string;
  province: string;
  ward: string;
  areaStatus: string;
  puc: string | null;
  pucVerified: boolean;
};

export type Grade = { code: string; name: string; rank: number };
export type QualityValue = { attribute: string; valueType: string; unit: string | null; required: boolean; value: string | null; declarationType: string | null };
export type LotStandard = { id: string; standardCode: string | null; name: string; otherName: string | null; certificateEvidenceId: string | null; declarationType: string };
export type Evidence = { id: string; evidenceType: EvidenceType; fileName: string; contentType: string; sizeBytes: number; description: string | null; uploadedAt: string; removable: boolean };

export type Terms = {
  askingPrice: number | null;
  currency: string | null;
  priceUnit: string | null;
  priceNote: string | null;
  deliveryProvince: string | null;
  deliveryWard: string | null;
  deliveryAddress: string | null;
  deliveryLocationSource: "SUGGESTION" | "MANUAL" | null;
  deliveryPlaceRef: string | null;
  deliveryLatitude: number | null;
  deliveryLongitude: number | null;
  deliveryZoneCode: string | null;
  deliveryZoneName: string | null;
  deliveryMethod: DeliveryMethod | null;
  transportConditions: string | null;
  transitStorageConditions: string | null;
  partialSupplyAllowed: boolean;
  offerValidUntil: string | null;
  termsDescription: string | null;
};

export type Lot = {
  id: string;
  lotCode: string;
  status: LotStatus;
  origin: LotOrigin;
  productId: number;
  productName: string;
  productNameVi: string | null;
  varietyId: number;
  varietyName: string;
  lotName: string | null;
  description: string | null;
  additionalInfo: string | null;
  additionalSupply: string | null;
  harvestDate: string | null;
  expectedHarvestDate: string | null;
  availableFrom: string | null;
  availableUntil: string | null;
  totalQuantity: number;
  availableQuantity: number;
  reservedQuantity: number;
  inTransactionQuantity: number;
  quantityUnit: string;
  minimumOrderQuantity: number | null;
  grade: Grade | null;
  quality: QualityValue[];
  standards: LotStandard[];
  packagingType: PackagingType | null;
  packagingSpec: string | null;
  storageCondition: string | null;
  storageTemperature: string | null;
  evidence: Evidence[];
  terms: Terms | null;
  accuracyConfirmedAt: string | null;
  overPlanReason: string | null;
  currentVersion: number;
  publishedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  offering: boolean;
  hiddenReason: string | null;
  editable: EditGroup[];
  createdAt: string;
  updatedAt: string;
};

export type LotSummary = {
  id: string;
  lotCode: string;
  lotName: string | null;
  status: LotStatus;
  planCode: string;
  areaName: string | null;
  productName: string;
  productNameVi: string | null;
  varietyName: string;
  gradeName: string | null;
  totalQuantity: number;
  availableQuantity: number;
  reservedQuantity: number;
  inTransactionQuantity: number;
  quantityUnit: string;
  availableFrom: string | null;
  availableUntil: string | null;
  askingPrice: number | null;
  offering: boolean;
  hiddenReason: string | null;
  publishedAt: string | null;
  updatedAt: string;
  /** The first photo of the produce. */
  imageEvidenceId: string | null;
};

export type OverPlan = { expectedQuantity: number; declaredQuantity: number; toleranceQuantity: number; excessQuantity: number; quantityUnit: string };
export type PublishCheck = { publishable: boolean; errors: Record<string, string>; overPlan: OverPlan | null };
export type LotVersion = { versionNumber: number; snapshot: Lot; changeReason: string | null; createdBy: string; createdByName: string | null; createdAt: string };
export type QuantityEvent = {
  id: number;
  operation: "PUBLISH" | "TOTAL_CHANGED" | "RESERVE" | "RELEASE" | "COMMIT" | "CANCEL_TRANSACTION" | "COMPLETE";
  quantity: number;
  sourceType: string | null;
  sourceRef: string | null;
  availableAfter: number;
  reservedAfter: number;
  inTransactionAfter: number;
  statusAfter: LotStatus;
  createdAt: string;
};

// ── Market ───────────────────────────────────────────────────────────────────

export type MarketFilter = {
  productId?: number;
  varietyId?: number;
  province?: string;
  zone?: string;
  minQuantityKg?: number;
  maxGradeRank?: number;
  standard?: string;
  pucVerified?: boolean;
  availableFrom?: string;
  availableTo?: string;
  priceMin?: number;
  priceMax?: number;
  deliveryMethod?: DeliveryMethod;
  originChecked?: boolean;
  /** Produce, variety, seller or lot code; accents optional. */
  q?: string;
  sort?: "newest" | "price" | "ready" | "quantity";
  page?: number;
  size?: number;
};

export type MarketLotCard = {
  lotCode: string;
  productId: number;
  productName: string;
  productNameVi: string | null;
  varietyName: string;
  gradeCode: string | null;
  gradeName: string | null;
  gradeRank: number | null;
  province: string | null;
  zoneCode: string | null;
  zoneName: string | null;
  availableQuantity: number;
  quantityUnit: string;
  availableFrom: string;
  availableUntil: string;
  askingPrice: number | null;
  currency: string | null;
  priceUnit: string | null;
  deliveryMethod: DeliveryMethod | null;
  pucVerified: boolean;
  standards: string[];
  supplierId: string;
  supplierName: string | null;
  imageEvidenceId: string | null;
  publishedAt: string;
  originChecked: boolean;
  /** Set only on the viewer's own lots. */
  ownLotId: string | null;
  minimumOrderQuantity: number | null;
  /** The growing area code, only when verified. */
  puc: string | null;
};

export type MarketPage = { items: MarketLotCard[]; page: number; size: number; total: number };

export type MarketLotDetail = {
  card: MarketLotCard;
  lotName: string | null;
  description: string | null;
  additionalInfo: string | null;
  harvestDate: string | null;
  expectedHarvestDate: string | null;
  minimumOrderQuantity: number | null;
  areaCode: string;
  areaName: string | null;
  ward: string | null;
  planCode: string;
  season: Season;
  cultivationMethod: CultivationMethod;
  puc: string | null;
  quality: QualityValue[];
  standards: LotStandard[];
  packagingType: PackagingType | null;
  packagingSpec: string | null;
  storageCondition: string | null;
  storageTemperature: string | null;
  evidence: Evidence[];
  terms: Terms | null;
  version: number;
  disclaimer: string;
  /** The scheduled or running auction of the lot. */
  auctionCode: string | null;
};

export type ServerNotification = { id: number; title: string; body: string | null; link: string | null; createdAt: string; readAt: string | null };

// ── Shared catalog (GET /api/public/catalog) ─────────────────────────────────

export type CatalogUnit = { code: string; name: string; symbol: string; category: string; conversionFactor: number; decimalPrecision: number; baseUnit: boolean };
export type CatalogVariety = { id: number; crop: string; name: string; originRegion: string | null; typicalGrowthDays: number | null };
export type CatalogGrade = { crop: string; code: string; name: string; rank: number; defectTolerancePercent: number | null };
export type CatalogAttribute = { crop: string; name: string; valueType: string; unit: string | null; min: number | null; max: number | null; required: boolean; evaluationMethod: string | null };
export type CatalogStandard = { code: string; name: string; issuingAuthority: string | null; scope: string; requiresCertificate: boolean; validityMonths: number | null; crops: string[] };
export type CatalogZone = { code: string; name: string; regionGroup: string; provinces: string; allowedDestinations: string[]; transitLeadTimeHours: number | null; crops: string[] };
export type Catalog = {
  units: CatalogUnit[];
  varieties: CatalogVariety[];
  grades: CatalogGrade[];
  qualityAttributes: CatalogAttribute[];
  standards: CatalogStandard[];
  zones: CatalogZone[];
};

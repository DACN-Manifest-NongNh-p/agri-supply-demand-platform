package com.agrisupply.platform.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import com.fasterxml.jackson.databind.JsonNode;

/** Requests and views of supply management (SRD-02): production plans and supply lots. Codes travel as names. */
public final class SupplyDtos {

    private SupplyDtos() {
    }

    // ── Production plans (SRD02-F01, F02) ─────────────────────────────────

    /** quantityUnit is a measurement_unit code of the weight group (KG, TA, TAN). */
    public record PlanRequest(UUID productionAreaId, Long varietyId, Integer productionYear, String season,
                              LocalDate productionStart, LocalDate productionEnd, LocalDate sowingDate, Integer growthDays,
                              LocalDate harvestStart, LocalDate harvestEnd, BigDecimal cultivationAreaHa,
                              String cultivationMethod, String productionType, BigDecimal expectedQuantity,
                              String quantityUnit, String technicalInfo, String notes, String yieldFactors) {
    }

    public record PlanAreaView(UUID id, String areaCode, String areaName, String province, String ward,
                               String detailAddress, BigDecimal totalAreaHa, String status) {
    }

    public record PlanLotSummary(UUID id, String lotCode, String lotName, String status, BigDecimal totalQuantity,
                                 String quantityUnit, LocalDate harvestDate, LocalDate expectedHarvestDate) {
    }

    /**
     * usable: lots can be created from the plan now (SRD02-D03); otherwise unusableReason says why.
     * declaredQuantity: the lots' total quantity (not cancelled or expired) in the plan's unit.
     * lockedFields: fields that cannot change because the plan has lots (SRD02-D02).
     */
    public record PlanView(UUID id, String planCode, String status, PlanAreaView area, long productId, String productName,
                           String productNameVi, long varietyId, String varietyName, int productionYear, String season,
                           LocalDate productionStart, LocalDate productionEnd, LocalDate sowingDate, Integer growthDays,
                           LocalDate harvestStart, LocalDate harvestEnd, BigDecimal cultivationAreaHa,
                           String cultivationMethod, String productionType, BigDecimal expectedQuantity,
                           String quantityUnit, String technicalInfo, String notes, String yieldFactors, boolean usable,
                           String unusableReason, int lotCount, BigDecimal declaredQuantity, List<String> lockedFields,
                           List<PlanLotSummary> lots, Instant createdAt, Instant updatedAt, Instant closedAt,
                           Instant cancelledAt) {
    }

    public record PlanChangeView(long id, JsonNode changes, String changedBy, String changedByName, Instant changedAt) {
    }

    /** Area free for a plan over a production period (SRD02-D05). */
    public record CapacityView(UUID productionAreaId, BigDecimal totalAreaHa, BigDecimal plannedHa, BigDecimal freeHa) {
    }

    // ── Supply lots (SRD02-F03 → F07) ─────────────────────────────────────

    /** SRD02-FR-19. quantityUnit: a weight unit code. */
    public record LotBasics(String lotName, String description, String additionalInfo, String additionalSupply,
                            BigDecimal totalQuantity, String quantityUnit, LocalDate harvestDate,
                            LocalDate expectedHarvestDate, LocalDate availableFrom, LocalDate availableUntil) {
    }

    /** One standard: a catalog code, or otherName for a standard outside the catalog; with its certificate. */
    public record StandardRequest(String standardCode, String otherName, UUID certificateEvidenceId) {
    }

    /** SRD02-FR-23 → FR-27. attributes: quality attribute name → declared value. */
    public record LotQuality(String gradeCode, Map<String, String> attributes, List<StandardRequest> standards,
                             String packagingType, String packagingSpec, String storageCondition,
                             String storageTemperature) {
    }

    /** SRD02-FR-31 → FR-33. currency, priceUnit: unit codes (VND, VND_PER_KG). */
    public record LotTerms(BigDecimal askingPrice, String currency, String priceUnit, String priceNote,
                           String deliveryProvince, String deliveryWard, String deliveryAddress,
                           String deliveryLocationSource, String deliveryPlaceRef, BigDecimal deliveryLatitude,
                           BigDecimal deliveryLongitude, String deliveryMethod, String transportConditions,
                           String transitStorageConditions, Boolean partialSupplyAllowed,
                           BigDecimal minimumOrderQuantity, LocalDate offerValidUntil, String termsDescription) {
    }

    /** A draft from one of the supplier's plans, or from a plan made on the spot: exactly one of the two. */
    public record LotCreateRequest(UUID productionPlanId, QuickPlan quickPlan, LotBasics basics) {
    }

    /** What a supplier without a plan says; the plan's season, dates and yield come from the lot (SUP-05). */
    public record QuickPlan(UUID productionAreaId, Long varietyId, BigDecimal cultivationAreaHa) {
    }

    /** Saves a draft part by part (SRD02-FR-22): a null section is left as it is. */
    public record LotDraftRequest(LotBasics basics, LotQuality quality, LotTerms terms) {
    }

    /**
     * Change of a published lot (SRD02-FR-39, FR-40). A null section is left as it is; a section that is sent is
     * compared with the lot and only the groups open in the lot's state may differ. confirmAccuracy is needed when
     * quality changes; overPlanReason when a larger quantity takes the plan's lots above its expected quantity.
     */
    public record LotRevisionRequest(LotBasics basics, LotQuality quality, LotTerms terms, String reason,
                                     Boolean confirmAccuracy, String overPlanReason) {
    }

    public record PublishRequest(String overPlanReason) {
    }

    public record ExtendRequest(LocalDate availableUntil, String reason) {
    }

    public record CancelRequest(String reason) {
    }

    public record LotOriginView(UUID planId, String planCode, String season, int productionYear,
                                LocalDate productionStart, LocalDate productionEnd, String cultivationMethod,
                                UUID areaId, String areaCode, String areaName, String province, String ward,
                                String areaStatus, String puc, boolean pucVerified) {
    }

    public record GradeView(String code, String name, int rank) {
    }

    public record QualityValueView(String attribute, String valueType, String unit, boolean required, String value,
                                   String declarationType) {
    }

    public record StandardView(UUID id, String standardCode, String name, String otherName, UUID certificateEvidenceId,
                               String declarationType) {
    }

    /** removable: the file has not been part of a published version yet. */
    public record EvidenceView(UUID id, String evidenceType, String fileName, String contentType, long sizeBytes,
                               String description, Instant uploadedAt, boolean removable) {
    }

    public record TermsView(BigDecimal askingPrice, String currency, String priceUnit, String priceNote,
                            String deliveryProvince, String deliveryWard, String deliveryAddress,
                            String deliveryLocationSource, String deliveryPlaceRef, BigDecimal deliveryLatitude,
                            BigDecimal deliveryLongitude, String deliveryZoneCode, String deliveryZoneName,
                            String deliveryMethod, String transportConditions, String transitStorageConditions,
                            boolean partialSupplyAllowed, LocalDate offerValidUntil, String termsDescription) {
    }

    /**
     * The supplier's view of a lot. offering: shows in search and takes reservations (SRD-02 §5.6); hiddenReason
     * says why a published lot does not. editable: field groups open now (§5.7).
     */
    public record LotView(UUID id, String lotCode, String status, LotOriginView origin, long productId,
                          String productName, String productNameVi, long varietyId, String varietyName, String lotName,
                          String description, String additionalInfo, String additionalSupply, LocalDate harvestDate,
                          LocalDate expectedHarvestDate, LocalDate availableFrom, LocalDate availableUntil,
                          BigDecimal totalQuantity, BigDecimal availableQuantity, BigDecimal reservedQuantity,
                          BigDecimal inTransactionQuantity, String quantityUnit, BigDecimal minimumOrderQuantity,
                          GradeView grade, List<QualityValueView> quality, List<StandardView> standards,
                          String packagingType, String packagingSpec, String storageCondition,
                          String storageTemperature, List<EvidenceView> evidence, TermsView terms,
                          Instant accuracyConfirmedAt, String overPlanReason, int currentVersion, Instant publishedAt,
                          Instant cancelledAt, String cancelReason, boolean offering, String hiddenReason,
                          Set<String> editable, Instant createdAt, Instant updatedAt) {
    }

    /** Lot list row. */
    public record LotSummary(UUID id, String lotCode, String lotName, String status, String planCode, String areaName,
                             String productName, String productNameVi, String varietyName, String gradeName,
                             BigDecimal totalQuantity, BigDecimal availableQuantity, BigDecimal reservedQuantity,
                             BigDecimal inTransactionQuantity, String quantityUnit, LocalDate availableFrom,
                             LocalDate availableUntil, BigDecimal askingPrice, boolean offering, String hiddenReason,
                             Instant publishedAt, Instant updatedAt, UUID imageEvidenceId) {
    }

    /** The plan's expected quantity against its lots (SRD02-D12), in the plan's unit. */
    public record OverPlanView(BigDecimal expectedQuantity, BigDecimal declaredQuantity, BigDecimal toleranceQuantity,
                               BigDecimal excessQuantity, String quantityUnit) {
    }

    /** Every problem that stops publication, by field, and the over-plan warning (SRD02-FR-35, FR-36). */
    public record PublishCheckView(boolean publishable, Map<String, String> errors, OverPlanView overPlan) {
    }

    public record VersionView(int versionNumber, JsonNode snapshot, String changeReason, String createdBy,
                              String createdByName, Instant createdAt) {
    }

    public record QuantityEventView(long id, String operation, BigDecimal quantity, String sourceType, String sourceRef,
                                    BigDecimal availableAfter, BigDecimal reservedAfter, BigDecimal inTransactionAfter,
                                    String statusAfter, Instant createdAt) {
    }

    // ── Market (SRD02-F09) ────────────────────────────────────────────────

    /** Search filters; every one is optional and they combine (SRD02-FR-53). */
    public record MarketFilter(Long productId, Long varietyId, String province, String zone, BigDecimal minQuantityKg,
                               Integer maxGradeRank, String standard, Boolean pucVerified, LocalDate availableFrom,
                               LocalDate availableTo, BigDecimal priceMin, BigDecimal priceMax, String deliveryMethod,
                               String sort, int page, int size, Boolean originChecked, String search) {
    }

    public record MarketLotCard(String lotCode, long productId, String productName, String productNameVi,
                                String varietyName, String gradeCode, String gradeName, Integer gradeRank,
                                String province, String zoneCode, String zoneName, BigDecimal availableQuantity,
                                String quantityUnit, LocalDate availableFrom, LocalDate availableUntil,
                                BigDecimal askingPrice, String currency, String priceUnit, String deliveryMethod,
                                boolean pucVerified, List<String> standards, String supplierName, String supplierId,
                                UUID imageEvidenceId, Instant publishedAt, boolean originChecked, UUID ownLotId,
                                BigDecimal minimumOrderQuantity, String puc) {
    }

    public record MarketPage(List<MarketLotCard> items, int page, int size, long total) {
    }

    /**
     * What a buyer sees of a lot: the current version, available quantity only (SRD02-FR-56). Quality and
     * standards are self-declared; disclaimer is shown with them (FR-55). auctionCode: the scheduled or running
     * auction of the lot, or null.
     */
    public record MarketLotDetail(MarketLotCard card, String lotName, String description, String additionalInfo,
                                  LocalDate harvestDate, LocalDate expectedHarvestDate, BigDecimal minimumOrderQuantity,
                                  String areaCode, String areaName, String ward, String planCode, String season,
                                  String cultivationMethod, String puc, List<QualityValueView> quality,
                                  List<StandardView> standards, String packagingType, String packagingSpec,
                                  String storageCondition, String storageTemperature, List<EvidenceView> evidence,
                                  TermsView terms, int version, String disclaimer, String auctionCode) {
    }

    // ── Notifications (SRD02-FR-50) ───────────────────────────────────────

    public record NotificationView(long id, String title, String body, String link, Instant createdAt, Instant readAt) {
    }
}

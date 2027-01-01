package com.agrisupply.platform.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Request and response bodies of entity verification (SRD-01). Value sets are in VerificationTypes. */
public final class VerificationDtos {

    private VerificationDtos() {
    }

    // ── Shared ─────────────────────────────────────────────────────────────

    /**
     * Where a request stands. resubmitAvailableAt is set while a REJECTED profile must wait before a new round;
     * note is the latest request for more information or rejection reason.
     */
    public record ReviewView(String status, int reviewRound, Instant submittedAt, String assignedCoordinatorId,
                             String assignedCoordinatorName, Instant assignedAt, Instant verifiedAt, String note,
                             Instant resubmitAvailableAt) {
    }

    public record DocumentView(UUID id, String documentType, String fileName, String contentType, long sizeBytes,
                               String description, Instant uploadedAt, String status, String reviewNote, Instant reviewedAt,
                               Map<String, String> details) {
    }

    /** A document typed in by its owner: the fields DocumentFields lists for its type. */
    public record DeclaredDocumentRequest(String documentType, Map<String, String> fields) {
    }

    /** One coordinator decision. stage is IDENTITY, AREA, BUSINESS or REPRESENTATIVE; result is the decision or stage result. */
    public record DecisionView(UUID id, int reviewRound, String stage, String result, String note,
                               List<String> requestedDocumentTypes, String coordinatorId, String coordinatorName,
                               Instant decidedAt, boolean fieldInspected, String inspectionResult, boolean pucChecked,
                               boolean locationConfirmed, List<UUID> documentIds) {
    }

    public record EventView(String eventType, int reviewRound, String actorRole, String actorName, String detail, Instant at) {
    }

    // ── Supplier identity ──────────────────────────────────────────────────

    /** Saved as a draft; required fields are checked on submit. */
    public record SupplierProfileRequest(String supplierType, String legalName, String address, String contactName,
                                         String contactPhone, String contactEmail, String representative, String taxCode,
                                         String businessRegNo, String identityDocNo) {
    }

    public record SupplierProfileView(String userId, boolean created, String supplierType, String legalName, String address,
                                      String contactName, String contactPhone, String contactEmail, String representative,
                                      String taxCode, String businessRegNo, String identityDocNo, ReviewView review,
                                      List<String> requiredDocumentTypes, List<DocumentView> documents,
                                      List<DecisionView> decisions, List<EventView> history) {
    }

    /**
     * The identity and a production area, sent together as one profile. newProfile starts profile x + 1; otherwise the
     * latest profile is edited. identity is left out when the saved draft is what should be checked.
     */
    public record VerificationSubmitRequest(UUID areaId, Boolean consent, String profileName, Boolean newProfile,
                                            SupplierProfileRequest identity) {
    }

    public record VerificationSubmitView(SupplierProfileView profile, AreaView area) {
    }

    // ── Production areas ───────────────────────────────────────────────────

    public record CropRequest(Long varietyId, BigDecimal cultivationAreaHa, String cultivationMethod, String season,
                              LocalDate plantingDate, LocalDate harvestDate, BigDecimal expectedYieldKg) {
    }

    /**
     * locationSource SUGGESTION needs the coordinates of the picked suggestion (placeRef, latitude, longitude);
     * MANUAL takes the typed address only, and a coordinator confirms the location.
     */
    public record AreaRequest(String areaName, String province, String ward, String detailAddress, String locationSource,
                              String placeRef, BigDecimal latitude, BigDecimal longitude, BigDecimal totalAreaHa,
                              String ownershipType, String puc, List<CropRequest> crops) {
    }

    public record CropView(int cropNo, long varietyId, String productName, String productNameVi, String varietyName,
                           BigDecimal cultivationAreaHa, String cultivationMethod, String season, LocalDate plantingDate,
                           LocalDate harvestDate, BigDecimal expectedYieldKg) {
    }

    public record InspectionView(boolean requested, Instant requestedAt, String result, Instant recordedAt) {
    }

    public record AreaView(UUID id, String areaCode, String supplierId, String areaName, String province, String ward,
                           String detailAddress, String locationSource, String placeRef, BigDecimal latitude,
                           BigDecimal longitude, BigDecimal totalAreaHa, String ownershipType, String puc,
                           boolean pucVerified, boolean locationConfirmed, InspectionView inspection, ReviewView review,
                           List<CropView> crops, List<String> requiredDocumentTypes, List<DocumentView> documents,
                           List<DecisionView> decisions, List<EventView> history) {
    }

    // ── Buyer ──────────────────────────────────────────────────────────────

    public record BuyerProfileRequest(String businessName, String businessType, String businessRegNo, String taxCode,
                                      String industry, String businessDescription, String website, String businessEmail,
                                      String businessPhone, String country, String province, String ward,
                                      String streetAddress, String addressPlaceRef, String repName, String repPosition,
                                      String repEmail, String repPhone, String repType, String expectedPurchaseVolume,
                                      String procurementFrequency, List<Long> procurementProductIds,
                                      List<String> preferredProvinces) {
    }

    /** currentStage is the check a coordinator works on while UNDER_REVIEW: BUSINESS, then REPRESENTATIVE. */
    public record BuyerProfileView(String userId, boolean created, String businessName, String businessType,
                                   String businessRegNo, String taxCode, String industry, String businessDescription,
                                   String website, String businessEmail, String businessPhone, String country,
                                   String province, String ward, String streetAddress, String addressPlaceRef,
                                   String repName, String repPosition, String repEmail, String repPhone, String repType,
                                   LocalDate authorizationExpiryDate, String expectedPurchaseVolume,
                                   String procurementFrequency, List<Long> procurementProductIds,
                                   List<String> preferredProvinces, ReviewView review, String currentStage,
                                   List<String> requiredDocumentTypes, List<DocumentView> documents,
                                   List<DecisionView> decisions, List<EventView> history) {
    }

    /** profile is left out when the saved draft is what should be checked; see VerificationSubmitRequest. */
    public record BuyerSubmitRequest(Boolean consent, String profileName, Boolean newProfile, BuyerProfileRequest profile) {
    }

    // ── Verification profiles ──────────────────────────────────────────────

    /** The data as submitted: supplier with area (or none), or buyer. area.crops is null when the crops do not change. */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ProfileData(SupplierProfileRequest supplier, AreaRequest area, BuyerProfileRequest buyer, List<UUID> documentIds) {
    }

    /** One submission, for its owner. version is x.y: profile x, edit y. */
    public record OwnProfileView(UUID id, String name, String version, String status, Instant submittedAt, Instant decidedAt,
                                 String note, Instant resubmitAvailableAt, UUID areaId, ProfileData data) {
    }

    /** role is SUPPLIER or BUYER; waitingHours is 0 once decided. */
    public record ProfileItem(UUID id, String role, String name, String version, String ownerId, String ownerName,
                              String status, Instant submittedAt, long waitingHours, boolean overdue) {
    }

    public record ProfileReview(UUID id, String name, String version, String status, String note, String reviewerName,
                                Instant decidedAt) {
    }

    /** history holds every decided submission of the owner, newest decision first. */
    public record ProfileDetail(ProfileItem profile, SupplierProfileRequest supplier, AreaRequest area,
                                BuyerProfileRequest buyer, List<DocumentView> documents, List<ProfileReview> history) {
    }

    /** decision is VERIFIED, NEEDS_ADDITIONAL_INFORMATION or REJECTED; note is required for the last two. */
    public record ProfileDecisionRequest(String decision, String note) {
    }

    // ── Gating (SRD01-F07) ─────────────────────────────────────────────────

    /** code is stable for the frontend; step names the screen that completes it. */
    public record Blocker(String code, String message, String step) {
    }

    public record SupplierProgress(String identityStatus, int areasDeclared, int areasVerified) {
    }

    public record BuyerProgress(String status, String currentStage) {
    }

    /** canSell: supplier may offer supply; canCommit: buyer may create commitments (SRD01-FR-41, FR-43). */
    public record VerificationSummary(String role, SupplierProgress supplier, BuyerProgress buyer, boolean canSell, boolean canCommit,
                                      List<Blocker> blockers) {
    }

    // ── Address suggestions (SRD01-D09) ────────────────────────────────────

    /** available is false when the map service is not configured or did not answer: enter the address by hand. */
    public record AddressSuggestions(boolean available, List<AddressSuggestion> suggestions) {
    }

    public record AddressSuggestion(String placeRef, String description, String mainText, String secondaryText) {
    }

    public record PlaceDetail(String placeRef, String formattedAddress, String province, String ward,
                              BigDecimal latitude, BigDecimal longitude) {
    }
}

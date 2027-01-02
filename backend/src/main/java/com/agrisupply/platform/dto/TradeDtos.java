package com.agrisupply.platform.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Confirmed trades seen by one of their two sides (BUY-08, SUP-10). */
public final class TradeDtos {

    private TradeDtos() {
    }

    /**
     * side is the caller's side; turn says who has to act on the term sheet or contract (ME, OTHER, BOTH) and is null once the
     * contract is active. counterpartProvince of a supplier is the province the lot was grown in.
     */
    public record TradeSummary(String code, String sourceMechanism, String sourceCode, String side, String counterpartName,
                               String counterpartId,
                               String counterpartProvince, String lotCode, String productName, String productNameVi,
                               String varietyName, BigDecimal quantity, String quantityUnit, BigDecimal agreedPrice,
                               String priceUnit, BigDecimal totalAmount, String step, String termSheetStatus,
                               String contractStatus, String mySigning, String otherSigning, String turn, Instant dueAt,
                               boolean overdue, Instant confirmedAt, Instant contractCreatedAt, String contractCode) {
    }

    public record TradePage(List<TradeSummary> items, int page, int size, long total) {
    }

    /** phone and email are given only while the contract is active. */
    public record PartyView(String name, String province, boolean verified, String phone, String email) {
    }

    /** actor is null for what the platform itself did. */
    public record TradeEventView(String type, String actor, Instant at, String note) {
    }

    public record TradeDetail(TradeSummary summary, String qualityTerms, String deliveryTerms, String additionalTerms,
                              boolean originChecked, String buyerName, String supplierName, PartyView counterpart,
                              int termSheetVersion, String contractCode, Instant activatedAt, List<TradeEventView> events) {
    }

    // Additional commercial terms of a term sheet (BUY-09, SUP-11), stored as JSON with each version.

    public record Packaging(String specification, String material, String unitWeight, String labelling) {
    }

    public record Storage(String temperature, String humidityAndVentilation, String preHandoverRequirement) {
    }

    public record Transportation(String deliveryLocation, LocalDate deliveryFrom, LocalDate deliveryTo,
                                 String deliveryMethod, String transportCostBy, String vehicleAndLoading) {
    }

    public record Inspection(String method, String timingAndLocation, String evaluationNotes) {
    }

    public record Acceptance(List<String> criteria, BigDecimal tolerancePercent, String acceptanceWindow) {
    }

    public record Rejection(String conditions, String handlingProcedure) {
    }

    public record Instalment(String label, BigDecimal percent, Integer dueDays) {
    }

    public record SettlementTerms(String paymentMethod, List<Instalment> instalments, String requiredDocuments) {
    }

    public record OtherTerms(String penalties, String disputeResolution, String notes) {
    }

    public record AdditionalTerms(Packaging packaging, Storage storage, Transportation transportation, Inspection inspection,
                                  Acceptance acceptance, Rejection rejection, SettlementTerms settlement, OtherTerms otherTerms) {
    }

    /** What the order fixed; it cannot be edited with the terms. */
    public record TransactionSnapshot(String transactionCode, String sourceMechanism, String sourceRef, Instant confirmedAt,
                                      String buyerName, String supplierName, String lotCode, String crop, String variety,
                                      BigDecimal quantity, String quantityUnit, BigDecimal agreedPrice, String priceUnit,
                                      String currency, BigDecimal totalAmount, String qualitySummary,
                                      String basicDeliveryTerms) {
    }

    /** terms is null for the buyer until the supplier has sent a first version. */
    public record TermSheetView(String code, String status, int currentVersion, TransactionSnapshot transaction,
                                AdditionalTerms terms, String lastComment, int revisionRounds, Instant dueAt, boolean overdue,
                                Instant submittedAt, Instant confirmedAt) {
    }

    public record TermSheetVersionView(int versionNo, String status, AdditionalTerms terms, String changeReason,
                                       Instant submittedAt, String reviewResult, String reviewComment, Instant reviewedAt) {
    }

    /** changeReason says what is different from the version the buyer asked to change. */
    public record SubmitTermSheetRequest(String changeReason) {
    }

    public record CommentRequest(String comment) {
    }

    public record ReasonRequest(String reason) {
    }

    /** phone and email are given only while the contract is active. */
    public record ContractPartyView(String role, String name, String representative, String position, String taxCode,
                                    String address, String phone, String email, String signing, Instant signedAt) {
    }

    public record ContractView(String code, String status, LocalDate effectiveDate, LocalDate expiryDate, Instant createdAt,
                               Instant activatedAt, TransactionSnapshot transaction, AdditionalTerms terms, int termSheetVersion,
                               List<ContractPartyView> parties, Instant dueAt, boolean overdue) {
    }

    public record AmendmentRequest(String description) {
    }

    /** proposedBy is BUYER or SUPPLIER. */
    public record AmendmentView(UUID id, String code, String description, String status, String proposedBy,
                                Instant createdAt, Instant approvedAt) {
    }
}

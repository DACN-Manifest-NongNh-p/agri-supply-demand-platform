package com.agrisupply.platform.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Request and response bodies of buyer-led procurement (SRD03 B3.1): demands, proposals, negotiation, award. */
public final class ProcurementDtos {

    private ProcurementDtos() {
    }

    // ── Requests ────────────────────────────────────────────────────────────

    /** A demand draft: one product line (demand_item no. 1) and the delivery and commercial terms. */
    public record DemandRequest(Long productId, Long varietyId, String productDescription, BigDecimal quantity, String grade,
                                String qualityNotes, LocalDate deliveryFrom, LocalDate deliveryTo, String deliveryLocation,
                                BigDecimal budget, String commercialTerms, List<String> certifications,
                                String additionalRequirements) {
    }

    public record CriterionInput(String type, BigDecimal weight, String description) {
    }

    /** What publishing adds (B3.1.2); scope RESTRICTED names the provinces in regions. */
    public record PublishRequest(String title, String description, String scope, List<String> regions,
                                 Instant submissionDeadline, List<CriterionInput> criteria) {
    }

    public record ReasonRequest(String reason) {
    }

    public record ReopenRequest(Instant submissionDeadline, String reason) {
    }

    /** A negotiation round: at least one of price, quantity or terms. */
    public record TermsRequest(BigDecimal price, BigDecimal quantity, String terms, String note) {
    }

    /** ACCEPT / REJECT a round, CONFIRM / DECLINE an award (a reason is needed to decline). */
    public record AnswerRequest(String answer, String reason) {
    }

    public record AwardRequest(List<String> proposalCodes) {
    }

    public record ProposalRequest(UUID lotId, BigDecimal quantity, BigDecimal price, LocalDate deliveryDate,
                                  String deliveryMethod, String terms) {
    }

    // ── Views ───────────────────────────────────────────────────────────────

    public record CriterionView(String type, BigDecimal weight, String description) {
    }

    public record DemandView(UUID id, String code, String buyerId, String buyerName, String title, String description,
                             long productId, String productName, String productNameVi, Long varietyId, String varietyName,
                             String productDescription, BigDecimal quantity, String unit, String grade, String qualityNotes,
                             LocalDate deliveryFrom, LocalDate deliveryTo, String deliveryLocation, BigDecimal budget,
                             String commercialTerms, List<String> certifications, String additionalRequirements,
                             String scope, List<String> regions, Instant submissionDeadline, List<CriterionView> criteria,
                             String status, Instant createdAt, Instant publishedAt, Instant closedAt, String closeReason,
                             String cancelReason, int proposalCount) {

        /** What a supplier reads: the buyer's budget is its own business. */
        public DemandView withoutBudget() {
            return new DemandView(id, code, buyerId, buyerName, title, description, productId, productName, productNameVi, varietyId,
                    varietyName, productDescription, quantity, unit, grade, qualityNotes, deliveryFrom, deliveryTo, deliveryLocation, null,
                    commercialTerms, certifications, additionalRequirements, scope, regions, submissionDeadline, criteria, status,
                    createdAt, publishedAt, closedAt, closeReason, cancelReason, proposalCount);
        }
    }

    public record RoundView(int round, String by, BigDecimal price, BigDecimal quantity, String terms, String note,
                            String status, Instant at, Instant respondedAt) {
    }

    public record AllocationView(UUID id, String demandCode, String proposalCode, String supplierId, String supplierName,
                                 String lotCode, BigDecimal quantity, BigDecimal price, String terms, boolean negotiated,
                                 String status, Instant createdAt, Instant deadline, Instant respondedAt,
                                 String declineReason, String transactionCode) {
    }

    public record EvidenceView(String type, String fileName) {
    }

    public record ProposalView(String code, String demandCode, String supplierId, String supplierName, UUID lotId,
                               String lotCode, String lotGrade, String qualityDeclaration, BigDecimal quantity,
                               BigDecimal unitPrice, String qualityDescription, LocalDate deliveryDate,
                               String deliveryLocation, String deliveryMethod, String additionalTerms, String status,
                               Instant submittedAt, Instant withdrawnAt, String invalidReason, List<RoundView> rounds,
                               BigDecimal agreedPrice, BigDecimal agreedQuantity, String agreedTerms,
                               List<EvidenceView> evidence, AllocationView award, boolean originChecked) {
    }

    /** A demand with what the caller may see of its proposals and award. */
    public record DemandDetail(DemandView demand, List<ProposalView> proposals, List<AllocationView> allocations) {
    }

    /** Everything of B3.1 one user sees, in one call: the buyer's demands with their proposals and allocations, or
     *  the demands a supplier may answer with its own proposals and allocations. */
    public record ProcurementBundle(List<DemandView> demands, List<ProposalView> proposals, List<AllocationView> allocations) {
    }
}

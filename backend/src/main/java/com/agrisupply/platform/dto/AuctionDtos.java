package com.agrisupply.platform.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Request and response bodies of the supplier-led auction (SRD03 B3.2). */
public final class AuctionDtos {

    private AuctionDtos() {
    }

    // ── Requests ────────────────────────────────────────────────────────────

    /** An auction draft on one of the supplier's own lots (B3.2.1). */
    public record AuctionRequest(UUID lotId, String name, String description, BigDecimal quantity, BigDecimal minimumBidQuantity,
                                 BigDecimal startingPrice, Instant startAt, Instant endAt, String deliveryLocation,
                                 String deliveryTerms, String additionalConditions) {
    }

    public record AuctionReasonRequest(String reason) {
    }

    /** One chosen bid and how much it gets (B3.2.4). */
    public record AllocationInput(UUID bidId, BigDecimal quantity) {
    }

    public record AllocateRequest(List<AllocationInput> allocations) {
    }

    /** The buyer's bid (B3.2.3); a second submit updates the live bid. */
    public record BidRequest(BigDecimal price, BigDecimal quantity, String deliveryPreference, String conditions) {
    }

    public record AllocationAnswer(String answer, String reason) {
    }

    // ── Views ───────────────────────────────────────────────────────────────

    /** bidders counts the buyers with a live bid; buyers see the highest price but never who bid or the other bids. */
    public record AuctionView(String code, String name, String description, UUID lotId, String lotCode, String supplierName,
                              String supplierId,
                              String productName, String varietyName, String grade, String province, BigDecimal quantity,
                              BigDecimal minimumBidQuantity, BigDecimal startingPrice, Instant startAt, Instant endAt,
                              Instant endedAt, String endReason, String deliveryLocation, String deliveryTerms,
                              String additionalConditions, String status, String cancelReason, Instant publishedAt,
                              Instant createdAt, int bidders, BigDecimal confirmedQuantity, BigDecimal highestPrice,
                              boolean originChecked) {
    }

    public record BidChange(int no, BigDecimal oldPrice, BigDecimal oldQuantity, Instant changedAt) {
    }

    public record BidView(UUID id, String code, String auctionCode, String buyerName, String buyerId, BigDecimal price, BigDecimal quantity,
                          String deliveryPreference, String conditions, String status, Instant submittedAt, Instant updatedAt,
                          List<BidChange> changes) {
    }

    public record AuctionAllocationView(UUID id, String auctionCode, UUID bidId, String bidCode, String buyerName,
                                        String buyerId,
                                        BigDecimal quantity, BigDecimal price, String status, Instant due, Instant confirmedAt,
                                        Instant createdAt, Instant updatedAt, String transactionCode) {
    }

    public record AuctionBundle(List<AuctionView> auctions, List<BidView> bids, List<AuctionAllocationView> allocations) {
    }
}

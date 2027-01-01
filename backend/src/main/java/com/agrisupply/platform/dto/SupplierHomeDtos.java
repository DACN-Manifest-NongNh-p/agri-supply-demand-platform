package com.agrisupply.platform.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** The supplier's home page (SUP-01). Every quantity is in kg. */
public final class SupplierHomeDtos {

    private SupplierHomeDtos() {
    }

    /** openDemands: every demand still open for proposals, of which closingDemands are the first to close. */
    public record SupplierHomeView(String legalName, String identityStatus, List<String> transactionCodes,
                                   HomeBadges badges, List<LotVolume> lots, List<HarvestWindow> harvests,
                                   List<ClosingDemand> closingDemands, int openDemands) {
    }

    /** What waits for the supplier, shown as counts on the home page's apps. */
    public record HomeBadges(int proposalsToAnswer, int auctionsToAllocate, int contractsToAct) {
    }

    public record LotVolume(UUID lotId, String productName, String productNameVi, String varietyName, String gradeCode,
                            BigDecimal availableKg, BigDecimal reservedKg, BigDecimal inTransactionKg) {
    }

    /** productName comes with the Vietnamese name, which a product may not have. */
    public record HarvestWindow(UUID planId, String productName, String productNameVi, String varietyName,
                                LocalDate harvestFrom, LocalDate harvestTo, BigDecimal expectedKg) {
    }

    /** The buyer's budget is never part of it. varietyName is null when any variety will do. */
    public record ClosingDemand(String code, String productName, String productNameVi, String varietyName,
                                BigDecimal requiredKg, String deliveryLocation, Instant dueAt) {
    }
}

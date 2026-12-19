package com.agrisupply.platform.service;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.agrisupply.platform.domain.SupplyTypes.LotStatus;

/**
 * The status of a supply lot follows its quantity counters, its supply deadline and cancellation (SRD02-D09,
 * SRD-02 §5.5); nobody sets it by hand. Pure functions, so every row of the table is tested directly.
 */
public final class LotStatusRules {

    private LotStatusRules() {
    }

    /** The counters and dates the status is worked out from. */
    public record Counters(LotStatus stored, BigDecimal available, BigDecimal reserved, BigDecimal inTransaction,
                           LocalDate availableUntil, boolean transactionsCompleted) {
    }

    public static boolean expired(LocalDate availableUntil, LocalDate today) {
        return availableUntil != null && availableUntil.isBefore(today);
    }

    /** SRD-02 §5.5, read top to bottom. "On offer" is the available quantity until the deadline, then 0 (D10). */
    public static LotStatus derive(Counters lot, LocalDate today) {
        switch (lot.stored()) {
            case DRAFT, CANCELLED, COMPLETED, EXPIRED:
                return lot.stored();
            default:
                break;
        }
        boolean expired = expired(lot.availableUntil(), today);
        BigDecimal onOffer = expired ? BigDecimal.ZERO : lot.available();
        boolean committed = lot.reserved().signum() > 0 || lot.inTransaction().signum() > 0;
        if (onOffer.signum() > 0) {
            return committed ? LotStatus.PARTIALLY_RESERVED : LotStatus.PUBLISHED;
        }
        if (lot.reserved().signum() > 0) {
            return LotStatus.FULLY_RESERVED;
        }
        if (lot.inTransaction().signum() > 0) {
            return lot.transactionsCompleted() ? LotStatus.COMPLETED : LotStatus.IN_TRANSACTION;
        }
        if (expired) {
            return LotStatus.EXPIRED;
        }
        // Total is above 0 by a database rule, so a live lot always lands on a row above.
        throw new IllegalStateException("A published lot has no quantity");
    }

    /**
     * Why a lot does not show in search or take new reservations (SRD-02 §5.6), or null when it does. A lot that
     * fails only on verification is "hidden for now" (D08) and comes back by itself.
     */
    public static String hiddenReason(LotStatus status, LocalDate availableUntil, LocalDate today, boolean areaVerified,
                                      boolean identityVerified) {
        if (!status.offering()) {
            return status == LotStatus.DRAFT ? "The lot is not published yet" : "Nothing of the lot is on offer";
        }
        if (expired(availableUntil, today)) {
            return "The supply deadline has passed";
        }
        if (!areaVerified) {
            return "Hidden while the production area is being verified again";
        }
        if (!identityVerified) {
            return "Hidden while your supplier profile is being verified again";
        }
        return null;
    }
}

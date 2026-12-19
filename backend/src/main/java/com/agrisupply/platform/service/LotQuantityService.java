package com.agrisupply.platform.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.agrisupply.platform.domain.SupplyTypes;
import com.agrisupply.platform.domain.SupplyTypes.LotStatus;
import com.agrisupply.platform.domain.SupplyTypes.QuantityOperation;
import com.agrisupply.platform.repository.SupplyLotRepository;
import com.agrisupply.platform.repository.SupplyLotRepository.LotRow;

/**
 * The one way to move a lot's quantity counters (SRD02-F08). Trading flows (SRD-03) and acceptance (SRD-05) call it
 * inside their own transaction; there is no REST endpoint. Every call locks the lot row, checks, updates counters and
 * status together and records the event (FR-46 → FR-51).
 */
@Service
public class LotQuantityService {

    /** Where a quantity change comes from, e.g. ("AUCTION", "AU-2026-000007"). */
    public record Source(String type, String ref) {
    }

    /** The counters after a change. */
    public record Result(UUID lotId, String lotCode, LotStatus status, BigDecimal available, BigDecimal reserved,
                         BigDecimal inTransaction) {
    }

    private final SupplyLotRepository lots;
    private final NotificationService notifications;

    public LotQuantityService(SupplyLotRepository lots, NotificationService notifications) {
        this.lots = lots;
        this.notifications = notifications;
    }

    /** Holds q of the available quantity for a trade in progress. Only lots on offer take it (FR-49). */
    @Transactional(propagation = Propagation.REQUIRED)
    public Result reserve(UUID lotId, BigDecimal quantity, Source source, String actor) {
        LotRow lot = locked(lotId);
        positive(quantity);
        LocalDate today = SupplyTypes.today();
        LotStatus status = LotAssembler.status(lot, today);
        String hidden = LotAssembler.hiddenReason(lot, status, today);
        if (hidden != null) {
            throw VerificationWorkflow.conflict("The lot cannot be reserved: " + hidden);
        }
        if (quantity.compareTo(lot.available()) > 0) {
            throw VerificationWorkflow.conflict("Only " + plain(lot.available()) + " " + lot.unitCode() + " of the lot is available");
        }
        return apply(lot, QuantityOperation.RESERVE, quantity, lot.available().subtract(quantity), lot.reserved().add(quantity),
                lot.inTransaction(), lot.transactionsCompleted(), source, actor);
    }

    /** Gives a held quantity back to the available one (a lapsed award, a cancelled order or auction). */
    @Transactional(propagation = Propagation.REQUIRED)
    public Result release(UUID lotId, BigDecimal quantity, Source source, String actor) {
        LotRow lot = locked(lotId);
        positive(quantity);
        if (quantity.compareTo(lot.reserved()) > 0) {
            throw VerificationWorkflow.conflict("Only " + plain(lot.reserved()) + " " + lot.unitCode() + " of the lot is held");
        }
        return apply(lot, QuantityOperation.RELEASE, quantity, lot.available().add(quantity), lot.reserved().subtract(quantity),
                lot.inTransaction(), lot.transactionsCompleted(), source, actor);
    }

    /** Turns a held quantity into a confirmed transaction. */
    @Transactional(propagation = Propagation.REQUIRED)
    public Result commit(UUID lotId, BigDecimal quantity, Source source, String actor) {
        LotRow lot = locked(lotId);
        positive(quantity);
        if (quantity.compareTo(lot.reserved()) > 0) {
            throw VerificationWorkflow.conflict("Only " + plain(lot.reserved()) + " " + lot.unitCode() + " of the lot is held");
        }
        return apply(lot, QuantityOperation.COMMIT, quantity, lot.available(), lot.reserved().subtract(quantity),
                lot.inTransaction().add(quantity), false, source, actor);
    }

    /** A confirmed transaction fell through: its quantity becomes available again (DQ-16). */
    @Transactional(propagation = Propagation.REQUIRED)
    public Result cancelTransaction(UUID lotId, BigDecimal quantity, Source source, String actor) {
        LotRow lot = locked(lotId);
        positive(quantity);
        if (quantity.compareTo(lot.inTransaction()) > 0) {
            throw VerificationWorkflow.conflict("Only " + plain(lot.inTransaction()) + " " + lot.unitCode() + " of the lot is in transactions");
        }
        return apply(lot, QuantityOperation.CANCEL_TRANSACTION, quantity, lot.available().add(quantity), lot.reserved(),
                lot.inTransaction().subtract(quantity), lot.transactionsCompleted(), source, actor);
    }

    /** Every transaction of the lot is done (from acceptance and settlement); the lot completes when nothing else is open. */
    @Transactional(propagation = Propagation.REQUIRED)
    public Result markTransactionsCompleted(UUID lotId, Source source, String actor) {
        LotRow lot = locked(lotId);
        return apply(lot, QuantityOperation.COMPLETE, BigDecimal.ZERO, lot.available(), lot.reserved(), lot.inTransaction(),
                true, source, actor);
    }

    /**
     * The supplier changed the total of a live lot (SRD02-FR-41): the difference goes to the available quantity.
     * The caller holds the lock and has checked the new total.
     */
    Result totalChanged(LotRow lot, BigDecimal newTotal, String actor) {
        BigDecimal available = newTotal.subtract(lot.reserved()).subtract(lot.inTransaction());
        return apply(lot, QuantityOperation.TOTAL_CHANGED, newTotal.subtract(lot.total()), available, lot.reserved(),
                lot.inTransaction(), lot.transactionsCompleted(), null, actor);
    }

    /** First event of a published lot. */
    void published(LotRow lot, LotStatus status, String actor) {
        lots.insertQuantityEvent(lot.id(), QuantityOperation.PUBLISH.name(), lot.total(), null, null, lot.available(),
                lot.reserved(), lot.inTransaction(), status.name(), actor);
    }

    private Result apply(LotRow lot, QuantityOperation operation, BigDecimal quantity, BigDecimal available,
                         BigDecimal reserved, BigDecimal inTransaction, boolean completed, Source source, String actor) {
        LotStatus before = LotStatus.valueOf(lot.status());
        if (before == LotStatus.DRAFT || before.ended()) {
            throw VerificationWorkflow.conflict("The lot is " + before.name().toLowerCase().replace('_', ' ') + "; its quantity cannot change");
        }
        LotStatusRules.Counters counters = new LotStatusRules.Counters(before, available, reserved, inTransaction,
                lot.availableUntil(), completed);
        LotStatus after = LotStatusRules.derive(counters, SupplyTypes.today());
        lots.saveCounters(lot.id(), available, reserved, inTransaction, after.name(), completed);
        lots.insertQuantityEvent(lot.id(), operation.name(), quantity, source == null ? null : source.type(),
                source == null ? null : source.ref(), available, reserved, inTransaction, after.name(), actor);
        if (after != before && source != null) {
            notifications.notify(lot.supplierId(), "Lot " + lot.lotCode() + " is now " + label(after),
                    plain(available) + " " + lot.unitCode() + " available, " + plain(reserved) + " held, "
                            + plain(inTransaction) + " in transactions", "/supplier/lots/" + lot.id());
        }
        return new Result(lot.id(), lot.lotCode(), after, available, reserved, inTransaction);
    }

    private LotRow locked(UUID lotId) {
        return lots.findForUpdate(lotId).orElseThrow(() -> VerificationWorkflow.notFound("Supply lot not found"));
    }

    private static void positive(BigDecimal quantity) {
        if (quantity == null || quantity.signum() <= 0) {
            throw VerificationWorkflow.conflict("The quantity must be greater than 0");
        }
    }

    static String label(LotStatus status) {
        return status.name().toLowerCase().replace('_', ' ');
    }

    static String plain(BigDecimal value) {
        return value.stripTrailingZeros().toPlainString();
    }
}

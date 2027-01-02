package com.agrisupply.platform.service;

import java.time.Duration;
import java.time.Instant;

import com.agrisupply.platform.repository.TradeRepository.TradeRow;

/** Where a trade stands before fulfilment, whose turn it is and by when (BUY-08, SUP-10). Nothing is stored or enforced. */
public final class TradeSteps {

    public static final String TERM_SHEET = "TERM_SHEET";
    public static final String CONTRACT = "CONTRACT";
    public static final String FULFILMENT = "FULFILMENT";

    public record Step(String step, String turn, Instant dueAt) {
    }

    private TradeSteps() {
    }

    public static Step of(TradeRow trade, boolean buyer, Duration termSheetReview, Duration contractSigning) {
        String contract = trade.contractStatus();
        if (contract != null) {
            return switch (contract) {
                case "ACTIVE" -> new Step(FULFILMENT, null, null);
                case "PENDING_REVIEW", "PENDING_SIGNING", "PARTIALLY_SIGNED" ->
                        new Step(CONTRACT, signingTurn(trade, buyer), after(trade.contractCreatedAt(), contractSigning));
                default -> new Step(CONTRACT, null, null);
            };
        }
        // A trade without a term sheet yet waits for the supplier to fill it in.
        String status = trade.termSheetStatus() == null ? "PENDING_SUPPLIER_INPUT" : trade.termSheetStatus();
        return switch (status) {
            case "PENDING_SUPPLIER_INPUT" -> new Step(TERM_SHEET, buyer ? "OTHER" : "ME", after(
                    trade.termSheetGeneratedAt() == null ? trade.confirmedAt() : trade.termSheetGeneratedAt(), termSheetReview));
            case "REVISION_REQUESTED" -> new Step(TERM_SHEET, buyer ? "OTHER" : "ME", after(trade.termSheetUpdatedAt(), termSheetReview));
            case "PENDING_BUYER_REVIEW" -> new Step(TERM_SHEET, buyer ? "ME" : "OTHER", after(trade.termSheetSubmittedAt(), termSheetReview));
            case "CONFIRMED" -> new Step(CONTRACT, null, null);
            default -> new Step(TERM_SHEET, null, null);
        };
    }

    private static String signingTurn(TradeRow trade, boolean buyer) {
        boolean mine = "SIGNED".equals(buyer ? trade.buyerSigning() : trade.supplierSigning());
        boolean theirs = "SIGNED".equals(buyer ? trade.supplierSigning() : trade.buyerSigning());
        if (mine) {
            return "OTHER";
        }
        return theirs ? "ME" : "BOTH";
    }

    private static Instant after(Instant start, Duration length) {
        return start == null ? null : start.plus(length);
    }
}

package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.repository.TradeRepository.TradeRow;

class TradeStepsTest {

    private static final Duration REVIEW = Duration.ofHours(48);
    private static final Duration SIGNING = Duration.ofDays(3);
    private static final Instant START = Instant.parse("2027-01-10T03:00:00Z");

    @Test
    void whileTheTermSheetIsWrittenTheSupplierActs() {
        for (String status : new String[] { null, "PENDING_SUPPLIER_INPUT", "REVISION_REQUESTED" }) {
            TradeRow row = trade(status, null, null, null);
            assertThat(step(row, true)).isEqualTo(new TradeSteps.Step("TERM_SHEET", "OTHER", START.plus(REVIEW)));
            assertThat(step(row, false).turn()).isEqualTo("ME");
        }
    }

    @Test
    void aSubmittedTermSheetWaitsForTheBuyer() {
        TradeRow row = trade("PENDING_BUYER_REVIEW", null, null, null);
        assertThat(step(row, true)).isEqualTo(new TradeSteps.Step("TERM_SHEET", "ME", START.plus(REVIEW)));
        assertThat(step(row, false).turn()).isEqualTo("OTHER");
    }

    @Test
    void aContractWaitsForWhoeverHasNotConfirmed() {
        TradeRow fresh = trade("CONFIRMED", "PENDING_REVIEW", "PENDING", "PENDING");
        assertThat(step(fresh, true)).isEqualTo(new TradeSteps.Step("CONTRACT", "BOTH", START.plus(SIGNING)));
        assertThat(step(fresh, false).turn()).isEqualTo("BOTH");

        TradeRow half = trade("CONFIRMED", "PARTIALLY_SIGNED", "PENDING", "SIGNED");
        assertThat(step(half, true).turn()).isEqualTo("ME");
        assertThat(step(half, false).turn()).isEqualTo("OTHER");
    }

    @Test
    void anActiveContractMovesOnToFulfilmentAndAnEndedOneAsksNothing() {
        assertThat(step(trade("CONFIRMED", "ACTIVE", "SIGNED", "SIGNED"), true))
                .isEqualTo(new TradeSteps.Step("FULFILMENT", null, null));
        assertThat(step(trade("CONFIRMED", "TERMINATED", "SIGNED", "SIGNED"), true))
                .isEqualTo(new TradeSteps.Step("CONTRACT", null, null));
        assertThat(step(trade("CANCELLED", null, null, null), true).turn()).isNull();
    }

    private static TradeSteps.Step step(TradeRow row, boolean buyer) {
        return TradeSteps.of(row, buyer, REVIEW, SIGNING);
    }

    private static TradeRow trade(String termSheet, String contract, String buyerSigning, String supplierSigning) {
        TradeRow row = mock(TradeRow.class);
        when(row.termSheetStatus()).thenReturn(termSheet);
        when(row.contractStatus()).thenReturn(contract);
        when(row.buyerSigning()).thenReturn(buyerSigning);
        when(row.supplierSigning()).thenReturn(supplierSigning);
        when(row.confirmedAt()).thenReturn(START);
        when(row.termSheetSubmittedAt()).thenReturn(START);
        when(row.termSheetUpdatedAt()).thenReturn(START);
        when(row.contractCreatedAt()).thenReturn(START);
        return row;
    }
}

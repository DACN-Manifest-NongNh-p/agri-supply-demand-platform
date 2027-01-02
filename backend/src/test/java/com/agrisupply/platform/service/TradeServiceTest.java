package com.agrisupply.platform.service;

import static com.agrisupply.platform.service.VerificationFixtures.signedIn;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.agrisupply.platform.dto.TradeDtos.TradeSummary;
import com.agrisupply.platform.exception.ValidationFailedException;
import com.agrisupply.platform.repository.TradeRepository;
import com.agrisupply.platform.repository.TradeRepository.TradeRow;

class TradeServiceTest {

    private final TradeRepository repo = mock(TradeRepository.class);
    private final PlatformRuleService rules = mock(PlatformRuleService.class);
    private final TradeService service = new TradeService(signedIn("b1"), repo, rules);

    @BeforeEach
    void limits() {
        when(rules.value(any())).thenReturn(BigDecimal.valueOf(3));
    }

    @Test
    void aStrangerCannotTellThatATradeExists() {
        TradeRow row = row("TX-1", "b2", "PENDING_REVIEW");
        when(repo.trade("TX-1")).thenReturn(Optional.of(row));

        assertThat(catchThrowable(() -> service.get(null, "TX-1"))).hasMessageContaining("Transaction TX-1 not found");
        assertThat(catchThrowable(() -> service.get(null, "TX-2"))).hasMessageContaining("Transaction TX-2 not found");
    }

    @Test
    void contactsOfTheOtherSideAreGivenOnlyWithAnActiveContract() {
        TradeRow pending = row("TX-1", "b1", "PENDING_REVIEW");
        TradeRow active = row("TX-2", "b1", "ACTIVE");
        when(repo.trade("TX-1")).thenReturn(Optional.of(pending));
        when(repo.trade("TX-2")).thenReturn(Optional.of(active));

        assertThat(service.get(null, "TX-1").counterpart().phone()).isNull();
        assertThat(service.get(null, "TX-1").counterpart().email()).isNull();
        var open = service.get(null, "TX-2");
        assertThat(open.counterpart().name()).isEqualTo("HTX");
        assertThat(open.counterpart().phone()).isEqualTo("0900000002");
        assertThat(open.summary().step()).isEqualTo("FULFILMENT");
    }

    @Test
    void theOrderWaitingForTheCallerComesFirst() {
        List<TradeRow> rows = List.of(row("TX-1", "b1", "ACTIVE"), row("TX-2", "b1", "PENDING_REVIEW"));
        when(repo.tradesOf("b1")).thenReturn(rows);

        assertThat(service.list(null, null, null, null, null, null).items()).extracting(TradeSummary::code)
                .containsExactly("TX-2", "TX-1");
        assertThat(service.list(null, null, "FULFILMENT", null, null, null).items()).extracting(TradeSummary::code)
                .containsExactly("TX-1");
        assertThat(service.list(null, null, null, "xoai cat", null, 1).total()).isEqualTo(2);
        assertThat(service.list(null, null, null, "sầu riêng", null, null).total()).isZero();
        assertThat(catchThrowable(() -> service.list(null, "BARTER", null, null, null, null)))
                .isInstanceOf(ValidationFailedException.class);
    }

    private static TradeRow row(String code, String buyerId, String contract) {
        TradeRow row = mock(TradeRow.class);
        when(row.code()).thenReturn(code);
        when(row.buyerId()).thenReturn(buyerId);
        when(row.supplierId()).thenReturn("s1");
        when(row.supplierName()).thenReturn("HTX");
        when(row.supplierPhone()).thenReturn("0900000002");
        when(row.supplierEmail()).thenReturn("htx@example.test");
        when(row.productName()).thenReturn("Mango");
        when(row.productNameVi()).thenReturn("Xoài");
        when(row.varietyName()).thenReturn("Cát Hòa Lộc");
        when(row.contractStatus()).thenReturn(contract);
        return row;
    }
}

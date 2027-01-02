package com.agrisupply.platform.service;

import static com.agrisupply.platform.service.VerificationFixtures.signedIn;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.agrisupply.platform.repository.ContractRepository;
import com.agrisupply.platform.repository.ContractRepository.AmendmentOwner;
import com.agrisupply.platform.repository.ContractRepository.AmendmentRow;
import com.agrisupply.platform.repository.ContractRepository.ContractRow;
import com.agrisupply.platform.repository.ContractRepository.PartyRow;
import com.agrisupply.platform.repository.ContractRepository.SigningRow;
import com.agrisupply.platform.repository.TradeRepository;
import com.agrisupply.platform.repository.TradeRepository.TradeRow;
import com.fasterxml.jackson.databind.ObjectMapper;

class ContractServiceTest {

    private final TradeRepository trades = mock(TradeRepository.class);
    private final ContractRepository repo = mock(ContractRepository.class);
    private final PlatformRuleService rules = mock(PlatformRuleService.class);
    private final NotificationService notices = mock(NotificationService.class);
    private final TradeRow trade = mock(TradeRow.class);
    private final UUID contractId = UUID.randomUUID();
    private final ContractService service = new ContractService(signedIn("b1"), trades, repo, rules, notices,
            new TermsJson(new ObjectMapper()));

    @BeforeEach
    void order() {
        when(rules.value(any())).thenReturn(BigDecimal.valueOf(3));
        when(trade.id()).thenReturn(UUID.randomUUID());
        when(trade.code()).thenReturn("TX-1");
        when(trade.buyerId()).thenReturn("b1");
        when(trade.supplierId()).thenReturn("s1");
        when(trade.buyerName()).thenReturn("Xanh");
        when(trades.trade("TX-1")).thenReturn(Optional.of(trade));
        when(repo.parties(trade.id())).thenReturn(List.of(
                new PartyRow("BUYER", "Xanh", "An", "Giám đốc", "0300000001", "Hà Nội", "0900000001", "a@example.test"),
                new PartyRow("SUPPLIER", "HTX", "Bình", null, null, "Đồng Tháp", "0900000002", "b@example.test")));
    }

    private void contract(String status) {
        ContractRow row = new ContractRow(contractId, "CT-1", status, LocalDate.now(), LocalDate.now().plusDays(30),
                Instant.now(), null, 1, null, null);
        when(repo.find(trade.id())).thenReturn(Optional.of(row));
        when(repo.lock(trade.id())).thenReturn(Optional.of(row));
    }

    @Test
    void theSecondConfirmationPutsTheContractInForceAlsoAfterARejection() {
        contract("PARTIALLY_SIGNED");
        when(repo.signings(contractId)).thenReturn(List.of(new SigningRow("BUYER", "REJECTED", null),
                new SigningRow("SUPPLIER", "SIGNED", Instant.now())));

        service.confirm(null, "TX-1");

        verify(repo).answer(contractId, "BUYER", "SIGNED", "b1");
        verify(repo).setStatus(eq(contractId), eq("ACTIVE"), any(), eq("b1"));
    }

    @Test
    void aContractInForceCannotBeConfirmedAgainOrTurnedDown() {
        contract("ACTIVE");

        assertThat(catchThrowable(() -> service.confirm(null, "TX-1"))).hasMessageContaining("not waiting");
        assertThat(catchThrowable(() -> service.reject(null, "TX-1", "Sai địa chỉ"))).hasMessageContaining("not waiting");
        assertThat(catchThrowable(() -> service.reject(null, "TX-1", "no"))).hasMessageContaining("At least 5");
        verify(repo, never()).answer(any(), any(), any(), any());
    }

    @Test
    void theContactsAreHiddenUntilTheContractIsInForce() {
        contract("PENDING_REVIEW");
        assertThat(service.get(null, "TX-1").parties()).extracting(p -> p.phone()).containsOnlyNulls();
        contract("ACTIVE");
        assertThat(service.get(null, "TX-1").parties()).extracting(p -> p.phone()).doesNotContainNull();
    }

    @Test
    void nobodyAnswersTheirOwnAmendment() {
        contract("ACTIVE");
        UUID id = UUID.randomUUID();
        when(repo.owner(id)).thenReturn(Optional.of(new AmendmentOwner("TX-1", contractId)));
        when(repo.amendments(contractId)).thenReturn(List.of(
                new AmendmentRow(id, "CA-1", "Đổi ngày giao", "PENDING_APPROVAL", "b1", Instant.now(), null)));

        assertThat(catchThrowable(() -> service.decide(null, id, ContractService.Decision.APPROVED, null)))
                .hasMessageContaining("your own amendment");
        verify(repo, never()).decideAmendment(any(), any(), any());
        service.decide(null, id, ContractService.Decision.CANCELLED, null);
        verify(repo).decideAmendment(id, "CANCELLED", "b1");
    }
}

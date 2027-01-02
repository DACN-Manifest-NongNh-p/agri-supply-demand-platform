package com.agrisupply.platform.service;

import static com.agrisupply.platform.service.VerificationFixtures.signedIn;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.dto.ProcurementDtos.AnswerRequest;
import com.agrisupply.platform.dto.ProcurementDtos.AwardRequest;
import com.agrisupply.platform.dto.ProcurementDtos.DemandRequest;
import com.agrisupply.platform.dto.ProcurementDtos.PublishRequest;
import com.agrisupply.platform.dto.ProcurementDtos.TermsRequest;
import com.agrisupply.platform.exception.ValidationFailedException;
import com.agrisupply.platform.repository.BuyerRepository;
import com.agrisupply.platform.repository.ProcurementRepository;
import com.agrisupply.platform.repository.ProcurementRepository.AllocationRow;
import com.agrisupply.platform.repository.ProcurementRepository.DemandRow;
import com.agrisupply.platform.repository.ProcurementRepository.ProposalRow;
import com.agrisupply.platform.repository.ProcurementRepository.RoundRow;
import com.agrisupply.platform.repository.SupplyLotRepository;
import com.agrisupply.platform.repository.SupplyLotRepository.LotRow;

class ProcurementServiceTest {

    private static final UUID DEMAND = UUID.randomUUID();
    private static final UUID AWARD = UUID.randomUUID();

    private final ProcurementRepository repo = mock(ProcurementRepository.class);
    private final SupplyLotRepository lots = mock(SupplyLotRepository.class);
    private final LotQuantityService quantities = mock(LotQuantityService.class);
    private final VerificationGateService gate = mock(VerificationGateService.class);
    private final PlatformRuleService rules = mock(PlatformRuleService.class);
    private final BuyerRepository buyers = mock(BuyerRepository.class);
    private final ProcurementService service = new ProcurementService(signedIn("b1"), repo, lots, quantities, gate, rules,
            mock(NotificationService.class), buyers, mock(TermSheetService.class));

    @Test
    void aDemandNeedsADeliveryLocation() {
        var failure = catchThrowableOfType(ValidationFailedException.class, () -> service.create(null,
                new DemandRequest(1L, null, null, null, null, null, null, null, " ", null, null, null, null)));

        assertThat(failure.getErrors()).containsKey("deliveryLocation");
        verify(repo, never()).insertDemand(any(), any());
    }

    @Test
    void aNewBuyerCanSaveADraftBeforeVerification() {
        LocalDate day = LocalDate.now().plusDays(10);
        when(repo.productOk(1L, null)).thenReturn(true);
        when(repo.unitId(anyString())).thenReturn(Optional.of(1L));
        when(repo.insertDemand(eq("b1"), any())).thenReturn("DM-1");
        DemandRow draft = demand("DRAFT");
        when(repo.demand("DM-1")).thenReturn(Optional.of(draft));

        service.create(null, new DemandRequest(1L, null, "Xoài", BigDecimal.TEN, null, null, day, day, "Kho Thủ Đức",
                null, null, null, null));

        var order = inOrder(buyers, repo);
        order.verify(buyers).insertIfMissing("b1");
        order.verify(repo).insertDemand(eq("b1"), any());
        verify(gate, never()).requireVerifiedBuyer(anyString());
    }

    @Test
    void aDemandIsPublishedWithoutAnyCriteria() {
        DemandRow draft = demand("DRAFT");
        when(repo.demandForUpdate("DM-1")).thenReturn(Optional.of(draft));
        when(repo.demand("DM-1")).thenReturn(Optional.of(draft));

        service.publish(null, "DM-1", publishRequest());

        verify(repo).publish(eq(DEMAND), eq("b1"), anyString(), anyString(), eq("ALL_VERIFIED"), any(), any(), eq(List.of()));
    }

    @Test
    void anUnverifiedBuyerCannotPublish() {
        doThrow(new IllegalStateException("not verified")).when(gate).requireVerifiedBuyer("b1");

        assertThat(catchThrowable(() -> service.publish(null, "DM-1", publishRequest()))).hasMessage("not verified");
        verify(repo, never()).publish(any(), any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void anAwardMayExceedTheNeedAndKeepsAnUncheckedOriginSelectable() {
        evaluation("UNDER_EVALUATION", proposal("PR-1", "UNDER_REVIEW", lot("900")), proposal("PR-2", "UNDER_REVIEW", lot("900")));

        service.award(null, "DM-1", new AwardRequest(List.of("PR-1", "PR-2")));

        verify(quantities, times(2)).reserve(any(), eq(new BigDecimal("800")), any(), eq("b1"));
        verify(repo).setDemandStatus(DEMAND, "AWARDED", "b1");
    }

    @Test
    void anAwardWithOneShortLotReservesNothing() {
        evaluation("UNDER_EVALUATION", proposal("PR-1", "UNDER_REVIEW", lot("900")), proposal("PR-2", "UNDER_REVIEW", lot("100")));

        var failure = catchThrowableOfType(ValidationFailedException.class,
                () -> service.award(null, "DM-1", new AwardRequest(List.of("PR-1", "PR-2"))));

        assertThat(failure.getErrors()).containsKeys("PR-2", "form").doesNotContainKey("PR-1");
        verify(quantities, never()).reserve(any(), any(), any(), any());
    }

    @Test
    void aReplacementJoinsTheSameAward() {
        evaluation("AWARDED", proposal("PR-2", "NOT_SELECTED", lot("900")));

        service.award(null, "DM-1", new AwardRequest(List.of("PR-2")));

        verify(repo).insertAllocation(eq(AWARD), any(), any(), anyLong(), any(), anyLong(), anyLong(), any(), anyBoolean(), any(), eq("b1"));
        verify(repo, never()).setDemandStatus(any(), anyString(), anyString());
    }

    @Test
    void newTermsWaitForTheOpenRound() {
        ProposalRow p = proposal("PR-1", "UNDER_REVIEW", UUID.randomUUID());
        DemandRow demand = demand("UNDER_EVALUATION");
        when(repo.proposalForUpdate("PR-1")).thenReturn(Optional.of(p));
        when(repo.demand("DM-1")).thenReturn(Optional.of(demand));
        when(repo.rounds(List.of(p.id()))).thenReturn(List.of(
                new RoundRow(UUID.randomUUID(), p.id(), 1, "BUYER", BigDecimal.TEN, null, null, null, "PENDING", Instant.now(), null)));

        assertThat(catchThrowable(() -> service.proposeTerms(null, "PR-1", new TermsRequest(BigDecimal.ONE, null, null, null))))
                .hasMessageContaining("Wait for the answer");
    }

    // ── The supplier's side (SUP-07) ─────────────────────────────────────────

    private final TermSheetService termSheets = mock(TermSheetService.class);
    private final ProcurementService supplier = new ProcurementService(signedIn("s1"), repo, lots, quantities, gate, rules,
            mock(NotificationService.class), buyers, termSheets);

    @Test
    void aSupplierNeverReadsTheBudget() {
        DemandRow row = demand("PUBLISHED");
        when(row.budget()).thenReturn(new BigDecimal("340000000"));
        when(repo.demand("DM-1")).thenReturn(Optional.of(row));
        when(repo.demandsForSupplier("s1")).thenReturn(List.of(row));

        assertThat(supplier.supplierDemands(null)).singleElement().satisfies(view -> assertThat(view.budget()).isNull());
        assertThat(supplier.supplierDemand(null, "DM-1").demand().budget()).isNull();
    }

    @Test
    void confirmingAnAwardFormsOneTransactionAndItsTermSheet() {
        ProposalRow p = awarded("PENDING_SUPPLIER_CONFIRMATION", Instant.now().plusSeconds(3600));
        when(repo.insertTransaction(any(), eq("s1"))).thenReturn("FM-1");

        supplier.answerAward(null, "PR-1", new AnswerRequest("CONFIRM", null));

        verify(quantities).commit(eq(p.lotId()), eq(new BigDecimal("800")), any(), eq("s1"));
        verify(repo, times(1)).insertTransaction(any(), eq("s1"));
        verify(termSheets).createFor("FM-1", "s1");
    }

    @Test
    void anAwardAlreadyAnsweredCannotBeConfirmedAgain() {
        awarded("CONFIRMED", Instant.now().plusSeconds(3600));

        assertThat(catchThrowable(() -> supplier.answerAward(null, "PR-1", new AnswerRequest("CONFIRM", null))))
                .hasMessageContaining("No award waits");
        verify(repo, never()).insertTransaction(any(), anyString());
    }

    @Test
    void anAwardPastItsDeadlineCannotBeConfirmed() {
        awarded("PENDING_SUPPLIER_CONFIRMATION", Instant.now().minusSeconds(60));

        assertThat(catchThrowable(() -> supplier.answerAward(null, "PR-1", new AnswerRequest("CONFIRM", null))))
                .hasMessageContaining("deadline has passed");
        verify(quantities, never()).commit(any(), any(), any(), any());
    }

    @Test
    void decliningAnAwardNeedsAReason() {
        awarded("PENDING_SUPPLIER_CONFIRMATION", Instant.now().plusSeconds(3600));

        var failure = catchThrowableOfType(ValidationFailedException.class,
                () -> supplier.answerAward(null, "PR-1", new AnswerRequest("DECLINE", " ")));

        assertThat(failure.getErrors()).containsKey("reason");
        verify(quantities, never()).release(any(), any(), any(), any());
    }

    /** A proposal of s1 that won 800 kg, answered or still waiting. */
    private ProposalRow awarded(String status, Instant due) {
        ProposalRow p = proposal("PR-1", "SELECTED", UUID.randomUUID());
        DemandRow demand = demand("AWARDED");
        when(repo.proposalForUpdate("PR-1")).thenReturn(Optional.of(p));
        when(repo.proposal("PR-1")).thenReturn(Optional.of(p));
        when(repo.demand("DM-1")).thenReturn(Optional.of(demand));
        when(repo.unitId(anyString())).thenReturn(Optional.of(1L));
        when(repo.allocationOfProposalForUpdate(p.id())).thenReturn(Optional.of(new AllocationRow(UUID.randomUUID(), AWARD, p.id(),
                "PR-1", DEMAND, "DM-1", "b1", "s1", "HTX", p.lotId(), "LOT-1", new BigDecimal("800"), new BigDecimal("42000"),
                null, false, status, Instant.now(), due, null, null, null)));
        return p;
    }

    private void evaluation(String status, ProposalRow... proposals) {
        DemandRow demand = demand(status);
        when(repo.demandForUpdate("DM-1")).thenReturn(Optional.of(demand));
        when(repo.demand("DM-1")).thenReturn(Optional.of(demand));
        when(repo.proposalsOfDemand(DEMAND)).thenReturn(List.of(proposals));
        when(repo.unitId(anyString())).thenReturn(Optional.of(1L));
        when(repo.awardOf(DEMAND, "b1")).thenReturn(AWARD);
        when(rules.value(any())).thenReturn(BigDecimal.valueOf(24));
    }

    private static DemandRow demand(String status) {
        DemandRow row = mock(DemandRow.class);
        when(row.id()).thenReturn(DEMAND);
        when(row.code()).thenReturn("DM-1");
        when(row.buyerId()).thenReturn("b1");
        when(row.status()).thenReturn(status);
        when(row.deliveryFrom()).thenReturn(LocalDate.now().plusDays(10));
        return row;
    }

    private UUID lot(String available) {
        UUID id = UUID.randomUUID();
        LotRow lot = mock(LotRow.class);
        when(lot.status()).thenReturn("PUBLISHED");
        when(lot.available()).thenReturn(new BigDecimal(available));
        when(lot.reserved()).thenReturn(BigDecimal.ZERO);
        when(lot.inTransaction()).thenReturn(BigDecimal.ZERO);
        when(lot.availableUntil()).thenReturn(LocalDate.now().plusDays(30));
        when(lot.areaStatus()).thenReturn("NOT_SUBMITTED");
        when(lot.identityStatus()).thenReturn("VERIFIED");
        when(lots.find(id)).thenReturn(Optional.of(lot));
        return id;
    }

    private static ProposalRow proposal(String code, String status, UUID lotId) {
        return new ProposalRow(UUID.randomUUID(), code, DEMAND, "DM-1", "s1", "HTX", lotId, "LOT-1", "I", new BigDecimal("800"),
                new BigDecimal("42000"), "", LocalDate.now().plusDays(11), "Kho", "DELIVERY", null, status, Instant.now(), null,
                null, false);
    }

    private static PublishRequest publishRequest() {
        return new PublishRequest("Mua xoài", "8 tấn xoài", null, null, Instant.now().plusSeconds(86_400), List.of());
    }
}

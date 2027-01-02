package com.agrisupply.platform.service;

import static com.agrisupply.platform.service.VerificationFixtures.signedIn;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.dto.AuctionDtos.AllocationAnswer;
import com.agrisupply.platform.dto.AuctionDtos.BidRequest;
import com.agrisupply.platform.exception.ValidationFailedException;
import com.agrisupply.platform.repository.AuctionRepository;
import com.agrisupply.platform.repository.AuctionRepository.AllocationRow;
import com.agrisupply.platform.repository.AuctionRepository.AuctionRow;
import com.agrisupply.platform.repository.SupplyLotRepository;

class AuctionServiceTest {

    private final AuctionRepository repo = mock(AuctionRepository.class);
    private final LotQuantityService quantities = mock(LotQuantityService.class);
    private final TermSheetService termSheets = mock(TermSheetService.class);
    private final AuctionService service = new AuctionService(signedIn("b1"), repo, mock(SupplyLotRepository.class),
            quantities, mock(VerificationGateService.class), mock(PlatformRuleService.class),
            mock(NotificationService.class), termSheets);

    @Test
    void anAuctionThatHasNotOpenedTakesNoBid() {
        AuctionRow auction = mock(AuctionRow.class);
        when(auction.status()).thenReturn("SCHEDULED");
        when(auction.endAt()).thenReturn(Instant.now().plusSeconds(3600));
        when(repo.auctionForUpdate("AU-1")).thenReturn(Optional.of(auction));

        assertThat(catchThrowable(() -> service.bid(null, "AU-1", new BidRequest(BigDecimal.TEN, BigDecimal.TEN, null, null))))
                .hasMessageContaining("not taking bids");
        verify(repo, never()).insertBid(any(), anyString(), any(), any(), any(), any());
    }

    @Test
    void confirmingAResultFormsATransactionAndItsTermSheet() {
        UUID id = UUID.randomUUID();
        AllocationRow allocation = mock(AllocationRow.class);
        when(allocation.id()).thenReturn(id);
        when(allocation.buyerId()).thenReturn("b1");
        when(allocation.status()).thenReturn("PENDING_CONFIRMATION");
        when(allocation.auctionCode()).thenReturn("AU-1");
        when(allocation.quantity()).thenReturn(new BigDecimal("500"));
        when(allocation.price()).thenReturn(new BigDecimal("32000"));
        when(repo.allocationForUpdate(id)).thenReturn(Optional.of(allocation));
        AuctionRow auction = mock(AuctionRow.class);
        when(auction.code()).thenReturn("AU-1");
        when(auction.quantity()).thenReturn(new BigDecimal("500"));
        when(auction.status()).thenReturn("PENDING_CONFIRMATION");
        when(repo.auctionForUpdate("AU-1")).thenReturn(Optional.of(auction));
        when(repo.auction("AU-1")).thenReturn(Optional.of(auction));
        when(repo.unitId(anyString())).thenReturn(Optional.of(1L));
        when(repo.insertTransaction(any(), eq("b1"))).thenReturn("FM-1");

        service.answer(null, id, new AllocationAnswer("CONFIRM", null));

        verify(quantities).commit(any(), eq(new BigDecimal("500")), any(), eq("b1"));
        verify(termSheets).createFor("FM-1", "b1");
    }

    @Test
    void decliningNeedsAReason() {
        UUID id = UUID.randomUUID();
        AllocationRow allocation = mock(AllocationRow.class);
        when(allocation.buyerId()).thenReturn("b1");
        when(allocation.status()).thenReturn("PENDING_CONFIRMATION");
        when(repo.allocationForUpdate(id)).thenReturn(Optional.of(allocation));

        var failure = catchThrowableOfType(ValidationFailedException.class,
                () -> service.answer(null, id, new AllocationAnswer("DECLINE", " ")));

        assertThat(failure.getErrors()).containsKey("reason");
        verify(repo, never()).answerAllocation(any(), anyString(), anyString());
    }
}

package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.dto.SupplyDtos.MarketLotCard;
import com.agrisupply.platform.dto.SupplyDtos.MarketLotDetail;
import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.repository.MarketRepository;
import com.agrisupply.platform.repository.SupplyLotRepository;
import com.agrisupply.platform.repository.SupplyLotRepository.LotRow;
import com.agrisupply.platform.repository.SupplyLotRepository.TermsRow;

/** Which lots are on offer is SQL: see MarketRepositoryTest. */
class MarketServiceTest {

    private static final String LOT = "LOT-2027-000031";

    private final UserService users = mock(UserService.class);
    private final MarketRepository market = mock(MarketRepository.class);
    private final SupplyLotRepository lots = mock(SupplyLotRepository.class);
    private final LotAssembler assembler = mock(LotAssembler.class);
    private final MarketService service = new MarketService(users, market, lots, assembler, mock(DocumentStorage.class));

    private void lotSeenBy(String me, UUID ownLotId) {
        when(users.sync(any())).thenReturn(new UserView(me, me, null, null, null, null, true, true, "BUYER",
                List.of("BUYER"), Instant.EPOCH, Instant.EPOCH, Instant.EPOCH, null));
        MarketLotCard card = new MarketLotCard(LOT, 1, "Mango", "Xoài", "Cát Hòa Lộc", null, null, null, "Đồng Tháp",
                null, null, new BigDecimal(2000), "KG", LocalDate.of(2027, 1, 10), LocalDate.of(2027, 1, 25), null, null,
                null, null, false, List.of(), "HTX Xoài", "s1", null, Instant.EPOCH, true, ownLotId, null, null);
        when(market.card(eq(LOT), eq(me), any())).thenReturn(Optional.of(card));
        LotRow lot = mock(LotRow.class);
        when(lots.findByCode(LOT)).thenReturn(Optional.of(lot));
        TermsRow terms = new TermsRow(null, null, null, null, "Đồng Tháp", "Mỹ Xương", "12 Ấp 3", "MAP", "place-1",
                new BigDecimal("10.4"), new BigDecimal("105.6"), null, null, null, "BUYER_PICKUP", null, null, true, null, null);
        when(assembler.parts(lot)).thenReturn(new LotAssembler.Parts(lot, List.of(), List.of(), List.of(), terms));
        when(market.openAuctionOf(LOT)).thenReturn(Optional.empty());
    }

    @Test
    void someoneElsesLotKeepsItsStreetAddressAndCoordinatesPrivate() {
        lotSeenBy("buyer", null);

        MarketLotDetail detail = service.detail(null, LOT);

        assertThat(detail.terms().deliveryAddress()).isNull();
        assertThat(detail.terms().deliveryPlaceRef()).isNull();
        assertThat(detail.terms().deliveryLatitude()).isNull();
        assertThat(detail.terms().deliveryLongitude()).isNull();
        assertThat(detail.terms().deliveryWard()).isEqualTo("Mỹ Xương");
        assertThat(detail.terms().deliveryProvince()).isEqualTo("Đồng Tháp");
        assertThat(detail.auctionCode()).isNull();
        assertThat(detail.puc()).isNull();
    }

    @Test
    void theOwnerStillSeesTheWholeHandOverPlace() {
        lotSeenBy("supplier", UUID.randomUUID());

        assertThat(service.detail(null, LOT).terms().deliveryAddress()).isEqualTo("12 Ấp 3");
    }

    @Test
    void theOpenAuctionOfTheLotComesWithIt() {
        lotSeenBy("buyer", null);
        when(market.openAuctionOf(LOT)).thenReturn(Optional.of("AU-2027-000007"));

        assertThat(service.detail(null, LOT).auctionCode()).isEqualTo("AU-2027-000007");
    }

    @Test
    void aLotThatIsNotOnOfferIsNotFound() {
        lotSeenBy("buyer", null);
        when(market.card(any(), any(), any())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.detail(null, LOT)).hasMessageContaining("not on offer");
    }
}

package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.repository.SupplyLotRepository;
import com.agrisupply.platform.repository.SupplyLotRepository.LotRow;

class LotQuantityServiceTest {

    private static final UUID LOT = UUID.randomUUID();

    private final SupplyLotRepository lots = mock(SupplyLotRepository.class);
    private final LotQuantityService service = new LotQuantityService(lots, mock(NotificationService.class));

    private static LotRow row(String status, String available, String reserved) {
        LotRow lot = mock(LotRow.class);
        when(lot.id()).thenReturn(LOT);
        when(lot.status()).thenReturn(status);
        when(lot.available()).thenReturn(new BigDecimal(available));
        when(lot.reserved()).thenReturn(new BigDecimal(reserved));
        when(lot.inTransaction()).thenReturn(BigDecimal.ZERO);
        when(lot.unitCode()).thenReturn("KG");
        when(lot.areaStatus()).thenReturn("NOT_SUBMITTED");
        when(lot.identityStatus()).thenReturn("VERIFIED");
        return lot;
    }

    @Test
    void twoHoldsCannotTakeMoreThanIsAvailable() {
        LotRow before = row("PUBLISHED", "100", "0");
        LotRow after = row("PARTIALLY_RESERVED", "40", "60");
        when(lots.findForUpdate(LOT)).thenReturn(Optional.of(before), Optional.of(after));

        service.reserve(LOT, new BigDecimal("60"), null, "b1");
        ResponseStatusException refused = catchThrowableOfType(ResponseStatusException.class,
                () -> service.reserve(LOT, new BigDecimal("60"), null, "b2"));

        assertThat(refused.getStatusCode().value()).isEqualTo(409);
        // The only change of the three counters is the first hold, and they still add up to the total.
        verify(lots).saveCounters(LOT, new BigDecimal("40"), new BigDecimal("60"), BigDecimal.ZERO, "PARTIALLY_RESERVED", false);
        verify(lots, times(1)).saveCounters(any(), any(), any(), any(), any(), anyBoolean());
    }
}

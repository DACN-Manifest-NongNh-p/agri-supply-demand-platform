package com.agrisupply.platform.service;

import static com.agrisupply.platform.service.VerificationFixtures.signedIn;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.dto.ProcurementDtos.DemandRequest;
import com.agrisupply.platform.exception.ValidationFailedException;
import com.agrisupply.platform.repository.ProcurementRepository;
import com.agrisupply.platform.repository.SupplyLotRepository;

class ProcurementServiceTest {

    @Test
    void aDemandNeedsADeliveryLocation() {
        ProcurementRepository repo = mock(ProcurementRepository.class);
        ProcurementService service = new ProcurementService(signedIn("b1"), repo, mock(SupplyLotRepository.class),
                mock(LotQuantityService.class), mock(VerificationGateService.class), mock(PlatformRuleService.class),
                mock(NotificationService.class));

        var failure = catchThrowableOfType(ValidationFailedException.class, () -> service.create(null,
                new DemandRequest(1L, null, null, null, null, null, null, null, " ", null, null, null, null)));

        assertThat(failure.getErrors()).containsKey("deliveryLocation");
        verify(repo, never()).insertDemand(any(), any());
    }
}

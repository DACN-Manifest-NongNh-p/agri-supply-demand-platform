package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.domain.SupplyTypes;
import com.agrisupply.platform.dto.SupplierHomeDtos.HomeBadges;
import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.repository.SupplierHomeRepository;
import com.agrisupply.platform.repository.SupplierRepository;

/** The filters themselves are SQL: see SupplierHomeRepositoryTest. */
class SupplierHomeServiceTest {

    private final UserService users = mock(UserService.class);
    private final SupplierRepository suppliers = mock(SupplierRepository.class);
    private final SupplierHomeRepository home = mock(SupplierHomeRepository.class);
    private final SupplierHomeService service = new SupplierHomeService(users, suppliers, home);

    private void signedIn() {
        when(users.sync(any())).thenReturn(new UserView("s1", "s1", null, null, null, null, true, true, "SUPPLIER",
                List.of("SUPPLIER"), Instant.EPOCH, Instant.EPOCH, Instant.EPOCH, null));
    }

    @Test
    void anAccountWithoutAProfileGetsAnEmptyHomePage() {
        signedIn();
        when(suppliers.find("s1")).thenReturn(Optional.empty());

        var view = service.view(null);

        assertThat(view.identityStatus()).isEqualTo("NOT_SUBMITTED");
        assertThat(view.legalName()).isNull();
        assertThat(view.badges()).isEqualTo(new HomeBadges(0, 0, 0));
        assertThat(view.lots()).isEmpty();
        assertThat(view.harvests()).isEmpty();
    }

    @Test
    void harvestsCoverSixMonthsFromTheFirstOfThisMonth() {
        signedIn();
        when(suppliers.find("s1")).thenReturn(Optional.empty());

        service.view(null);

        LocalDate first = SupplyTypes.today().withDayOfMonth(1);
        verify(home).harvests("s1", first, first.plusMonths(6));
    }
}

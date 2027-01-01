package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.dto.VerificationDtos.Blocker;
import com.agrisupply.platform.dto.VerificationDtos.VerificationSummary;
import com.agrisupply.platform.repository.BuyerRepository;
import com.agrisupply.platform.repository.ProductionAreaRepository;
import com.agrisupply.platform.repository.ProductionAreaRepository.AreaRow;
import com.agrisupply.platform.repository.ReviewSql.Review;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplierRepository.SupplierRow;

class VerificationGateServiceTest {

    private static Review review(String status) {
        return new Review(status, 1, null, null, null, null, null, null);
    }

    private static VerificationSummary summary(String identity, String... areaStatuses) {
        UserService users = mock(UserService.class);
        when(users.sync(any())).thenReturn(new UserView("s1", "s1", null, null, null, null, true, true, "SUPPLIER",
                List.of("SUPPLIER"), Instant.EPOCH, Instant.EPOCH, Instant.EPOCH, null));
        SupplierRepository suppliers = mock(SupplierRepository.class);
        when(suppliers.find("s1")).thenReturn(Optional.of(new SupplierRow("s1", null, null, null, null, null, null, null, null,
                null, null, review(identity))));
        ProductionAreaRepository areas = mock(ProductionAreaRepository.class);
        List<AreaRow> rows = Stream.of(areaStatuses).map(status -> new AreaRow(null, null, "s1", null, null, null, null, null, null,
                null, null, null, null, null, false, false, false, null, null, null, review(status))).toList();
        when(areas.bySupplier("s1")).thenReturn(rows);
        return new VerificationGateService(users, suppliers, areas, mock(BuyerRepository.class), mock(VerificationViews.class)).summary(null);
    }

    @Test
    void anAreaNotVerifiedYetIsEnoughToSell() {
        var summary = summary("VERIFIED", "NOT_SUBMITTED");

        assertThat(summary.canSell()).isTrue();
        assertThat(summary.blockers()).isEmpty();
    }

    @Test
    void aSupplierWithOnlyRejectedAreasOrNoneCannotSell() {
        for (var summary : List.of(summary("VERIFIED", "REJECTED"), summary("VERIFIED"))) {
            assertThat(summary.canSell()).isFalse();
            assertThat(summary.blockers()).extracting(Blocker::code).containsExactly("NO_PRODUCTION_AREA");
        }
        assertThat(summary("VERIFIED", "REJECTED", "UNDER_REVIEW").canSell()).isTrue();
    }

    @Test
    void theIdentityMustBeVerifiedFirst() {
        assertThat(summary("UNDER_REVIEW", "VERIFIED").canSell()).isFalse();
    }
}

package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.dto.ProfileDtos.PublicAreaItemView;
import com.agrisupply.platform.dto.ProfileDtos.UserPublicProfileView;
import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.repository.BuyerRepository;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplierRepository.SupplierRow;
import com.agrisupply.platform.repository.UserPublicProfileRepository;
import com.agrisupply.platform.repository.UserPublicProfileRepository.AccountRow;

class UserPublicProfileServiceTest {

    private final UserService users = mock(UserService.class);
    private final UserPublicProfileRepository repo = mock(UserPublicProfileRepository.class);
    private final SupplierRepository suppliers = mock(SupplierRepository.class);
    private final UserPublicProfileService service = new UserPublicProfileService(users, repo, suppliers,
            mock(BuyerRepository.class), mock(PersonalProfileService.class));

    @BeforeEach
    void aSupplierWithOneVerifiedArea() {
        account("s1", "SUPPLIER");
        account("admin", "ADMIN");
        supplierIs("VERIFIED");
        when(repo.publicAreas("s1")).thenReturn(List.of(new PublicAreaItemView("PA-1", "Vườn xoài", "Mỹ Xương", "Đồng Tháp",
                BigDecimal.TEN, true, null)));
    }

    private void account(String id, String role) {
        when(repo.account(id)).thenReturn(Optional.of(new AccountRow(id, id + "-login", id + "@example.test", "0900000000", "Hoa",
                "Nguyen", true, true, List.of(role), null, Instant.EPOCH)));
    }

    private void supplierIs(String status) {
        when(suppliers.find("s1")).thenReturn(Optional.of(new SupplierRow("s1", "COOPERATIVE", "HTX Xoài", "Ấp 3", "Hòa",
                "0912345678", "hoa@example.test", "Hòa", "1400000000", null, "087082004312", VerificationFixtures.review(status))));
    }

    private void viewer(String id, String role) {
        when(users.sync(any())).thenReturn(new UserView(id, id, null, null, null, null, true, true, null, List.of(role),
                Instant.EPOCH, Instant.EPOCH, Instant.EPOCH, null));
    }

    @Test
    void contactStaysClosedWithoutAnActiveContract() {
        viewer("b1", "BUYER");

        UserPublicProfileView view = service.publicProfile(null, "s1");

        assertThat(view.contact()).isNull();
        assertThat(view.card().contactUnlocked()).isFalse();
        assertThat(view.card().unlockedPhone()).isNull();
        assertThat(view.card().staffVisibleStatus()).isNull();
        assertThat(view.accountEnabled()).isNull();
        assertThat(view.card().province()).isEqualTo("Đồng Tháp");
        assertThat(view.areas()).hasSize(1);
        assertThat(view.sharedTrades()).isEmpty();
        verify(repo, never()).sharedTrades(any(), any());
    }

    @Test
    void anActiveContractOpensContactAndTheTradesOfThisPairOnly() {
        viewer("b1", "BUYER");
        when(repo.hasActiveContractBetween("b1", "s1")).thenReturn(true);

        UserPublicProfileView view = service.publicProfile(null, "s1");

        assertThat(view.contact().contactPhone()).isEqualTo("0912345678");
        assertThat(view.contact().taxCode()).isEqualTo("1400000000");
        assertThat(view.card().unlockedPhone()).isEqualTo("0912345678");
        verify(repo).sharedTrades("b1", "s1");
    }

    @Test
    void theOwnerPreviewsWhatAStrangerSees() {
        viewer("s1", "SUPPLIER");

        UserPublicProfileView view = service.publicProfile(null, "s1");

        assertThat(view.selfPreview()).isTrue();
        assertThat(view.contact()).isNull();
        verify(repo, never()).hasActiveContractBetween(any(), any());
    }

    @Test
    void aCoordinatorSeesContactAndStatus() {
        viewer("c1", "COORDINATOR");

        UserPublicProfileView view = service.publicProfile(null, "s1");

        assertThat(view.contact().contactEmail()).isEqualTo("hoa@example.test");
        assertThat(view.card().staffVisibleStatus()).isEqualTo("VERIFIED");
        assertThat(view.accountEnabled()).isTrue();
        verify(repo, never()).sharedTrades(any(), any());
    }

    @Test
    void anUnverifiedSupplierShowsOnlyTheNameToOthers() {
        viewer("b1", "BUYER");
        supplierIs("PENDING_VERIFICATION");

        UserPublicProfileView view = service.publicProfile(null, "s1");

        assertThat(view.card().identityVerified()).isFalse();
        assertThat(view.card().displayName()).isEqualTo("HTX Xoài");
        assertThat(view.card().entityType()).isNull();
        assertThat(view.areas()).isEmpty();
        assertThat(view.openLots()).isEmpty();
    }

    @Test
    void staffAccountsHaveNoPublicProfile() {
        viewer("b1", "BUYER");

        assertThatThrownBy(() -> service.card(null, "admin")).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.publicProfile(null, "nobody")).isInstanceOf(ResponseStatusException.class);
    }
}

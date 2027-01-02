package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.dto.ProfileDtos.PersonalProfileUpdateRequest;
import com.agrisupply.platform.dto.ProfileDtos.PersonalProfileView;
import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.exception.ValidationFailedException;
import com.agrisupply.platform.repository.AppUserRepository;
import com.agrisupply.platform.repository.BuyerRepository;
import com.agrisupply.platform.repository.ProductionAreaRepository;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplierRepository.SupplierRow;
import com.agrisupply.platform.repository.UserPublicProfileRepository;
import com.agrisupply.platform.repository.UserPublicProfileRepository.AccountRow;

class PersonalProfileServiceTest {

    private final UserService users = mock(UserService.class);
    private final UserPublicProfileRepository accounts = mock(UserPublicProfileRepository.class);
    private final AppUserRepository appUsers = mock(AppUserRepository.class);
    private final SupplierRepository suppliers = mock(SupplierRepository.class);
    private final BuyerRepository buyers = mock(BuyerRepository.class);
    private final PersonalProfileService service = new PersonalProfileService(users, accounts, appUsers, suppliers, buyers,
            mock(ProductionAreaRepository.class), mock(DocumentStorage.class));

    private void signedIn(String role) {
        when(users.sync(any())).thenReturn(new UserView("u1", "u1", "u1@example.test", "0901234567", "An", "Le", true, true, null,
                List.of(role), Instant.EPOCH, Instant.EPOCH, Instant.EPOCH, null));
        when(accounts.account("u1")).thenReturn(Optional.of(new AccountRow("u1", "u1", "u1@example.test", "0901234567", "An", "Le",
                true, true, List.of(role), null, Instant.EPOCH)));
    }

    private static PersonalProfileUpdateRequest request(String firstName, String lastName, String phone, String contactName,
                                                        String contactPhone, String businessPhone, String website) {
        return new PersonalProfileUpdateRequest(firstName, lastName, phone, contactName, contactPhone, null, businessPhone, null,
                null, website, null, null);
    }

    @Test
    void aSupplierSeesAMaskedCitizenIdAndSavesContactColumnsOnly() {
        signedIn("SUPPLIER");
        when(suppliers.find("u1")).thenReturn(Optional.of(new SupplierRow("u1", "INDIVIDUAL_FARMER", "Nguyễn Văn Hòa", "Ấp 3",
                "Hòa", "0912345678", null, null, null, null, "087082004312", VerificationFixtures.review("VERIFIED"))));

        PersonalProfileView view = service.update(null, request(null, null, null, " Trần Văn Bình ", "0912 345 000", null, null));

        assertThat(view.legal().maskedIdentityDocNo()).isEqualTo("•••••••••312");
        assertThat(view.legal().verificationStatus()).isEqualTo("VERIFIED");
        verify(suppliers).updateOperatingContact("u1", "Trần Văn Bình", "0912345000", null);
        verify(appUsers).updatePhone("u1", "0912345000");
        verify(suppliers, never()).updateDetails(any(), any());
        verify(suppliers, never()).saveReview(any(), any());
    }

    @Test
    void aBuyerWithAWrongPhoneOrWebsiteSavesNothing() {
        signedIn("BUYER");

        var failure = catchThrowableOfType(ValidationFailedException.class,
                () -> service.update(null, request(null, null, null, null, null, "12345", "không phải web")));

        assertThat(failure.getErrors()).containsKeys("businessPhone", "website");
        verify(buyers, never()).updateOperatingDetails(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void aCoordinatorSavesNameAndPhoneAndHasNoBusinessBlock() {
        signedIn("COORDINATOR");

        PersonalProfileView view = service.update(null, request("Nam", "Lê Hoàng", "0909.112.233", null, null, null, null));

        assertThat(view.legal()).isNull();
        assertThat(view.areasSummary()).isNull();
        verify(appUsers).updatePersonalDetails("u1", "Nam", "Lê Hoàng", "0909112233");
    }
}

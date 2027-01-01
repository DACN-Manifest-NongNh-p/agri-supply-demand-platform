package com.agrisupply.platform.service;

import static com.agrisupply.platform.service.VerificationFixtures.file;
import static com.agrisupply.platform.service.VerificationFixtures.profile;
import static com.agrisupply.platform.service.VerificationFixtures.profiles;
import static com.agrisupply.platform.service.VerificationFixtures.review;
import static com.agrisupply.platform.service.VerificationFixtures.signedIn;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.dto.VerificationDtos.ProfileData;
import com.agrisupply.platform.dto.VerificationDtos.SupplierProfileRequest;
import com.agrisupply.platform.repository.BuyerRepository;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplierRepository.SupplierRow;
import com.agrisupply.platform.repository.VerificationDocumentRepository;
import com.agrisupply.platform.repository.VerificationDocumentRepository.Scope;
import com.agrisupply.platform.repository.VerificationHistoryRepository;
import com.agrisupply.platform.repository.VerificationProfileRepository;

class SupplierVerificationServiceTest {

    private final SupplierRepository suppliers = mock(SupplierRepository.class);
    private final VerificationDocumentRepository documents = mock(VerificationDocumentRepository.class);
    private final VerificationProfileRepository table = mock(VerificationProfileRepository.class);
    private final UserService users = signedIn("s1");
    private final DocumentStorage storage = mock(DocumentStorage.class);
    private final SupplierVerificationService service = new SupplierVerificationService(users, suppliers,
            mock(BuyerRepository.class), documents, mock(VerificationHistoryRepository.class), storage,
            mock(VerificationViews.class), profiles(users, table));

    /** A verified cooperative; what is written to the row is what the next read returns. */
    @BeforeEach
    void verifiedCooperative() {
        SupplierRow row = new SupplierRow("s1", "COOPERATIVE", "HTX Thuan Nam", "My Xuong", "Nguyen Van Hoa", "0912345678",
                "s1@example.test", "Nguyen Van Hoa", "0123456789-001", "0123456789-001", "087082004312", review("VERIFIED"));
        when(suppliers.findForUpdate("s1")).thenReturn(Optional.of(row));
        doAnswer(call -> {
            SupplierProfileRequest r = call.getArgument(1);
            when(suppliers.find("s1")).thenReturn(Optional.of(new SupplierRow("s1", r.supplierType(), r.legalName(), r.address(),
                    r.contactName(), r.contactPhone(), r.contactEmail(), r.representative(), r.taxCode(), r.businessRegNo(),
                    r.identityDocNo(), review("VERIFIED"))));
            return null;
        }).when(suppliers).updateDetails(eq("s1"), any());
        when(documents.active(Scope.SUPPLIER, "s1")).thenReturn(List.of(file("COOPERATIVE_CERT", "ACCEPTED"), file("IDENTITY_CARD", "ACCEPTED")));
    }

    private void save(String phone, String taxCode) {
        service.update(null, new SupplierProfileRequest("COOPERATIVE", "HTX Thuan Nam", null, null, phone, null,
                "Nguyen Van Hoa", taxCode, null, "087082004312"));
    }

    @Test
    void aNewPhoneNumberKeepsTheProfileVerified() {
        save("0987654321", "0123456789 001");

        verify(suppliers, never()).saveReview(any(), any());
        assertThat(suppliers.find("s1").orElseThrow().address()).isEqualTo("My Xuong");
    }

    @Test
    void legalDetailsOfAVerifiedProfileOnlyChangeThroughANewSubmission() {
        assertThat(catchThrowableOfType(ResponseStatusException.class, () -> save("0912345678", "1401234567")).getStatusCode().value()).isEqualTo(409);
        verify(suppliers, never()).updateDetails(any(), any());
    }

    @Test
    void papersStayAsTheyAreWhileAProfileWaits() {
        when(table.byOwner("s1")).thenReturn(List.of(profile("s1", "2.0", "PENDING_VERIFICATION", null, new ProfileData(null, null, null, List.of()))));

        assertThat(catchThrowableOfType(ResponseStatusException.class, () -> service.upload(null, "IDENTITY_CARD", null)).getStatusCode().value())
                .isEqualTo(409);
        verify(storage, never()).store(any());
    }

    @Test
    void aNewFileTakesThePlaceOfTheOneNotCheckedYet() {
        var waiting = file("IDENTITY_CARD", "PENDING");
        var sentBack = file("IDENTITY_CARD", "NEEDS_REPLACEMENT");
        var other = file("COOPERATIVE_CERT", "PENDING");
        when(documents.active(Scope.SUPPLIER, "s1")).thenReturn(List.of(waiting, sentBack, other));
        when(storage.store(any())).thenReturn(new DocumentStorage.StoredFile("k", "id.jpg", "image/jpeg", 10));

        service.upload(null, "IDENTITY_CARD", null);

        verify(documents).markRemoved(Scope.SUPPLIER, waiting.id());
        verify(documents).markRemoved(Scope.SUPPLIER, sentBack.id());
        verify(documents, never()).markRemoved(Scope.SUPPLIER, other.id());
    }
}

package com.agrisupply.platform.service;

import static com.agrisupply.platform.service.VerificationFixtures.file;
import static com.agrisupply.platform.service.VerificationFixtures.review;
import static com.agrisupply.platform.service.VerificationFixtures.signedIn;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.dto.VerificationDtos.BuyerProfileRequest;
import com.agrisupply.platform.exception.ValidationFailedException;
import com.agrisupply.platform.repository.BuyerRepository;
import com.agrisupply.platform.repository.BuyerRepository.BuyerRow;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.VerificationDocumentRepository;
import com.agrisupply.platform.repository.VerificationDocumentRepository.Scope;
import com.agrisupply.platform.repository.VerificationHistoryRepository;

class BuyerVerificationServiceTest {

    private final BuyerRepository buyers = mock(BuyerRepository.class);
    private final VerificationDocumentRepository documents = mock(VerificationDocumentRepository.class);
    private final DocumentStorage storage = mock(DocumentStorage.class);
    private final BuyerVerificationService service = new BuyerVerificationService(signedIn("b1"), buyers,
            mock(SupplierRepository.class), documents, mock(VerificationHistoryRepository.class), storage,
            mock(PlatformRuleService.class), mock(VerificationViews.class));

    /** What is written to the row is what the next read returns. */
    private void stored(BuyerRow row) {
        when(buyers.findForUpdate("b1")).thenReturn(Optional.of(row));
        doAnswer(call -> {
            BuyerProfileRequest r = call.getArgument(1);
            BuyerRow next = new BuyerRow("b1", r.businessName(), r.businessType(), r.businessRegNo(), r.taxCode(), r.industry(),
                    r.businessDescription(), r.website(), r.businessEmail(), r.businessPhone(), r.country(), r.province(), r.ward(),
                    r.streetAddress(), r.addressPlaceRef(), r.repName(), r.repPosition(), r.repEmail(), r.repPhone(), r.repType(),
                    null, null, null, row.review());
            when(buyers.find("b1")).thenReturn(Optional.of(next));
            when(buyers.findForUpdate("b1")).thenReturn(Optional.of(next));
            return null;
        }).when(buyers).updateDetails(eq("b1"), any());
    }

    private static BuyerRow empty() {
        return new BuyerRow("b1", null, null, null, null, null, null, null, null, null, "VN", null, null, null, null, null, null,
                null, null, null, null, null, null, review("NOT_SUBMITTED"));
    }

    /** Verified before the short form: its own registration number, contact email and representative's number. */
    private static BuyerRow verified() {
        return new BuyerRow("b1", "Nong san Xanh", "DISTRIBUTOR", "GP-0042", "0312345678", "Trading", null, null,
                "office@example.test", "0901234567", "VN", "Ho Chi Minh City", "Tan Thuan", "25 Huynh Tan Phat", null, "Tran Minh Anh",
                "Director", "anh@example.test", "0977777777", "LEGAL_REPRESENTATIVE", null, null, null, review("VERIFIED"));
    }

    private void papers(String... types) {
        when(documents.active(Scope.BUYER, "b1")).thenReturn(Stream.of(types).map(type -> file(type, "PENDING")).toList());
    }

    /** Only what the form asks for. */
    private void save(String name, String type, String taxCode, String phone) {
        service.update(null, new BuyerProfileRequest(name, type, null, taxCode, null, null, null, null, phone, null,
                "Ho Chi Minh City", "Tan Thuan", "25 Huynh Tan Phat", null, "Tran Minh Anh", null, null, null, null, null, null, null, null));
    }

    private void waiting() {
        verify(buyers).saveReview(eq("b1"), argThat(r -> "PENDING_VERIFICATION".equals(r.status())));
    }

    @Test
    void eightFieldsAndTwoFilesAreEnough() {
        stored(empty());
        papers("BUSINESS_REGISTRATION", "REPRESENTATIVE_DOCUMENT");

        save("Nong san Xanh", "DISTRIBUTOR", "0312 345 678", "0901234567");
        service.submit(null, true);

        waiting();
        BuyerRow row = buyers.find("b1").orElseThrow();
        assertThat(row.taxCode()).isEqualTo("0312345678");
        assertThat(row.businessRegNo()).isEqualTo("0312345678");
        assertThat(row.repPhone()).isEqualTo("0901234567");
        assertThat(row.repEmail()).isEqualTo("b1@example.test");
    }

    @Test
    void aBuyerOfAnotherKindNeedsNoRegistration() {
        stored(empty());
        papers("REPRESENTATIVE_DOCUMENT");

        save("Bep an tu thien", "OTHER", "0312345678", "0901234567");
        service.submit(null, true);

        waiting();
        assertThat(buyers.find("b1").orElseThrow().taxCode()).isNull();
    }

    @Test
    void aMissingRegistrationAndTaxCodeAreNamed() {
        stored(empty());
        papers("REPRESENTATIVE_DOCUMENT");
        save("Nong san Xanh", "DISTRIBUTOR", null, "0901234567");

        assertThat(catchThrowableOfType(ValidationFailedException.class, () -> service.submit(null, true)).getErrors())
                .containsOnlyKeys("businessRegNo", "documents.BUSINESS_REGISTRATION");
    }

    @Test
    void consentIsRequired() {
        stored(verified());

        assertThat(catchThrowableOfType(ValidationFailedException.class, () -> service.submit(null, false)).getErrors())
                .containsOnlyKeys("consent");
    }

    @Test
    void aNewPhoneNumberKeepsTheProfileVerified() {
        stored(verified());

        save("Nong san Xanh", "DISTRIBUTOR", "0312345678", "0908888888");

        verify(buyers, never()).saveReview(any(), any());
        BuyerRow row = buyers.find("b1").orElseThrow();
        assertThat(row.businessPhone()).isEqualTo("0908888888");
        assertThat(row.repPhone()).isEqualTo("0977777777");
        assertThat(row.businessRegNo()).isEqualTo("GP-0042");
    }

    @Test
    void legalDetailsWaitWhilePurchasesAreOpen() {
        stored(verified());
        when(buyers.hasOpenCommitments("b1")).thenReturn(true);

        assertThat(catchThrowableOfType(ResponseStatusException.class, () -> save("Another name", "DISTRIBUTOR", "0312345678", "0901234567"))
                .getStatusCode().value()).isEqualTo(409);
        verify(buyers, never()).saveReview(any(), any());
    }

    @Test
    void aNewFileTakesThePlaceOfTheOneNotCheckedYet() {
        stored(empty());
        var waiting = file("BUSINESS_REGISTRATION", "PENDING");
        var accepted = file("BUSINESS_REGISTRATION", "ACCEPTED");
        when(documents.active(Scope.BUYER, "b1")).thenReturn(List.of(waiting, accepted));
        when(storage.store(any())).thenReturn(new DocumentStorage.StoredFile("k", "reg.pdf", "application/pdf", 10));

        service.upload(null, "BUSINESS_REGISTRATION", null, null);

        verify(documents).markRemoved(Scope.BUYER, waiting.id());
        verify(documents, never()).markRemoved(Scope.BUYER, accepted.id());
    }
}

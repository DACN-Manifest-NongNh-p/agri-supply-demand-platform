package com.agrisupply.platform.service;

import static com.agrisupply.platform.service.VerificationFixtures.file;
import static com.agrisupply.platform.service.VerificationFixtures.profile;
import static com.agrisupply.platform.service.VerificationFixtures.profiles;
import static com.agrisupply.platform.service.VerificationFixtures.review;
import static com.agrisupply.platform.service.VerificationFixtures.signedIn;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.dto.VerificationDtos.ProfileData;
import com.agrisupply.platform.dto.VerificationDtos.SupplierProfileRequest;
import com.agrisupply.platform.dto.VerificationDtos.VerificationSubmitRequest;
import com.agrisupply.platform.exception.ValidationFailedException;
import com.agrisupply.platform.repository.ProductionAreaRepository;
import com.agrisupply.platform.repository.ProductionAreaRepository.AreaRow;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplierRepository.SupplierRow;
import com.agrisupply.platform.repository.VerificationDocumentRepository;
import com.agrisupply.platform.repository.VerificationDocumentRepository.Scope;
import com.agrisupply.platform.repository.VerificationHistoryRepository;
import com.agrisupply.platform.repository.VerificationProfileRepository;

class SupplierOnboardingServiceTest {

    private static final UUID AREA = UUID.randomUUID();
    private static final ProfileData EMPTY = new ProfileData(farmer("Nguyen Van Hoa", "0912345678"), null, null, List.of());

    private final UserService users = signedIn("s1");
    private final SupplierRepository suppliers = mock(SupplierRepository.class);
    private final ProductionAreaRepository areas = mock(ProductionAreaRepository.class);
    private final VerificationDocumentRepository documents = mock(VerificationDocumentRepository.class);
    private final VerificationHistoryRepository history = mock(VerificationHistoryRepository.class);
    private final VerificationProfileRepository table = mock(VerificationProfileRepository.class);
    private final VerificationProfileService profiles = profiles(users, table);
    private final VerificationViews views = mock(VerificationViews.class);
    private final SupplierOnboardingService service = new SupplierOnboardingService(users, suppliers, areas,
            new ProductionAreaService(users, suppliers, areas, documents, history, mock(DocumentStorage.class), views, profiles),
            documents, history, profiles, views);

    /** A supplier verified on the details below. */
    private void verifiedFarmer() {
        when(suppliers.findForUpdate("s1")).thenReturn(Optional.of(new SupplierRow("s1", "INDIVIDUAL_FARMER", "Nguyen Van Hoa", "My Xuong",
                "Nguyen Van Hoa", "0912345678", "s1@example.test", null, null, null, "087082004312", review("VERIFIED"))));
        when(documents.active(Scope.SUPPLIER, "s1")).thenReturn(List.of(file("IDENTITY_CARD", "ACCEPTED")));
    }

    private static SupplierProfileRequest farmer(String name, String phone) {
        return new SupplierProfileRequest("INDIVIDUAL_FARMER", name, null, null, phone, null, null, null, null, "087082004312");
    }

    private ProfileData sent(String name, int major, int minor, UUID area) {
        var data = ArgumentCaptor.forClass(ProfileData.class);
        verify(table).insert(eq("s1"), eq("SUPPLIER"), eq(name), eq(major), eq(minor), eq(area), data.capture());
        return data.getValue();
    }

    private void supplier(String type, String representative, String taxCode, String... papers) {
        when(suppliers.findForUpdate("s1")).thenReturn(Optional.of(new SupplierRow("s1", type, "Nguyen Van Hoa", null, null,
                "0912345678", null, representative, taxCode, taxCode, "087082004312", review("NOT_SUBMITTED"))));
        when(documents.active(Scope.SUPPLIER, "s1")).thenReturn(Stream.of(papers).map(type1 -> file(type1, "PENDING")).toList());
    }

    private void area(String owner, String status, String puc, String... papers) {
        when(areas.findForUpdate(AREA)).thenReturn(Optional.of(new AreaRow(AREA, "PA-1", owner, "Vườn 1", "Dong Thap", "My Xuong",
                "Ap My Thanh", "MANUAL", null, null, null, new BigDecimal("2.5"), "OTHER", puc, false, false, false, null, null, null,
                review(status))));
        when(documents.active(Scope.AREA, AREA)).thenReturn(Stream.of(papers).map(type -> file(type, "PENDING")).toList());
    }

    private void submit(Boolean consent) {
        service.submit(null, new VerificationSubmitRequest(AREA, consent, "First profile", false, null));
    }

    private ValidationFailedException refused(Boolean consent) {
        ValidationFailedException failure = catchThrowableOfType(ValidationFailedException.class, () -> submit(consent));
        verify(suppliers, never()).saveReview(any(), any());
        verify(areas, never()).saveReview(any(), any());
        verify(table, never()).insert(any(), any(), any(), anyInt(), anyInt(), any(), any());
        return failure;
    }

    @Test
    void aFarmerWithoutAreaPapersIsSentAloneWithTheAreaAsContactAddress() {
        supplier("INDIVIDUAL_FARMER", null, null, "IDENTITY_CARD");
        area("s1", "NOT_SUBMITTED", null);

        submit(true);

        verify(suppliers).saveReview(eq("s1"), argThat(r -> "PENDING_VERIFICATION".equals(r.status())));
        verify(areas, never()).saveReview(any(), any());
        var details = ArgumentCaptor.forClass(SupplierProfileRequest.class);
        verify(suppliers).updateDetails(eq("s1"), details.capture());
        assertThat(sent("First profile", 1, 0, AREA).supplier()).isEqualTo(details.getValue());
        assertThat(details.getValue().address()).isEqualTo("Ap My Thanh, My Xuong, Dong Thap");
        assertThat(details.getValue().contactName()).isEqualTo("Nguyen Van Hoa");
        assertThat(details.getValue().contactEmail()).isEqualTo("s1@example.test");
    }

    @Test
    void anAreaWithALandPaperGoesToTheQueueToo() {
        supplier("INDIVIDUAL_FARMER", null, null, "IDENTITY_CARD");
        area("s1", "NOT_SUBMITTED", null, "LAND_USE_PROOF");

        submit(true);

        verify(suppliers).saveReview(eq("s1"), argThat(r -> "PENDING_VERIFICATION".equals(r.status())));
        verify(areas).saveReview(eq(AREA), argThat(r -> "PENDING_VERIFICATION".equals(r.status())));
    }

    @Test
    void anAreaAlreadyVerifiedIsLeftAlone() {
        supplier("INDIVIDUAL_FARMER", null, null, "IDENTITY_CARD");
        area("s1", "VERIFIED", "VN-1", "LAND_USE_PROOF");

        submit(true);

        verify(areas, never()).saveReview(any(), any());
    }

    @Test
    void allProblemsAreReportedAtOnceAndNothingChanges() {
        supplier("COOPERATIVE", "Nguyen Van Hoa", null, "IDENTITY_CARD");
        area("s1", "NOT_SUBMITTED", "VN-1", "LAND_USE_PROOF");

        assertThat(refused(true).getErrors()).containsOnlyKeys("taxCode", "documents.COOPERATIVE_CERT", "area.documents.PUC_CERTIFICATE");
    }

    @Test
    void consentIsRequired() {
        supplier("INDIVIDUAL_FARMER", null, null, "IDENTITY_CARD");
        area("s1", "NOT_SUBMITTED", null);

        assertThat(refused(false).getErrors()).containsOnlyKeys("consent");
    }

    @Test
    void somebodyElsesAreaIsNotFound() {
        supplier("INDIVIDUAL_FARMER", null, null, "IDENTITY_CARD");
        area("s2", "NOT_SUBMITTED", null);

        assertThat(catchThrowableOfType(ResponseStatusException.class, () -> submit(true)).getStatusCode().value()).isEqualTo(404);
    }

    @Test
    void aProfileNeedsAName() {
        supplier("INDIVIDUAL_FARMER", null, null, "IDENTITY_CARD");
        area("s1", "NOT_SUBMITTED", null);

        var failure = catchThrowableOfType(ValidationFailedException.class,
                () -> service.submit(null, new VerificationSubmitRequest(AREA, true, " ", true, null)));

        assertThat(failure.getErrors()).containsOnlyKeys("profileName");
    }

    @Test
    void oneProfileWaitsAtATime() {
        supplier("INDIVIDUAL_FARMER", null, null, "IDENTITY_CARD");
        area("s1", "NOT_SUBMITTED", null);
        when(table.byOwner("s1")).thenReturn(List.of(profile("s1", "1.0", "PENDING_VERIFICATION", AREA, EMPTY)));

        assertThat(catchThrowableOfType(ResponseStatusException.class, () -> submit(true)).getStatusCode().value()).isEqualTo(409);
    }

    @Test
    void anAnswerToTheCoordinatorIsAnEditOfTheSameProfile() {
        supplier("INDIVIDUAL_FARMER", null, null, "IDENTITY_CARD");
        area("s1", "NOT_SUBMITTED", null);
        when(table.byOwner("s1")).thenReturn(List.of(profile("s1", "2.1", "NEEDS_ADDITIONAL_INFORMATION", AREA, EMPTY)));

        submit(true);

        sent("First profile", 2, 2, AREA);
    }

    @Test
    void aVerifiedSupplierKeepsTheApprovedDetailsUntilTheNewProfileIsApproved() {
        verifiedFarmer();
        when(table.byOwner("s1")).thenReturn(List.of(profile("s1", "1.3", "VERIFIED", AREA, EMPTY)));

        service.submit(null, new VerificationSubmitRequest(null, true, "New name", true, farmer("Nguyen Van Binh", "0987654321")));

        assertThat(sent("New name", 2, 0, null).supplier().legalName()).isEqualTo("Nguyen Van Binh");
        verify(suppliers, never()).saveReview(any(), any());
        verify(suppliers).updateDetails(eq("s1"), argThat(r -> "Nguyen Van Hoa".equals(r.legalName()) && "0987654321".equals(r.contactPhone())));
    }

    @Test
    void theNewestPaperOfEachTypeIsSent() {
        verifiedFarmer();
        var approved = file("IDENTITY_CARD", "ACCEPTED");
        var renewed = file("IDENTITY_CARD", "PENDING");
        when(documents.active(Scope.SUPPLIER, "s1")).thenReturn(List.of(approved, renewed));

        service.submit(null, new VerificationSubmitRequest(null, true, "New card", true, null));

        assertThat(sent("New card", 1, 0, null).documentIds()).containsExactly(renewed.id());
    }
}

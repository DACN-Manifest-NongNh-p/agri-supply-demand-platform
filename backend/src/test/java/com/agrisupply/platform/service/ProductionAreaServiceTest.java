package com.agrisupply.platform.service;

import static com.agrisupply.platform.service.VerificationFixtures.file;
import static com.agrisupply.platform.service.VerificationFixtures.profile;
import static com.agrisupply.platform.service.VerificationFixtures.profiles;
import static com.agrisupply.platform.service.VerificationFixtures.review;
import static com.agrisupply.platform.service.VerificationFixtures.signedIn;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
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

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.dto.VerificationDtos.AreaRequest;
import com.agrisupply.platform.dto.VerificationDtos.ProfileData;
import com.agrisupply.platform.exception.ValidationFailedException;
import com.agrisupply.platform.repository.ProductionAreaRepository;
import com.agrisupply.platform.repository.ProductionAreaRepository.AreaRow;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplierRepository.SupplierRow;
import com.agrisupply.platform.repository.VerificationDocumentRepository;
import com.agrisupply.platform.repository.VerificationDocumentRepository.DocumentRow;
import com.agrisupply.platform.repository.VerificationDocumentRepository.Scope;
import com.agrisupply.platform.repository.VerificationHistoryRepository;
import com.agrisupply.platform.repository.VerificationProfileRepository;

class ProductionAreaServiceTest {

    private static final UUID AREA = UUID.randomUUID();
    private static final ProfileData DATA = new ProfileData(null, null, null, List.of());

    private final UserService users = signedIn("s1");
    private final SupplierRepository suppliers = mock(SupplierRepository.class);
    private final ProductionAreaRepository areas = mock(ProductionAreaRepository.class);
    private final VerificationDocumentRepository documents = mock(VerificationDocumentRepository.class);
    private final VerificationProfileRepository table = mock(VerificationProfileRepository.class);
    private final ProductionAreaService service = new ProductionAreaService(users, suppliers, areas, documents,
            mock(VerificationHistoryRepository.class), mock(DocumentStorage.class), mock(VerificationViews.class), profiles(users, table));

    private void stored(String identity, String area) {
        when(suppliers.findForUpdate("s1")).thenReturn(Optional.of(new SupplierRow("s1", "INDIVIDUAL_FARMER", "Nguyen Van Hoa", null, null,
                "0912345678", null, null, null, null, "087082004312", review(identity))));
        when(areas.findForUpdate(AREA)).thenReturn(Optional.of(new AreaRow(AREA, "PA-1", "s1", "Vườn 2", "Dong Thap", "My Xuong",
                "Ap My Thanh", "MANUAL", null, null, null, new BigDecimal("2.5"), "OTHER", null, false, false, false, null, null, null,
                review(area))));
        when(documents.active(Scope.AREA, AREA)).thenReturn(List.of(file("LAND_USE_PROOF", "ACCEPTED")));
    }

    private void save(String name, String hectares) {
        service.update(null, AREA, new AreaRequest(name, "Dong Thap", "My Xuong", "Ap My Thanh", "MANUAL", null, null, null,
                new BigDecimal(hectares), null, null, null));
    }

    private static int status(Runnable call) {
        return catchThrowableOfType(ResponseStatusException.class, call::run).getStatusCode().value();
    }

    @Test
    void aLaterAreaIsANewProfileOfAVerifiedSupplier() {
        stored("VERIFIED", "NOT_SUBMITTED");
        when(table.byOwner("s1")).thenReturn(List.of(profile("s1", "1.1", "VERIFIED", null, DATA)));

        service.submit(null, AREA);

        verify(table).insert(eq("s1"), eq("SUPPLIER"), eq("Bổ sung Vườn 2"), eq(2), eq(0), eq(AREA), any());
        verify(areas).saveReview(eq(AREA), argThat(r -> "PENDING_VERIFICATION".equals(r.status())));
    }

    @Test
    void anAreaWaitsForTheIdentity() {
        stored("NEEDS_ADDITIONAL_INFORMATION", "NOT_SUBMITTED");

        assertThat(status(() -> service.submit(null, AREA))).isEqualTo(409);
    }

    @Test
    void aNewSizeOfAVerifiedAreaWaitsInAProfile() {
        stored("VERIFIED", "VERIFIED");

        save("Vườn 2", "4");

        verify(table).insert(eq("s1"), eq("SUPPLIER"), eq("Cập nhật Vườn 2"), eq(1), eq(0), eq(AREA),
                argThat(d -> new BigDecimal("4").equals(d.area().totalAreaHa())));
        verify(areas, never()).updateDetails(any(), any());
        verify(areas, never()).saveReview(any(), any());
    }

    @Test
    void aNewNameIsSavedAtOnce() {
        stored("VERIFIED", "VERIFIED");

        save("Vườn xoài", "2.50");

        verify(areas).updateDetails(eq(AREA), argThat(a -> "Vườn xoài".equals(a.areaName())));
    }

    private void draft(String puc, DocumentRow... papers) {
        stored("VERIFIED", "NOT_SUBMITTED");
        when(areas.findForUpdate(AREA)).thenReturn(Optional.of(new AreaRow(AREA, "PA-1", "s1", "Vườn 2", "Dong Thap", "My Xuong",
                "Ap My Thanh", "MANUAL", null, null, null, new BigDecimal("2.5"), "OTHER", puc, false, false, false, null, null,
                null, review("NOT_SUBMITTED"))));
        when(documents.active(Scope.AREA, AREA)).thenReturn(List.of(papers));
        when(table.byOwner("s1")).thenReturn(List.of(profile("s1", "1.1", "VERIFIED", null, DATA)));
    }

    @Test
    void aNewAreaNeedsNoCrops() {
        when(suppliers.find("s1")).thenReturn(Optional.of(new SupplierRow("s1", "INDIVIDUAL_FARMER", null, null, null, null, null,
                null, null, null, null, review("NOT_SUBMITTED"))));
        when(areas.insert("s1")).thenReturn(AREA);

        service.create(null, new AreaRequest(null, "Dong Thap", "My Xuong", null, null, null, null, null, new BigDecimal("1"),
                null, null, null));

        verify(areas).replaceCrops(AREA, List.of());
    }

    @Test
    void thePucCertificateAloneIsEnoughToSend() {
        draft("VN-1", file("PUC_CERTIFICATE", "PENDING"));

        service.submit(null, AREA);

        verify(areas).saveReview(eq(AREA), argThat(r -> "PENDING_VERIFICATION".equals(r.status())));
    }

    @Test
    void anAreaWithoutAPaperAsksForOne() {
        draft(null);

        ValidationFailedException refused = catchThrowableOfType(ValidationFailedException.class, () -> service.submit(null, AREA));

        assertThat(refused.getErrors()).containsOnlyKeys("documents.LAND_USE_PROOF");
    }

    @Test
    void anAreaInTheQueueIsNotEdited() {
        stored("VERIFIED", "VERIFIED");
        when(table.byOwner("s1")).thenReturn(List.of(profile("s1", "2.0", "PENDING_VERIFICATION", AREA, DATA)));

        assertThat(status(() -> save("Vườn xoài", "2.5"))).isEqualTo(409);
    }
}

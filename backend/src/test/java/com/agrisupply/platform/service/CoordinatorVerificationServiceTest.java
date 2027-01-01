package com.agrisupply.platform.service;

import static com.agrisupply.platform.service.VerificationFixtures.file;
import static com.agrisupply.platform.service.VerificationFixtures.profile;
import static com.agrisupply.platform.service.VerificationFixtures.review;
import static com.agrisupply.platform.service.VerificationFixtures.signedIn;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.dto.VerificationDtos.AreaRequest;
import com.agrisupply.platform.dto.VerificationDtos.BuyerProfileRequest;
import com.agrisupply.platform.dto.VerificationDtos.ProfileData;
import com.agrisupply.platform.dto.VerificationDtos.ProfileDecisionRequest;
import com.agrisupply.platform.dto.VerificationDtos.SupplierProfileRequest;
import com.agrisupply.platform.exception.ValidationFailedException;
import com.agrisupply.platform.repository.BuyerRepository;
import com.agrisupply.platform.repository.BuyerRepository.BuyerRow;
import com.agrisupply.platform.repository.ProductionAreaRepository;
import com.agrisupply.platform.repository.ProductionAreaRepository.AreaRow;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplierRepository.SupplierRow;
import com.agrisupply.platform.repository.VerificationDocumentRepository;
import com.agrisupply.platform.repository.VerificationDocumentRepository.DocumentRow;
import com.agrisupply.platform.repository.VerificationDocumentRepository.Scope;
import com.agrisupply.platform.repository.VerificationHistoryRepository;
import com.agrisupply.platform.repository.VerificationProfileRepository;
import com.agrisupply.platform.repository.VerificationProfileRepository.ProfileRow;

class CoordinatorVerificationServiceTest {

    private static final UUID AREA = UUID.randomUUID();
    private static final SupplierProfileRequest SENT = new SupplierProfileRequest("INDIVIDUAL_FARMER", "Nguyen Van Binh", "My Xuong",
            "Nguyen Van Binh", "0900000000", "old@example.test", null, null, null, "087082004312");

    private final VerificationProfileRepository table = mock(VerificationProfileRepository.class);
    private final SupplierRepository suppliers = mock(SupplierRepository.class);
    private final ProductionAreaRepository areas = mock(ProductionAreaRepository.class);
    private final BuyerRepository buyers = mock(BuyerRepository.class);
    private final VerificationDocumentRepository documents = mock(VerificationDocumentRepository.class);
    private final VerificationHistoryRepository history = mock(VerificationHistoryRepository.class);
    private final PlatformRuleService rules = mock(PlatformRuleService.class);
    private final NotificationService notifications = mock(NotificationService.class);
    private final CoordinatorVerificationService service = new CoordinatorVerificationService(signedIn("c1"), table, suppliers, areas,
            buyers, documents, history, mock(DocumentStorage.class), rules, notifications);

    private final DocumentRow card = file("IDENTITY_CARD", "PENDING");
    private final DocumentRow land = file("LAND_USE_PROOF", "PENDING");

    @BeforeEach
    void setUp() {
        when(rules.value(any())).thenReturn(new BigDecimal("48"));
        when(documents.byIds(eq(Scope.SUPPLIER), any())).thenReturn(List.of(card));
    }

    private ProfileRow supplierProfile(String identityStatus, String areaStatus, String profileStatus) {
        when(suppliers.findForUpdate("s1")).thenReturn(Optional.of(new SupplierRow("s1", "INDIVIDUAL_FARMER", "Nguyen Van Hoa", "My Xuong",
                "Nguyen Van Hoa", "0912345678", "s1@example.test", null, null, null, "087082004312", review(identityStatus))));
        when(areas.findForUpdate(AREA)).thenReturn(Optional.of(new AreaRow(AREA, "PA-1", "s1", "Vườn 1", "Dong Thap", "My Xuong",
                "Ap My Thanh", "MANUAL", null, null, null, new BigDecimal("2.5"), "OTHER", null, false, false, false, null, null, null,
                review(areaStatus))));
        AreaRequest area = new AreaRequest("Vườn 1", "Dong Thap", "My Xuong", "Ap My Thanh", "MANUAL", null, null, null,
                new BigDecimal("3"), "OTHER", null, null);
        return stored(profile("s1", "1.0", profileStatus, AREA, new ProfileData(SENT, area, null, List.of(card.id(), land.id()))));
    }

    private ProfileRow stored(ProfileRow row) {
        when(table.findForUpdate(row.id())).thenReturn(Optional.of(row));
        when(table.find(row.id())).thenReturn(Optional.of(row));
        when(table.byOwner(row.ownerId())).thenReturn(List.of(row));
        return row;
    }

    private void decide(ProfileRow profile, String decision, String note) {
        service.decide(null, profile.id(), new ProfileDecisionRequest(decision, note));
    }

    @Test
    void approvingASupplierApprovesTheGardenWithItsLandPaper() {
        ProfileRow profile = supplierProfile("PENDING_VERIFICATION", "PENDING_VERIFICATION", "PENDING_VERIFICATION");
        when(documents.byIds(eq(Scope.AREA), any())).thenReturn(List.of(land));

        decide(profile, "VERIFIED", "not kept");

        verify(suppliers).saveReview(eq("s1"), argThat(r -> "VERIFIED".equals(r.status())));
        verify(areas).saveReview(eq(AREA), argThat(r -> "VERIFIED".equals(r.status())));
        verify(areas).setConfirmations(AREA, false, true);
        verify(documents).review(Scope.SUPPLIER, card.id(), "ACCEPTED", "c1", null);
        verify(documents).review(Scope.AREA, land.id(), "ACCEPTED", "c1", null);
        verify(table).decide(profile.id(), "VERIFIED", null, "c1");
        verify(notifications).notify(eq("s1"), contains("was approved"), eq(null), eq("/supplier/verification"));
    }

    @Test
    void aGardenWithoutAPaperStaysDeclared() {
        ProfileRow profile = supplierProfile("PENDING_VERIFICATION", "NOT_SUBMITTED", "PENDING_VERIFICATION");

        decide(profile, "VERIFIED", null);

        verify(suppliers).saveReview(eq("s1"), argThat(r -> "VERIFIED".equals(r.status())));
        verify(areas, never()).saveReview(any(), any());
    }

    @Test
    void approvalPutsNewLegalDetailsIntoEffectAndKeepsTodaysContact() {
        ProfileRow profile = supplierProfile("VERIFIED", "VERIFIED", "PENDING_VERIFICATION");

        decide(profile, "VERIFIED", null);

        verify(suppliers).updateDetails(eq("s1"), argThat(r -> "Nguyen Van Binh".equals(r.legalName()) && "0912345678".equals(r.contactPhone())));
        verify(areas).updateDetails(eq(AREA), argThat(a -> new BigDecimal("3").equals(a.totalAreaHa())));
        verify(areas, never()).replaceCrops(any(), any());
    }

    @Test
    void aRejectedLaterProfileLeavesTheVerifiedAccountAlone() {
        ProfileRow profile = supplierProfile("VERIFIED", "VERIFIED", "PENDING_VERIFICATION");

        decide(profile, "REJECTED", "The card is not readable");

        verify(suppliers, never()).saveReview(any(), any());
        verify(suppliers, never()).updateDetails(any(), any());
        verify(areas, never()).saveReview(any(), any());
        verify(table).decide(profile.id(), "REJECTED", "The card is not readable", "c1");
        verify(notifications).notify(eq("s1"), contains("was rejected"), eq("The card is not readable"), any());
    }

    @Test
    void sendingBackNeedsANoteAndADecidedProfileIsFinal() {
        ProfileRow waiting = supplierProfile("PENDING_VERIFICATION", "NOT_SUBMITTED", "PENDING_VERIFICATION");
        assertThat(catchThrowableOfType(ValidationFailedException.class, () -> decide(waiting, "NEEDS_ADDITIONAL_INFORMATION", " ")).getErrors())
                .containsOnlyKeys("note");

        ProfileRow decided = supplierProfile("VERIFIED", "NOT_SUBMITTED", "VERIFIED");
        assertThat(catchThrowableOfType(ResponseStatusException.class, () -> decide(decided, "REJECTED", "Late")).getStatusCode().value())
                .isEqualTo(409);
        verifyNoInteractions(notifications);
    }

    @Test
    void aBuyerIsApprovedInOneStep() {
        when(buyers.findForUpdate("b1")).thenReturn(Optional.of(new BuyerRow("b1", "Nong san Xanh", "OTHER", null, null, null, null, null,
                "b1@example.test", "0901234567", "VN", "Ho Chi Minh City", "Tan Thuan", "25 Huynh Tan Phat", null, "Tran Minh Anh", null, null,
                null, "LEGAL_REPRESENTATIVE", null, null, null, review("PENDING_VERIFICATION"))));
        BuyerProfileRequest sent = new BuyerProfileRequest("Nong san Xanh", "OTHER", null, null, null, null, null, null, "0901234567", "VN",
                "Ho Chi Minh City", "Tan Thuan", "25 Huynh Tan Phat", null, "Tran Minh Anh", null, null, null, "LEGAL_REPRESENTATIVE", null,
                null, null, null);
        DocumentRow id = file("REPRESENTATIVE_DOCUMENT", "PENDING");
        ProfileRow profile = stored(profile("b1", "1.0", "PENDING_VERIFICATION", null, new ProfileData(null, null, sent, List.of(id.id()))));

        assertThat(catchThrowableOfType(ValidationFailedException.class, () -> decide(profile, "VERIFIED", null)).getErrors())
                .containsOnlyKeys("documents.REPRESENTATIVE_DOCUMENT");

        when(documents.byIds(eq(Scope.BUYER), any())).thenReturn(List.of(id));
        decide(profile, "VERIFIED", null);

        verify(buyers).saveReview(eq("b1"), argThat(r -> "VERIFIED".equals(r.status())));
        verify(history).insertBuyerCheck("b1", 1, "c1", "BUSINESS", "PASSED", null, null);
        verify(history).insertBuyerCheck("b1", 1, "c1", "REPRESENTATIVE", "PASSED", null, null);
        verify(notifications).notify(eq("b1"), contains("was approved"), eq(null), eq("/buyer/company"));
    }
}

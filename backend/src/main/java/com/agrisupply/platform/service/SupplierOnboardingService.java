package com.agrisupply.platform.service;

import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.agrisupply.platform.domain.VerificationTypes.Status;
import com.agrisupply.platform.domain.VerificationTypes.SubjectType;
import com.agrisupply.platform.domain.VerificationTypes.SupplierType;
import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.dto.VerificationDtos.AreaRequest;
import com.agrisupply.platform.dto.VerificationDtos.ProfileData;
import com.agrisupply.platform.dto.VerificationDtos.SupplierProfileRequest;
import com.agrisupply.platform.dto.VerificationDtos.VerificationSubmitRequest;
import com.agrisupply.platform.dto.VerificationDtos.VerificationSubmitView;
import com.agrisupply.platform.exception.FieldErrors;
import com.agrisupply.platform.repository.ProductionAreaRepository;
import com.agrisupply.platform.repository.ProductionAreaRepository.AreaRow;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplierRepository.SupplierRow;
import com.agrisupply.platform.repository.VerificationDocumentRepository;
import com.agrisupply.platform.repository.VerificationDocumentRepository.DocumentRow;
import com.agrisupply.platform.repository.VerificationDocumentRepository.Scope;
import com.agrisupply.platform.repository.VerificationHistoryRepository;
import com.agrisupply.platform.repository.VerificationProfileRepository.ProfileRow;

/**
 * A supplier's submission: one named profile with the identity and a production area. The area's origin is checked only
 * when it has a paper; without one the supplier can still sell, with the origin shown as declared. A verified supplier
 * keeps trading on the approved data: the new data waits in the profile.
 */
@Service
public class SupplierOnboardingService {

    private static final int ADDRESS_LENGTH = 500;

    private final UserService users;
    private final SupplierRepository suppliers;
    private final ProductionAreaRepository areas;
    private final ProductionAreaService areaService;
    private final VerificationDocumentRepository documents;
    private final VerificationHistoryRepository history;
    private final VerificationProfileService profiles;
    private final VerificationViews views;

    public SupplierOnboardingService(UserService users, SupplierRepository suppliers, ProductionAreaRepository areas,
                                     ProductionAreaService areaService, VerificationDocumentRepository documents,
                                     VerificationHistoryRepository history, VerificationProfileService profiles, VerificationViews views) {
        this.users = users;
        this.suppliers = suppliers;
        this.areas = areas;
        this.areaService = areaService;
        this.documents = documents;
        this.history = history;
        this.profiles = profiles;
        this.views = views;
    }

    /** Every problem of the identity, its papers and the area is reported at once, before any status changes. */
    @Transactional
    public VerificationSubmitView submit(Jwt jwt, VerificationSubmitRequest request) {
        UserView me = users.sync(jwt);
        SupplierRow live = suppliers.findForUpdate(me.id())
                .orElseThrow(() -> VerificationWorkflow.conflict("Fill in the profile before submitting it"));
        AreaRow area = request.areaId() == null ? null : ownArea(me.id(), request.areaId());
        profiles.requireSubmittable(me.id());

        boolean verified = VerificationWorkflow.status(live.review()) == Status.VERIFIED;
        boolean asNew = Boolean.TRUE.equals(request.newProfile());
        SupplierProfileRequest details = withDefaults(request.identity() == null ? VerificationRules.of(live)
                : SupplierVerificationService.checked(request.identity(), live, me), area, me);
        List<DocumentRow> papers = documents.active(Scope.SUPPLIER, me.id());
        List<DocumentRow> areaPapers = area == null ? List.of() : documents.active(Scope.AREA, area.id());

        FieldErrors errors = new FieldErrors();
        VerificationProfileService.checkName(request.profileName(), errors);
        VerificationRules.supplierComplete(details, papers, errors);
        boolean areaChecked = area != null && VerificationWorkflow.status(area.review()) == Status.VERIFIED;
        if (!areaChecked && (area != null || !verified)) {
            areaProblems(area, areaPapers, errors);
        }
        if (!Boolean.TRUE.equals(request.consent())) {
            errors.add("consent", "Agree to the processing of personal data to continue");
        }
        errors.throwIfAny("The profile is not complete");

        ProfileData data = new ProfileData(details, area == null ? null : areaData(me.id(), area, asNew), null,
                VerificationRules.sentDocuments(Stream.concat(papers.stream(), areaPapers.stream()).toList()));
        int number = profiles.submit(me.id(), "SUPPLIER", request.profileName(), asNew, area == null ? null : area.id(), data);
        if (verified) {
            suppliers.updateDetails(me.id(), withPhone(VerificationRules.of(live), details.contactPhone()));
        } else {
            suppliers.updateDetails(me.id(), details);
            suppliers.saveReview(me.id(), VerificationWorkflow.submitted(live.review(), Instant.now(), null));
        }
        history.event(SubjectType.SUPPLIER_IDENTITY, me.id(), number, asNew ? "SUBMITTED" : "RESUBMITTED", me.id(), "SUPPLIER",
                VerificationWorkflow.CONSENT);
        if (area != null && !areaChecked && VerificationRules.hasOriginPaper(areaPapers)) {
            areaService.submitForOrigin(me.id(), area, VerificationWorkflow.CONSENT);
        }
        return new VerificationSubmitView(views.supplier(me.id()), area == null ? null : views.area(area.id()));
    }

    /** The changes to a verified area that a coordinator sent back are kept; any other area is sent as it is saved. */
    private AreaRequest areaData(String supplierId, AreaRow area, boolean asNew) {
        ProfileRow back = asNew ? null : profiles.sentBack(supplierId);
        return back != null && area.id().equals(back.areaId()) && VerificationWorkflow.status(area.review()) == Status.VERIFIED
                ? back.data().area() : VerificationRules.of(area, null);
    }

    private static void areaProblems(AreaRow area, List<DocumentRow> papers, FieldErrors errors) {
        errors.required("area.province", area == null ? null : area.province());
        errors.required("area.ward", area == null ? null : area.ward());
        errors.required("area.totalAreaHa", area == null ? null : area.totalAreaHa());
        if (area != null && area.puc() != null) {
            FieldErrors missing = new FieldErrors();
            VerificationRules.requireDocuments(VerificationRules.areaDocuments(area.puc()), papers, missing);
            missing.asMap().forEach((key, message) -> errors.add("area." + key, message));
        }
    }

    /** What the form does not ask is taken from what it does: the contact address is the area's. */
    private static SupplierProfileRequest withDefaults(SupplierProfileRequest s, AreaRow area, UserView me) {
        boolean farmer = SupplierType.INDIVIDUAL_FARMER.name().equals(s.supplierType());
        String representative = farmer ? null : s.representative();
        String taxCode = farmer ? null : s.taxCode();
        return new SupplierProfileRequest(s.supplierType(), s.legalName(),
                VerificationRules.firstOf(area == null ? null : address(area), s.address()),
                VerificationRules.firstOf(representative, s.legalName()), s.contactPhone(),
                VerificationRules.firstOf(s.contactEmail(), me.email()), representative, taxCode,
                farmer ? null : VerificationRules.firstOf(s.businessRegNo(), taxCode), s.identityDocNo());
    }

    private static SupplierProfileRequest withPhone(SupplierProfileRequest s, String phone) {
        return new SupplierProfileRequest(s.supplierType(), s.legalName(), s.address(), s.contactName(), phone, s.contactEmail(),
                s.representative(), s.taxCode(), s.businessRegNo(), s.identityDocNo());
    }

    private static String address(AreaRow area) {
        String detail = Objects.equals(area.detailAddress(), area.ward()) ? null : area.detailAddress();
        String line = Stream.of(detail, area.ward(), area.province()).filter(Objects::nonNull).collect(Collectors.joining(", "));
        return line.length() > ADDRESS_LENGTH ? line.substring(0, ADDRESS_LENGTH) : line;
    }

    private AreaRow ownArea(String supplierId, UUID id) {
        return areas.findForUpdate(id).filter(a -> a.supplierId().equals(supplierId))
                .orElseThrow(() -> VerificationWorkflow.notFound("Production area not found"));
    }
}

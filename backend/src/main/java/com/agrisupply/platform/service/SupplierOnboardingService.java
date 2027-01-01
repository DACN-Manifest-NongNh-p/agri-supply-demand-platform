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

import com.agrisupply.platform.domain.PlatformRule;
import com.agrisupply.platform.domain.VerificationTypes.Status;
import com.agrisupply.platform.domain.VerificationTypes.SubjectType;
import com.agrisupply.platform.domain.VerificationTypes.SupplierType;
import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.dto.VerificationDtos.SupplierProfileRequest;
import com.agrisupply.platform.dto.VerificationDtos.VerificationSubmitRequest;
import com.agrisupply.platform.dto.VerificationDtos.VerificationSubmitView;
import com.agrisupply.platform.exception.FieldErrors;
import com.agrisupply.platform.repository.ProductionAreaRepository;
import com.agrisupply.platform.repository.ProductionAreaRepository.AreaRow;
import com.agrisupply.platform.repository.ReviewSql.Review;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplierRepository.SupplierRow;
import com.agrisupply.platform.repository.VerificationDocumentRepository;
import com.agrisupply.platform.repository.VerificationDocumentRepository.DocumentRow;
import com.agrisupply.platform.repository.VerificationDocumentRepository.Scope;
import com.agrisupply.platform.repository.VerificationHistoryRepository;

/**
 * A supplier's single submission: the identity together with the first production area. The area joins the queue only
 * when it has a paper to check; without one the supplier can still sell, with the origin shown as declared.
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
    private final PlatformRuleService rules;
    private final VerificationViews views;

    public SupplierOnboardingService(UserService users, SupplierRepository suppliers, ProductionAreaRepository areas,
                                     ProductionAreaService areaService, VerificationDocumentRepository documents,
                                     VerificationHistoryRepository history, PlatformRuleService rules, VerificationViews views) {
        this.users = users;
        this.suppliers = suppliers;
        this.areas = areas;
        this.areaService = areaService;
        this.documents = documents;
        this.history = history;
        this.rules = rules;
        this.views = views;
    }

    /** Every problem of the identity, its papers and the area is reported at once, before any status changes. */
    @Transactional
    public VerificationSubmitView submit(Jwt jwt, VerificationSubmitRequest request) {
        UserView me = users.sync(jwt);
        SupplierRow supplier = suppliers.findForUpdate(me.id())
                .orElseThrow(() -> VerificationWorkflow.conflict("Fill in the profile before submitting it"));
        AreaRow area = request.areaId() == null ? null : ownArea(me.id(), request.areaId());
        Review review = supplier.review();
        requireSubmittable(me.id(), review);

        SupplierProfileRequest details = withDefaults(supplier, area, me);
        boolean areaOpen = area == null || sendable(area);
        List<DocumentRow> areaPapers = area == null ? List.of() : documents.active(Scope.AREA, area.id());

        FieldErrors errors = new FieldErrors();
        VerificationRules.supplierComplete(filled(supplier, details), documents.active(Scope.SUPPLIER, me.id()), errors);
        if (areaOpen) {
            areaProblems(area, areaPapers, errors);
        }
        if (!Boolean.TRUE.equals(request.consent())) {
            errors.add("consent", "Agree to the processing of personal data to continue");
        }
        errors.throwIfAny("The profile is not complete");

        suppliers.updateDetails(me.id(), details);
        Review next = VerificationWorkflow.submitted(review, Instant.now(), null);
        suppliers.saveReview(me.id(), next);
        history.event(SubjectType.SUPPLIER_IDENTITY, me.id(), next.round(),
                VerificationWorkflow.status(review) == Status.NEEDS_ADDITIONAL_INFORMATION ? "RESUBMITTED" : "SUBMITTED",
                me.id(), "SUPPLIER", VerificationWorkflow.CONSENT);
        if (areaOpen && VerificationRules.hasOriginPaper(areaPapers)) {
            areaService.submitForOrigin(me.id(), area, VerificationWorkflow.CONSENT);
        }
        return new VerificationSubmitView(views.supplier(me.id()), area == null ? null : views.area(area.id()));
    }

    private void requireSubmittable(String supplierId, Review review) {
        Status status = VerificationWorkflow.status(review);
        if (status != Status.NOT_SUBMITTED && status != Status.NEEDS_ADDITIONAL_INFORMATION && status != Status.REJECTED) {
            throw VerificationWorkflow.conflict("The profile is already submitted or verified");
        }
        if (status == Status.REJECTED) {
            Instant at = VerificationWorkflow.resubmitAvailableAt(review, history.lastRejection(supplierId, null),
                    rules.value(PlatformRule.VERIFICATION_RESUBMIT_WAIT_HOURS));
            if (at != null) {
                throw VerificationWorkflow.conflict("The profile can be submitted again from " + at);
            }
        }
    }

    /** An area already reviewed or under review keeps its own course. */
    private static boolean sendable(AreaRow area) {
        Status status = VerificationWorkflow.status(area.review());
        return status == Status.NOT_SUBMITTED || status == Status.NEEDS_ADDITIONAL_INFORMATION;
    }

    private static void areaProblems(AreaRow area, List<DocumentRow> papers, FieldErrors errors) {
        errors.required("area.province", area == null ? null : area.province());
        errors.required("area.ward", area == null ? null : area.ward());
        errors.required("area.totalAreaHa", area == null ? null : area.totalAreaHa());
        if (area != null && area.puc() != null) {
            FieldErrors missing = new FieldErrors();
            VerificationRules.requireDocuments(VerificationRules.areaDocuments(area), papers, missing);
            missing.asMap().forEach((key, message) -> errors.add("area." + key, message));
        }
    }

    /** What the form does not ask is taken from what it does: the contact address is the area's. */
    private static SupplierProfileRequest withDefaults(SupplierRow s, AreaRow area, UserView me) {
        boolean farmer = SupplierType.INDIVIDUAL_FARMER.name().equals(s.supplierType());
        String representative = farmer ? null : s.representative();
        String taxCode = farmer ? null : s.taxCode();
        return new SupplierProfileRequest(s.supplierType(), s.legalName(),
                VerificationRules.firstOf(area == null ? null : address(area), s.address()),
                VerificationRules.firstOf(representative, s.legalName()), s.contactPhone(),
                VerificationRules.firstOf(s.contactEmail(), me.email()), representative, taxCode,
                farmer ? null : VerificationRules.firstOf(s.businessRegNo(), taxCode), s.identityDocNo());
    }

    private static String address(AreaRow area) {
        String detail = Objects.equals(area.detailAddress(), area.ward()) ? null : area.detailAddress();
        String line = Stream.of(detail, area.ward(), area.province()).filter(Objects::nonNull).collect(Collectors.joining(", "));
        return line.length() > ADDRESS_LENGTH ? line.substring(0, ADDRESS_LENGTH) : line;
    }

    private static SupplierRow filled(SupplierRow s, SupplierProfileRequest r) {
        return new SupplierRow(s.userId(), r.supplierType(), r.legalName(), r.address(), r.contactName(), r.contactPhone(),
                r.contactEmail(), r.representative(), r.taxCode(), r.businessRegNo(), r.identityDocNo(), s.review());
    }

    private AreaRow ownArea(String supplierId, UUID id) {
        return areas.findForUpdate(id).filter(a -> a.supplierId().equals(supplierId))
                .orElseThrow(() -> VerificationWorkflow.notFound("Production area not found"));
    }
}

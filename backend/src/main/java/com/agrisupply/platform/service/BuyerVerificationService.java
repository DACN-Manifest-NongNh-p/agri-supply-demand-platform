package com.agrisupply.platform.service;

import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.agrisupply.platform.domain.VerificationTypes;
import com.agrisupply.platform.domain.VerificationTypes.BusinessType;
import com.agrisupply.platform.domain.VerificationTypes.BuyerDocumentType;
import com.agrisupply.platform.domain.VerificationTypes.RepresentativeType;
import com.agrisupply.platform.domain.VerificationTypes.Status;
import com.agrisupply.platform.domain.VerificationTypes.SubjectType;
import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.dto.VerificationDtos.BuyerProfileRequest;
import com.agrisupply.platform.dto.VerificationDtos.BuyerProfileView;
import com.agrisupply.platform.dto.VerificationDtos.BuyerSubmitRequest;
import com.agrisupply.platform.dto.VerificationDtos.ProfileData;
import com.agrisupply.platform.exception.FieldErrors;
import com.agrisupply.platform.repository.BuyerRepository;
import com.agrisupply.platform.repository.BuyerRepository.BuyerRow;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.VerificationDocumentRepository;
import com.agrisupply.platform.repository.VerificationDocumentRepository.DocumentRow;
import com.agrisupply.platform.repository.VerificationDocumentRepository.Scope;
import com.agrisupply.platform.repository.VerificationHistoryRepository;

/** The buyer's own profile: draft, documents, submit, edits and re-verification (SRD01-F04, F06). */
@Service
public class BuyerVerificationService {

    private final UserService users;
    private final BuyerRepository buyers;
    private final SupplierRepository suppliers;
    private final VerificationDocumentRepository documents;
    private final VerificationHistoryRepository history;
    private final DocumentStorage storage;
    private final VerificationProfileService profiles;
    private final VerificationViews views;

    public BuyerVerificationService(UserService users, BuyerRepository buyers, SupplierRepository suppliers,
                                    VerificationDocumentRepository documents, VerificationHistoryRepository history,
                                    DocumentStorage storage, VerificationProfileService profiles, VerificationViews views) {
        this.users = users;
        this.buyers = buyers;
        this.suppliers = suppliers;
        this.documents = documents;
        this.history = history;
        this.storage = storage;
        this.profiles = profiles;
        this.views = views;
    }

    @Transactional
    public BuyerProfileView profile(Jwt jwt) {
        return views.buyer(users.sync(jwt).id());
    }

    /**
     * Saves the draft. Contact and procurement details are free to change at any time. What a coordinator has checked on
     * a VERIFIED profile changes through a new submission, and only once that one is approved.
     */
    @Transactional
    public BuyerProfileView update(Jwt jwt, BuyerProfileRequest input) {
        UserView me = users.sync(jwt);
        BuyerRow before = lockOwn(me.id());
        BuyerProfileRequest request = checked(input, before, me);
        Status status = VerificationWorkflow.status(before.review());
        if (!status.ownerCanEdit()) {
            throw VerificationWorkflow.conflict("The profile is waiting for or under verification and cannot be changed now");
        }
        if (status == Status.VERIFIED) {
            if (!VerificationRules.buyerCriticalChanges(live(before), request).isEmpty()) {
                throw VerificationWorkflow.conflict("Legal details change only through a profile sent for review");
            }
            history.event(SubjectType.BUYER, me.id(), before.review().round(), "EDITED", me.id(), "BUYER",
                    "Contact, description or procurement details changed");
        }
        buyers.updateDetails(me.id(), request);
        return views.buyer(me.id());
    }

    /** Sends a named profile to the queue. A verified buyer keeps trading on the approved data until it is approved. */
    @Transactional
    public BuyerProfileView submit(Jwt jwt, BuyerSubmitRequest request) {
        UserView me = users.sync(jwt);
        BuyerRow before = buyers.findForUpdate(me.id())
                .orElseThrow(() -> VerificationWorkflow.conflict("Fill in the profile before submitting it"));
        profiles.requireSubmittable(me.id());

        BuyerProfileRequest details = request.profile() == null ? live(before) : checked(request.profile(), before, me);
        List<DocumentRow> papers = documents.active(Scope.BUYER, me.id());
        FieldErrors errors = new FieldErrors();
        VerificationProfileService.checkName(request.profileName(), errors);
        VerificationRules.buyerComplete(details, papers, errors);
        if (!Boolean.TRUE.equals(request.consent())) {
            errors.add("consent", "Agree to the processing of personal data to continue");
        }
        errors.throwIfAny("The profile is not complete");

        boolean asNew = Boolean.TRUE.equals(request.newProfile());
        int number = profiles.submit(me.id(), "BUYER", request.profileName(), asNew, null,
                new ProfileData(null, null, details, VerificationRules.sentDocuments(papers)));
        if (VerificationWorkflow.status(before.review()) == Status.VERIFIED) {
            buyers.updateDetails(me.id(), withPhone(live(before), details.businessPhone()));
        } else {
            buyers.updateDetails(me.id(), details);
            buyers.saveReview(me.id(), VerificationWorkflow.submitted(before.review(), Instant.now(), null));
        }
        history.event(SubjectType.BUYER, me.id(), number, asNew ? "SUBMITTED" : "RESUBMITTED", me.id(), "BUYER",
                VerificationWorkflow.CONSENT);
        return views.buyer(me.id());
    }

    @Transactional
    public BuyerProfileView upload(Jwt jwt, String documentType, String description, MultipartFile file) {
        UserView me = users.sync(jwt);
        if (VerificationTypes.parse(BuyerDocumentType.class, documentType) == null) {
            throw new FieldErrors().add("documentType", "Unknown document type: " + documentType).asException();
        }
        String note = VerificationRules.clean(description);
        if (note != null && note.length() > 1000) {
            throw new FieldErrors().add("description", "At most 1000 characters").asException();
        }
        BuyerRow buyer = lockOwn(me.id());
        profiles.requireNoneWaiting(me.id());
        DocumentStorage.StoredFile stored = storage.store(file);
        VerificationRules.replacedBy(documentType, documents.active(Scope.BUYER, me.id()))
                .forEach(d -> documents.markRemoved(Scope.BUYER, d.id()));
        documents.insert(Scope.BUYER, me.id(), documentType, stored.fileName(), stored.key(), stored.contentType(),
                stored.sizeBytes(), note);
        history.event(SubjectType.BUYER, me.id(), buyer.review().round(), "DOCUMENT_ADDED", me.id(), "BUYER",
                documentType + ": " + stored.fileName());
        return views.buyer(me.id());
    }

    /** Types in a document instead of uploading it; a newer declaration of the same type replaces the older one. */
    @Transactional
    public BuyerProfileView declare(Jwt jwt, String documentType, java.util.Map<String, String> fields) {
        UserView me = users.sync(jwt);
        java.util.Map<String, String> details = DocumentFields.validate(Scope.BUYER, documentType, fields);
        BuyerRow buyer = lockOwn(me.id());
        profiles.requireNoneWaiting(me.id());
        if (!"OTHER".equals(documentType)) {
            documents.active(Scope.BUYER, me.id()).stream().filter(d -> documentType.equals(d.documentType()))
                    .forEach(d -> documents.markRemoved(Scope.BUYER, d.id()));
        }
        documents.insertDeclared(Scope.BUYER, me.id(), documentType, details);
        history.event(SubjectType.BUYER, me.id(), buyer.review().round(), "DOCUMENT_ADDED", me.id(), "BUYER", documentType);
        return views.buyer(me.id());
    }

    @Transactional
    public BuyerProfileView removeDocument(Jwt jwt, UUID documentId) {
        UserView me = users.sync(jwt);
        BuyerRow buyer = lockOwn(me.id());
        DocumentRow document = ownDocument(me.id(), documentId);
        Status status = VerificationWorkflow.status(buyer.review());
        if (!status.ownerCanEdit() || status == Status.VERIFIED) {
            throw VerificationWorkflow.conflict("Documents of a submitted or verified profile cannot be removed");
        }
        documents.markRemoved(Scope.BUYER, documentId);
        history.event(SubjectType.BUYER, me.id(), buyer.review().round(), "DOCUMENT_REMOVED", me.id(), "BUYER",
                document.label());
        return views.buyer(me.id());
    }

    @Transactional
    public DocumentStorage.Download download(Jwt jwt, UUID documentId) {
        UserView me = users.sync(jwt);
        DocumentRow document = ownDocument(me.id(), documentId);
        if (!document.hasFile()) {
            throw VerificationWorkflow.notFound("This document has no file");
        }
        return new DocumentStorage.Download(storage.load(document.fileUrl()), document.fileName(), document.contentType());
    }

    /**
     * What the form does not ask. Values already on the profile come first, so that changing only the phone number of a
     * VERIFIED profile changes nothing a coordinator has checked; for the same reason the representative's number then
     * stays as it is.
     */
    private static BuyerProfileRequest withDefaults(BuyerProfileRequest r, BuyerRow before, UserView me) {
        boolean verified = VerificationWorkflow.status(before.review()) == Status.VERIFIED;
        boolean noCode = BusinessType.OTHER.name().equals(r.businessType()) && !r.businessType().equals(before.businessType());
        String taxCode = noCode || r.taxCode() == null ? null : r.taxCode().replaceAll("[\\s-]", "");
        String storedRegNo = taxCode != null && taxCode.equals(before.taxCode()) ? before.businessRegNo() : null;
        String regNo = noCode ? null : VerificationRules.firstOf(r.businessRegNo(), storedRegNo, taxCode);
        return new BuyerProfileRequest(r.businessName(), r.businessType(), regNo, taxCode,
                VerificationRules.firstOf(r.industry(), before.industry()),
                VerificationRules.firstOf(r.businessDescription(), before.businessDescription()),
                VerificationRules.firstOf(r.website(), before.website()),
                VerificationRules.firstOf(r.businessEmail(), before.businessEmail(), me.email()), r.businessPhone(), r.country(),
                r.province(), r.ward(), r.streetAddress(), r.addressPlaceRef(), r.repName(),
                VerificationRules.firstOf(r.repPosition(), before.repPosition()),
                VerificationRules.firstOf(r.repEmail(), before.repEmail(), me.email()),
                VerificationRules.firstOf(r.repPhone(), verified ? before.repPhone() : null, r.businessPhone()),
                VerificationRules.firstOf(r.repType(), before.repType(), RepresentativeType.LEGAL_REPRESENTATIVE.name()),
                r.expectedPurchaseVolume(), r.procurementFrequency(), r.procurementProductIds(), r.preferredProvinces());
    }

    private BuyerProfileRequest live(BuyerRow b) {
        return VerificationRules.of(b, buyers.procurementProducts(b.userId()), buyers.preferredProvinces(b.userId()));
    }

    private BuyerProfileRequest checked(BuyerProfileRequest input, BuyerRow before, UserView me) {
        BuyerProfileRequest request = withDefaults(VerificationRules.clean(input), before, me);
        FieldErrors errors = new FieldErrors();
        VerificationRules.buyerFormat(request, errors);
        List<Long> productIds = request.procurementProductIds().stream().filter(Objects::nonNull).distinct().toList();
        Set<Long> known = new HashSet<>(buyers.activeProducts(productIds));
        if (request.procurementProductIds().stream().anyMatch(id -> id == null || !known.contains(id))) {
            errors.add("procurementProductIds", "Unknown product");
        }
        errors.throwIfAny("Some fields are not valid");
        return request;
    }

    private static BuyerProfileRequest withPhone(BuyerProfileRequest r, String phone) {
        return new BuyerProfileRequest(r.businessName(), r.businessType(), r.businessRegNo(), r.taxCode(), r.industry(),
                r.businessDescription(), r.website(), r.businessEmail(), phone, r.country(), r.province(), r.ward(),
                r.streetAddress(), r.addressPlaceRef(), r.repName(), r.repPosition(), r.repEmail(), r.repPhone(), r.repType(),
                r.expectedPurchaseVolume(), r.procurementFrequency(), r.procurementProductIds(), r.preferredProvinces());
    }

    /** The caller's buyer row, created on first use. One account holds one role (SRD01-D02). */
    private BuyerRow lockOwn(String userId) {
        if (suppliers.exists(userId)) {
            throw VerificationWorkflow.conflict("This account already has a supplier profile; one account holds one role");
        }
        buyers.insertIfMissing(userId);
        return buyers.findForUpdate(userId).orElseThrow();
    }

    private DocumentRow ownDocument(String userId, UUID documentId) {
        return documents.find(Scope.BUYER, documentId)
                .filter(d -> userId.equals(d.owner()) && d.removedAt() == null)
                .orElseThrow(() -> VerificationWorkflow.notFound("Document not found"));
    }
}

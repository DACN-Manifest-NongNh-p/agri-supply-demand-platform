package com.agrisupply.platform.service;

import java.util.UUID;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.agrisupply.platform.domain.VerificationTypes;
import com.agrisupply.platform.domain.VerificationTypes.Status;
import com.agrisupply.platform.domain.VerificationTypes.SubjectType;
import com.agrisupply.platform.domain.VerificationTypes.SupplierDocumentType;
import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.dto.VerificationDtos.SupplierProfileRequest;
import com.agrisupply.platform.dto.VerificationDtos.SupplierProfileView;
import com.agrisupply.platform.exception.FieldErrors;
import com.agrisupply.platform.repository.BuyerRepository;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplierRepository.SupplierRow;
import com.agrisupply.platform.repository.VerificationDocumentRepository;
import com.agrisupply.platform.repository.VerificationDocumentRepository.DocumentRow;
import com.agrisupply.platform.repository.VerificationDocumentRepository.Scope;
import com.agrisupply.platform.repository.VerificationHistoryRepository;

/** The supplier's own identity profile: draft, documents, submit, edits and re-verification (SRD01-F02, F06). */
@Service
public class SupplierVerificationService {

    private final UserService users;
    private final SupplierRepository suppliers;
    private final BuyerRepository buyers;
    private final VerificationDocumentRepository documents;
    private final VerificationHistoryRepository history;
    private final DocumentStorage storage;
    private final VerificationViews views;
    private final VerificationProfileService profiles;

    public SupplierVerificationService(UserService users, SupplierRepository suppliers, BuyerRepository buyers,
                                       VerificationDocumentRepository documents, VerificationHistoryRepository history,
                                       DocumentStorage storage, VerificationViews views,
                                       VerificationProfileService profiles) {
        this.users = users;
        this.suppliers = suppliers;
        this.buyers = buyers;
        this.documents = documents;
        this.history = history;
        this.storage = storage;
        this.views = views;
        this.profiles = profiles;
    }

    @Transactional
    public SupplierProfileView profile(Jwt jwt) {
        return views.supplier(users.sync(jwt).id());
    }

    /**
     * Saves the draft. On a VERIFIED profile only the contact details are saved here: what a coordinator has checked
     * changes through a new submission (SupplierOnboardingService), and only once that one is approved.
     */
    @Transactional
    public SupplierProfileView update(Jwt jwt, SupplierProfileRequest input) {
        UserView me = users.sync(jwt);
        SupplierRow before = lockOwn(me.id());
        SupplierProfileRequest request = checked(input, before, me);
        Status status = VerificationWorkflow.status(before.review());
        if (!status.ownerCanEdit()) {
            throw VerificationWorkflow.conflict("The profile is waiting for or under verification and cannot be changed now");
        }
        if (status == Status.VERIFIED) {
            if (!VerificationRules.supplierCriticalChanges(VerificationRules.of(before), request).isEmpty()) {
                throw VerificationWorkflow.conflict("Legal details change only through a profile sent for review");
            }
            history.event(SubjectType.SUPPLIER_IDENTITY, me.id(), before.review().round(), "EDITED", me.id(), "SUPPLIER",
                    "Contact details changed");
        }
        suppliers.updateDetails(me.id(), request);
        return views.supplier(me.id());
    }

    @Transactional
    public SupplierProfileView upload(Jwt jwt, String documentType, MultipartFile file) {
        UserView me = users.sync(jwt);
        if (VerificationTypes.parse(SupplierDocumentType.class, documentType) == null) {
            throw new FieldErrors().add("documentType", "Unknown document type: " + documentType).asException();
        }
        SupplierRow supplier = lockOwn(me.id());
        profiles.requireNoneWaiting(me.id());
        DocumentStorage.StoredFile stored = storage.store(file);
        VerificationRules.replacedBy(documentType, documents.active(Scope.SUPPLIER, me.id()))
                .forEach(d -> documents.markRemoved(Scope.SUPPLIER, d.id()));
        documents.insert(Scope.SUPPLIER, me.id(), documentType, stored.fileName(), stored.key(), stored.contentType(),
                stored.sizeBytes(), null);
        history.event(SubjectType.SUPPLIER_IDENTITY, me.id(), supplier.review().round(), "DOCUMENT_ADDED", me.id(),
                "SUPPLIER", documentType + ": " + stored.fileName());
        return views.supplier(me.id());
    }

    /** Types in a document instead of uploading it; a newer declaration of the same type replaces the older one. */
    @Transactional
    public SupplierProfileView declare(Jwt jwt, String documentType, java.util.Map<String, String> fields) {
        UserView me = users.sync(jwt);
        java.util.Map<String, String> details = DocumentFields.validate(Scope.SUPPLIER, documentType, fields);
        SupplierRow supplier = lockOwn(me.id());
        profiles.requireNoneWaiting(me.id());
        if (!"OTHER".equals(documentType)) {
            documents.active(Scope.SUPPLIER, me.id()).stream().filter(d -> documentType.equals(d.documentType()))
                    .forEach(d -> documents.markRemoved(Scope.SUPPLIER, d.id()));
        }
        documents.insertDeclared(Scope.SUPPLIER, me.id(), documentType, details);
        history.event(SubjectType.SUPPLIER_IDENTITY, me.id(), supplier.review().round(), "DOCUMENT_ADDED", me.id(),
                "SUPPLIER", documentType);
        return views.supplier(me.id());
    }

    @Transactional
    public SupplierProfileView removeDocument(Jwt jwt, UUID documentId) {
        UserView me = users.sync(jwt);
        SupplierRow supplier = lockOwn(me.id());
        DocumentRow document = ownDocument(me.id(), documentId);
        Status status = VerificationWorkflow.status(supplier.review());
        if (!status.ownerCanEdit() || status == Status.VERIFIED) {
            throw VerificationWorkflow.conflict("Documents of a submitted or verified profile cannot be removed");
        }
        documents.markRemoved(Scope.SUPPLIER, documentId);
        history.event(SubjectType.SUPPLIER_IDENTITY, me.id(), supplier.review().round(), "DOCUMENT_REMOVED", me.id(),
                "SUPPLIER", document.label());
        return views.supplier(me.id());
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

    /** The form does not ask for a contact person, an email or a contact address; each one takes the closest value known. */
    static SupplierProfileRequest checked(SupplierProfileRequest input, SupplierRow before, UserView me) {
        SupplierProfileRequest r = VerificationRules.clean(input);
        FieldErrors errors = new FieldErrors();
        VerificationRules.supplierFormat(r, errors);
        errors.throwIfAny("Some fields are not valid");
        return new SupplierProfileRequest(r.supplierType(), r.legalName(), VerificationRules.firstOf(r.address(), before.address()),
                VerificationRules.firstOf(r.contactName(), r.representative(), r.legalName()), r.contactPhone(),
                VerificationRules.firstOf(r.contactEmail(), before.contactEmail(), me.email()), r.representative(), r.taxCode(),
                r.businessRegNo(), r.identityDocNo());
    }

    /** The caller's supplier row, created on first use. One account holds one role (SRD01-D02). */
    private SupplierRow lockOwn(String userId) {
        if (buyers.exists(userId)) {
            throw VerificationWorkflow.conflict("This account already has a buyer profile; one account holds one role");
        }
        suppliers.insertIfMissing(userId);
        return suppliers.findForUpdate(userId).orElseThrow();
    }

    private DocumentRow ownDocument(String userId, UUID documentId) {
        return documents.find(Scope.SUPPLIER, documentId)
                .filter(d -> userId.equals(d.owner()) && d.removedAt() == null)
                .orElseThrow(() -> VerificationWorkflow.notFound("Document not found"));
    }
}

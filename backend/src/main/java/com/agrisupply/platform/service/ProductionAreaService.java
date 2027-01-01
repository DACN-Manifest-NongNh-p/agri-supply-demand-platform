package com.agrisupply.platform.service;

import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.agrisupply.platform.domain.VerificationTypes;
import com.agrisupply.platform.domain.VerificationTypes.AreaDocumentType;
import com.agrisupply.platform.domain.VerificationTypes.Status;
import com.agrisupply.platform.domain.VerificationTypes.SubjectType;
import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.dto.VerificationDtos.AreaRequest;
import com.agrisupply.platform.dto.VerificationDtos.AreaView;
import com.agrisupply.platform.dto.VerificationDtos.CropRequest;
import com.agrisupply.platform.dto.VerificationDtos.ProfileData;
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
import com.agrisupply.platform.repository.VerificationProfileRepository.ProfileRow;

/**
 * A supplier's production areas (SRD01-F03, F06). The first one is sent with the identity (SupplierOnboardingService);
 * a verified supplier sends later areas, and changes to a verified area, on their own.
 */
@Service
public class ProductionAreaService {

    private final UserService users;
    private final SupplierRepository suppliers;
    private final ProductionAreaRepository areas;
    private final VerificationDocumentRepository documents;
    private final VerificationHistoryRepository history;
    private final DocumentStorage storage;
    private final VerificationViews views;
    private final VerificationProfileService profiles;

    public ProductionAreaService(UserService users, SupplierRepository suppliers, ProductionAreaRepository areas,
                                 VerificationDocumentRepository documents, VerificationHistoryRepository history,
                                 DocumentStorage storage, VerificationViews views,
                                 VerificationProfileService profiles) {
        this.users = users;
        this.suppliers = suppliers;
        this.areas = areas;
        this.documents = documents;
        this.history = history;
        this.storage = storage;
        this.views = views;
        this.profiles = profiles;
    }

    @Transactional
    public List<AreaView> list(Jwt jwt) {
        String me = users.sync(jwt).id();
        return areas.bySupplier(me).stream().map(views::area).toList();
    }

    @Transactional
    public AreaView get(Jwt jwt, UUID id) {
        return views.area(own(users.sync(jwt).id(), id, false));
    }

    /** A new area starts as a draft (NOT_SUBMITTED) with its area code. */
    @Transactional
    public AreaView create(Jwt jwt, AreaRequest input) {
        UserView me = users.sync(jwt);
        requireIdentityStarted(me.id());
        AreaRequest request = checked(withDefaults(input, "Vườn " + (areas.bySupplier(me.id()).size() + 1), null));
        UUID id = areas.insert(me.id());
        areas.updateDetails(id, request);
        areas.replaceCrops(id, request.crops());
        history.event(SubjectType.PRODUCTION_AREA, id.toString(), 0, "CREATED", me.id(), "SUPPLIER", null);
        return views.area(id);
    }

    /**
     * Saves the area. On a VERIFIED area a change to a critical field goes to the queue as a profile, and the area stays
     * as it was approved until a coordinator approves the change.
     */
    @Transactional
    public AreaView update(Jwt jwt, UUID id, AreaRequest input) {
        UserView me = users.sync(jwt);
        AreaRow before = own(me.id(), id, true);
        requireEditable(me.id(), before);
        AreaRequest request = checked(withDefaults(input, before.areaName(), before.ownershipType()));
        AreaRequest old = VerificationRules.of(before, areas.crops(id));
        // A form without crops leaves the declared ones as they are.
        AreaRequest after = input.crops() != null ? request : withCrops(request, old.crops());

        if (VerificationWorkflow.status(before.review()) == Status.VERIFIED) {
            if (!VerificationRules.areaCriticalChanges(old, after).isEmpty()) {
                requireComplete(after, id);
                send(me.id(), before, "Cập nhật ", input.crops() != null ? request : withCrops(request, null));
                return views.area(id);
            }
            history.event(SubjectType.PRODUCTION_AREA, id.toString(), before.review().round(), "EDITED", me.id(),
                    "SUPPLIER", "Name or crop schedule changed");
        }
        areas.updateDetails(id, request);
        if (input.crops() != null) {
            areas.replaceCrops(id, request.crops());
        }
        return views.area(id);
    }

    @Transactional
    public AreaView submit(Jwt jwt, UUID id) {
        UserView me = users.sync(jwt);
        AreaRow area = own(me.id(), id, true);
        Status status = VerificationWorkflow.status(area.review());
        if (!status.ownerCanEdit() || status == Status.VERIFIED) {
            throw VerificationWorkflow.conflict("The area is already submitted or verified");
        }
        AreaRequest data = VerificationRules.of(area, null);
        requireComplete(data, id);
        send(me.id(), area, "Bổ sung ", data);
        submitForOrigin(me.id(), area, null);
        return views.area(id);
    }

    /**
     * An area on its own goes to the queue as a profile of a verified supplier, named after the area. It continues the
     * latest profile when that one was about this area and came back.
     */
    private void send(String supplierId, AreaRow area, String verb, AreaRequest data) {
        SupplierRow supplier = suppliers.findForUpdate(supplierId)
                .filter(s -> VerificationWorkflow.status(s.review()) == Status.VERIFIED)
                .orElseThrow(() -> VerificationWorkflow.conflict("Your identity must be verified before an area is sent on its own"));
        profiles.requireSubmittable(supplierId);
        ProfileRow back = profiles.sentBack(supplierId);
        boolean again = back != null && area.id().equals(back.areaId());
        List<DocumentRow> papers = Stream.concat(documents.active(Scope.SUPPLIER, supplierId).stream(),
                documents.active(Scope.AREA, area.id()).stream()).toList();
        profiles.submit(supplierId, "SUPPLIER", again ? back.name() : verb + data.areaName(), !again, area.id(),
                new ProfileData(again ? back.data().supplier() : VerificationRules.of(supplier), data, null,
                        VerificationRules.sentDocuments(papers)));
    }

    /** Puts an area that passed its checks in the queue, where a coordinator checks the origin. */
    public void submitForOrigin(String supplierId, AreaRow area, String detail) {
        Review review = area.review();
        UUID id = area.id();
        Review next = VerificationWorkflow.submitted(review, Instant.now(), null);
        if (VerificationWorkflow.startsNewRound(review)) {
            startRound(id, next);
        } else {
            areas.saveReview(id, next);
        }
        history.event(SubjectType.PRODUCTION_AREA, id.toString(), next.round(),
                VerificationWorkflow.status(review) == Status.NEEDS_ADDITIONAL_INFORMATION ? "RESUBMITTED" : "SUBMITTED",
                supplierId, "SUPPLIER", detail);
    }

    @Transactional
    public AreaView upload(Jwt jwt, UUID id, String documentType, MultipartFile file) {
        UserView me = users.sync(jwt);
        if (VerificationTypes.parse(AreaDocumentType.class, documentType) == null) {
            throw new FieldErrors().add("documentType", "Unknown document type: " + documentType).asException();
        }
        AreaRow area = own(me.id(), id, true);
        requireEditable(me.id(), area);
        DocumentStorage.StoredFile stored = storage.store(file);
        VerificationRules.replacedBy(documentType, documents.active(Scope.AREA, id))
                .forEach(d -> documents.markRemoved(Scope.AREA, d.id()));
        documents.insert(Scope.AREA, id, documentType, stored.fileName(), stored.key(), stored.contentType(),
                stored.sizeBytes(), null);
        history.event(SubjectType.PRODUCTION_AREA, id.toString(), area.review().round(), "DOCUMENT_ADDED", me.id(),
                "SUPPLIER", documentType + ": " + stored.fileName());
        return views.area(id);
    }

    /** Types in a document instead of uploading it; a newer declaration of the same type replaces the older one. */
    @Transactional
    public AreaView declare(Jwt jwt, UUID id, String documentType, java.util.Map<String, String> fields) {
        UserView me = users.sync(jwt);
        java.util.Map<String, String> details = DocumentFields.validate(Scope.AREA, documentType, fields);
        AreaRow area = own(me.id(), id, true);
        requireEditable(me.id(), area);
        if (!"OTHER".equals(documentType)) {
            documents.active(Scope.AREA, id).stream().filter(d -> documentType.equals(d.documentType()))
                    .forEach(d -> documents.markRemoved(Scope.AREA, d.id()));
        }
        documents.insertDeclared(Scope.AREA, id, documentType, details);
        history.event(SubjectType.PRODUCTION_AREA, id.toString(), area.review().round(), "DOCUMENT_ADDED", me.id(),
                "SUPPLIER", documentType);
        return views.area(id);
    }

    @Transactional
    public AreaView removeDocument(Jwt jwt, UUID id, UUID documentId) {
        UserView me = users.sync(jwt);
        AreaRow area = own(me.id(), id, true);
        DocumentRow document = ownDocument(id, documentId);
        Status status = VerificationWorkflow.status(area.review());
        if (!status.ownerCanEdit() || status == Status.VERIFIED) {
            throw VerificationWorkflow.conflict("Documents of a submitted or verified area cannot be removed");
        }
        documents.markRemoved(Scope.AREA, documentId);
        history.event(SubjectType.PRODUCTION_AREA, id.toString(), area.review().round(), "DOCUMENT_REMOVED", me.id(),
                "SUPPLIER", document.label());
        return views.area(id);
    }

    @Transactional
    public DocumentStorage.Download download(Jwt jwt, UUID id, UUID documentId) {
        own(users.sync(jwt).id(), id, false);
        DocumentRow document = ownDocument(id, documentId);
        if (!document.hasFile()) {
            throw VerificationWorkflow.notFound("This document has no file");
        }
        return new DocumentStorage.Download(storage.load(document.fileUrl()), document.fileName(), document.contentType());
    }

    /** What the form does not ask: a name, the way the land is held, and a location typed by hand unless one was picked. */
    private static AreaRequest withDefaults(AreaRequest r, String name, String ownership) {
        boolean picked = "SUGGESTION".equals(r.locationSource()) && r.latitude() != null && r.longitude() != null;
        String source = picked || r.locationSource() != null && !"SUGGESTION".equals(r.locationSource()) ? r.locationSource() : "MANUAL";
        return new AreaRequest(VerificationRules.firstOf(r.areaName(), name), r.province(), r.ward(),
                VerificationRules.firstOf(r.detailAddress(), r.ward()), source, r.placeRef(), r.latitude(), r.longitude(),
                r.totalAreaHa(), VerificationRules.firstOf(r.ownershipType(), ownership, "OTHER"), r.puc(), r.crops());
    }

    /** Cleans the input, checks formats and that each variety is in the catalog. */
    private AreaRequest checked(AreaRequest input) {
        AreaRequest request = VerificationRules.clean(input);
        FieldErrors errors = new FieldErrors();
        VerificationRules.areaFormat(request, errors);
        List<Long> varietyIds = request.crops().stream().filter(Objects::nonNull).map(CropRequest::varietyId)
                .filter(Objects::nonNull).distinct().toList();
        Set<Long> known = new HashSet<>(areas.activeVarieties(varietyIds));
        for (int i = 0; i < request.crops().size(); i++) {
            CropRequest crop = request.crops().get(i);
            if (crop != null && crop.varietyId() != null && !known.contains(crop.varietyId())) {
                errors.add("crops[" + i + "].varietyId", "Unknown variety");
            }
        }
        errors.throwIfAny("Some fields are not valid");
        return request;
    }

    private static AreaRequest withCrops(AreaRequest r, List<CropRequest> crops) {
        return new AreaRequest(r.areaName(), r.province(), r.ward(), r.detailAddress(), r.locationSource(), r.placeRef(),
                r.latitude(), r.longitude(), r.totalAreaHa(), r.ownershipType(), r.puc(), crops);
    }

    /** Neither the area nor its papers change while a coordinator has a profile with it. */
    private void requireEditable(String supplierId, AreaRow area) {
        ProfileRow waiting = profiles.waiting(supplierId);
        if (!VerificationWorkflow.status(area.review()).ownerCanEdit() || waiting != null && area.id().equals(waiting.areaId())) {
            throw VerificationWorkflow.conflict("The area is waiting for or under verification and cannot be changed now");
        }
    }

    private void requireComplete(AreaRequest area, UUID id) {
        FieldErrors errors = new FieldErrors();
        VerificationRules.areaComplete(area, documents.active(Scope.AREA, id), errors);
        errors.throwIfAny("The production area is not complete");
    }

    /** A new review round: the coordinator's confirmations and the field inspection start over. */
    private void startRound(UUID id, Review next) {
        areas.saveReview(id, next);
        areas.setConfirmations(id, false, false);
        areas.clearInspection(id);
    }

    /** Areas are drafted once the supplier has chosen a type: the profile exists. */
    private void requireIdentityStarted(String userId) {
        boolean started = suppliers.find(userId).map(s -> s.supplierType() != null).orElse(false);
        if (!started) {
            throw VerificationWorkflow.conflict("Fill in your identity before declaring a production area");
        }
    }

    private AreaRow own(String userId, UUID id, boolean lock) {
        return (lock ? areas.findForUpdate(id) : areas.find(id))
                .filter(a -> a.supplierId().equals(userId))
                .orElseThrow(() -> VerificationWorkflow.notFound("Production area not found"));
    }

    private DocumentRow ownDocument(UUID areaId, UUID documentId) {
        return documents.find(Scope.AREA, documentId)
                .filter(d -> areaId.toString().equals(d.owner()) && d.removedAt() == null)
                .orElseThrow(() -> VerificationWorkflow.notFound("Document not found"));
    }
}

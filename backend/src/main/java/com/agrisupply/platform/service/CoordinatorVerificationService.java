package com.agrisupply.platform.service;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.agrisupply.platform.domain.PlatformRule;
import com.agrisupply.platform.domain.VerificationTypes;
import com.agrisupply.platform.domain.VerificationTypes.AreaDocumentType;
import com.agrisupply.platform.domain.VerificationTypes.Decision;
import com.agrisupply.platform.domain.VerificationTypes.Status;
import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.dto.VerificationDtos.BuyerProfileRequest;
import com.agrisupply.platform.dto.VerificationDtos.ProfileDecisionRequest;
import com.agrisupply.platform.dto.VerificationDtos.ProfileDetail;
import com.agrisupply.platform.dto.VerificationDtos.ProfileItem;
import com.agrisupply.platform.dto.VerificationDtos.ProfileReview;
import com.agrisupply.platform.dto.VerificationDtos.SupplierProfileRequest;
import com.agrisupply.platform.exception.FieldErrors;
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

/**
 * The coordinator's side of verification (COO-02, COO-03): the queue of profiles, one profile with its papers, and the
 * decision. Approving a profile puts its data into effect; until then the account trades on its last approved data.
 */
@Service
public class CoordinatorVerificationService {

    private static final int NOTE_LENGTH = 4000;

    private final UserService users;
    private final VerificationProfileRepository profiles;
    private final SupplierRepository suppliers;
    private final ProductionAreaRepository areas;
    private final BuyerRepository buyers;
    private final VerificationDocumentRepository documents;
    private final VerificationHistoryRepository history;
    private final DocumentStorage storage;
    private final PlatformRuleService rules;
    private final NotificationService notifications;

    public CoordinatorVerificationService(UserService users, VerificationProfileRepository profiles, SupplierRepository suppliers,
                                          ProductionAreaRepository areas, BuyerRepository buyers,
                                          VerificationDocumentRepository documents, VerificationHistoryRepository history,
                                          DocumentStorage storage, PlatformRuleService rules, NotificationService notifications) {
        this.users = users;
        this.profiles = profiles;
        this.suppliers = suppliers;
        this.areas = areas;
        this.buyers = buyers;
        this.documents = documents;
        this.history = history;
        this.storage = storage;
        this.rules = rules;
        this.notifications = notifications;
    }

    /** Every profile at its latest version, oldest submission first. */
    @Transactional
    public List<ProfileItem> queue(Jwt jwt) {
        users.sync(jwt);
        long target = rules.value(PlatformRule.VERIFICATION_TARGET_HOURS).longValue();
        return profiles.latest().stream().map(p -> item(p, target)).toList();
    }

    @Transactional
    public ProfileDetail detail(Jwt jwt, UUID id) {
        users.sync(jwt);
        return view(profiles.find(id).orElseThrow(CoordinatorVerificationService::missing));
    }

    @Transactional
    public DocumentStorage.Download download(Jwt jwt, UUID id, UUID documentId) {
        users.sync(jwt);
        ProfileRow profile = profiles.find(id).orElseThrow(CoordinatorVerificationService::missing);
        DocumentRow document = papers(profile).stream().filter(d -> d.id().equals(documentId)).findFirst()
                .orElseThrow(() -> VerificationWorkflow.notFound("Document not found"));
        if (!document.hasFile()) {
            throw VerificationWorkflow.notFound("This document has no file");
        }
        return new DocumentStorage.Download(storage.load(document.fileUrl()), document.fileName(), document.contentType());
    }

    /** One decision for the whole profile, the attached garden included. The owner is told in the same transaction. */
    @Transactional
    public ProfileDetail decide(Jwt jwt, UUID id, ProfileDecisionRequest request) {
        UserView me = users.sync(jwt);
        String note = VerificationRules.clean(request.note());
        Decision decision = VerificationTypes.parse(Decision.class, request.decision());
        FieldErrors errors = new FieldErrors();
        errors.required("decision", request.decision());
        errors.oneOf("decision", request.decision(), Decision.class);
        if (decision != null && decision != Decision.VERIFIED) {
            errors.required("note", note);
        }
        errors.maxLength("note", note, NOTE_LENGTH);
        errors.throwIfAny("The decision is not complete");

        ProfileRow profile = profiles.findForUpdate(id).orElseThrow(CoordinatorVerificationService::missing);
        if (!Status.PENDING_VERIFICATION.name().equals(profile.status())) {
            throw VerificationWorkflow.conflict("This profile has already been decided");
        }
        boolean approved = decision == Decision.VERIFIED;
        String reason = approved ? null : note;
        history.ensureCoordinator(me.id());
        boolean supplier = profile.data().supplier() != null;
        if (supplier) {
            decideSupplier(me, profile, decision, reason);
        } else {
            decideBuyer(me, profile, decision, reason);
        }
        profiles.decide(id, decision.name(), reason, me.id());

        String title = "Your profile \"" + profile.name() + "\" " + switch (decision) {
            case VERIFIED -> "was approved";
            case NEEDS_ADDITIONAL_INFORMATION -> "needs more information";
            case REJECTED -> "was rejected";
        };
        notifications.notify(profile.ownerId(), title, reason, supplier ? "/supplier/verification" : "/buyer/company");
        return view(profiles.find(id).orElseThrow());
    }

    // ── What a decision changes ────────────────────────────────────────────

    private void decideSupplier(UserView me, ProfileRow profile, Decision decision, String note) {
        String owner = profile.ownerId();
        SupplierRow live = suppliers.findForUpdate(owner).orElseThrow();
        AreaRow area = profile.areaId() == null ? null : areas.findForUpdate(profile.areaId()).orElse(null);
        Status next = Status.valueOf(decision.name());
        Instant now = Instant.now();
        List<DocumentRow> identityPapers = documents.byIds(Scope.SUPPLIER, profile.data().documentIds());
        List<DocumentRow> areaPapers = area == null ? List.of() : documents.byIds(Scope.AREA, profile.data().documentIds());

        if (decision == Decision.VERIFIED) {
            SupplierProfileRequest details = VerificationRules.inEffect(profile.data().supplier(), live);
            FieldErrors missing = new FieldErrors();
            VerificationRules.requireDocuments(VerificationRules.supplierDocuments(details.supplierType()), identityPapers, missing);
            missing.throwIfAny("The profile is missing a required paper: ask for more information instead");
            suppliers.updateDetails(owner, details);
            accept(me, Scope.SUPPLIER, owner, identityPapers);
        }
        // A verified account keeps trading on its approved data, whatever happens to a later profile.
        if (decision == Decision.VERIFIED || VerificationWorkflow.status(live.review()) != Status.VERIFIED) {
            suppliers.saveReview(owner, VerificationWorkflow.decided(live.review(), next, note, now));
        }
        history.insertDecision(owner, null, profile.major(), me.id(), decision.name(), note, null, false, null, false, false);

        if (area == null) {
            return;
        }
        Status areaStatus = VerificationWorkflow.status(area.review());
        boolean checked = areaStatus == Status.VERIFIED || areaStatus == Status.PENDING_VERIFICATION || areaStatus == Status.UNDER_REVIEW;
        if (!checked) {
            return; // Sent without a paper: its origin stays as the supplier declared it.
        }
        boolean puc = areaPapers.stream().anyMatch(d -> AreaDocumentType.PUC_CERTIFICATE.name().equals(d.documentType()));
        if (decision == Decision.VERIFIED) {
            var details = profile.data().area();
            if (areaStatus == Status.VERIFIED) {
                areas.updateDetails(area.id(), details);
                if (details.crops() != null) {
                    areas.replaceCrops(area.id(), details.crops());
                }
            }
            areas.setConfirmations(area.id(), puc && details.puc() != null, true);
            accept(me, Scope.AREA, area.id(), areaPapers);
        }
        if (decision == Decision.VERIFIED || areaStatus != Status.VERIFIED) {
            areas.saveReview(area.id(), VerificationWorkflow.decided(area.review(), next, note, now));
        }
        history.insertDecision(null, area.id(), profile.major(), me.id(), decision.name(), note, null, false, null,
                decision == Decision.VERIFIED && puc, decision == Decision.VERIFIED);
    }

    private void decideBuyer(UserView me, ProfileRow profile, Decision decision, String note) {
        String owner = profile.ownerId();
        BuyerRow live = buyers.findForUpdate(owner).orElseThrow();
        if (decision == Decision.VERIFIED) {
            BuyerProfileRequest details = VerificationRules.inEffect(profile.data().buyer(), live,
                    buyers.procurementProducts(owner), buyers.preferredProvinces(owner));
            List<DocumentRow> papers = documents.byIds(Scope.BUYER, profile.data().documentIds());
            FieldErrors missing = new FieldErrors();
            VerificationRules.requireDocuments(VerificationRules.buyerDocuments(details.businessType(), details.repType()), papers, missing);
            missing.throwIfAny("The profile is missing a required paper: ask for more information instead");
            buyers.updateDetails(owner, details);
            accept(me, Scope.BUYER, owner, papers);
            history.insertBuyerCheck(owner, profile.major(), me.id(), "BUSINESS", "PASSED", null, null);
            history.insertBuyerCheck(owner, profile.major(), me.id(), "REPRESENTATIVE", "PASSED", null, null);
        } else {
            history.insertBuyerCheck(owner, profile.major(), me.id(), "BUSINESS", decision.name(), note, null);
        }
        if (decision == Decision.VERIFIED || VerificationWorkflow.status(live.review()) != Status.VERIFIED) {
            buyers.saveReview(owner, VerificationWorkflow.decided(live.review(), Status.valueOf(decision.name()), note, Instant.now()));
        }
    }

    /** The papers of an approved profile are accepted and take the place of older ones of the same type. */
    private void accept(UserView me, Scope scope, Object owner, List<DocumentRow> papers) {
        papers.stream().filter(d -> !"ACCEPTED".equals(d.status()))
                .forEach(d -> documents.review(scope, d.id(), "ACCEPTED", me.id(), null));
        List<UUID> kept = papers.stream().map(DocumentRow::id).toList();
        documents.active(scope, owner).stream()
                .filter(d -> !"OTHER".equals(d.documentType()) && !kept.contains(d.id())
                        && papers.stream().anyMatch(p -> p.documentType().equals(d.documentType())))
                .forEach(d -> documents.markRemoved(scope, d.id()));
    }

    // ── Views ──────────────────────────────────────────────────────────────

    private ProfileDetail view(ProfileRow p) {
        List<ProfileReview> past = profiles.byOwner(p.ownerId()).stream()
                .filter(x -> x.decidedAt() != null)
                .map(x -> new ProfileReview(x.id(), x.name(), x.version(), x.status(), x.note(), x.reviewerName(), x.decidedAt()))
                .sorted((a, b) -> b.decidedAt().compareTo(a.decidedAt()))
                .toList();
        return new ProfileDetail(item(p, rules.value(PlatformRule.VERIFICATION_TARGET_HOURS).longValue()), p.data().supplier(),
                p.data().area(), p.data().buyer(), papers(p).stream().map(VerificationViews::document).toList(), past);
    }

    private static ProfileItem item(ProfileRow p, long targetHours) {
        long waiting = p.decidedAt() != null ? 0 : Duration.between(p.submittedAt(), Instant.now()).toHours();
        return new ProfileItem(p.id(), p.role(), p.name(), p.version(), p.ownerId(), p.ownerName(), p.status(), p.submittedAt(),
                waiting, p.decidedAt() == null && waiting >= targetHours);
    }

    /** The papers as they were sent, also those replaced since. */
    private List<DocumentRow> papers(ProfileRow p) {
        List<UUID> ids = p.data().documentIds();
        return p.data().buyer() != null ? documents.byIds(Scope.BUYER, ids)
                : Stream.concat(documents.byIds(Scope.SUPPLIER, ids).stream(), documents.byIds(Scope.AREA, ids).stream()).toList();
    }

    private static RuntimeException missing() {
        return VerificationWorkflow.notFound("Profile not found");
    }
}

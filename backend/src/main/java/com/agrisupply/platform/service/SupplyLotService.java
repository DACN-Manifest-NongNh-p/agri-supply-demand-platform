package com.agrisupply.platform.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.agrisupply.platform.domain.PlatformRule;
import com.agrisupply.platform.domain.SupplyTypes;
import com.agrisupply.platform.domain.SupplyTypes.EditGroup;
import com.agrisupply.platform.domain.SupplyTypes.EvidenceType;
import com.agrisupply.platform.domain.SupplyTypes.LotStatus;
import com.agrisupply.platform.dto.SupplyDtos.CancelRequest;
import com.agrisupply.platform.dto.SupplyDtos.ExtendRequest;
import com.agrisupply.platform.dto.SupplyDtos.LotBasics;
import com.agrisupply.platform.dto.SupplyDtos.LotCreateRequest;
import com.agrisupply.platform.dto.SupplyDtos.LotDraftRequest;
import com.agrisupply.platform.dto.SupplyDtos.LotQuality;
import com.agrisupply.platform.dto.SupplyDtos.LotRevisionRequest;
import com.agrisupply.platform.dto.SupplyDtos.LotSummary;
import com.agrisupply.platform.dto.SupplyDtos.LotTerms;
import com.agrisupply.platform.dto.SupplyDtos.LotView;
import com.agrisupply.platform.dto.SupplyDtos.PlanRequest;
import com.agrisupply.platform.dto.SupplyDtos.OverPlanView;
import com.agrisupply.platform.dto.SupplyDtos.PublishCheckView;
import com.agrisupply.platform.dto.SupplyDtos.PublishRequest;
import com.agrisupply.platform.dto.SupplyDtos.QuickPlan;
import com.agrisupply.platform.dto.SupplyDtos.QuantityEventView;
import com.agrisupply.platform.dto.SupplyDtos.StandardRequest;
import com.agrisupply.platform.dto.SupplyDtos.VersionView;
import com.agrisupply.platform.exception.FieldErrors;
import com.agrisupply.platform.exception.ValidationFailedException;
import com.agrisupply.platform.repository.ProductionPlanRepository;
import com.agrisupply.platform.repository.ProductionPlanRepository.PlanRow;
import com.agrisupply.platform.repository.SupplyCatalogRepository;
import com.agrisupply.platform.repository.SupplyCatalogRepository.UnitRow;
import com.agrisupply.platform.repository.SupplyCatalogRepository.ZoneRow;
import com.agrisupply.platform.repository.SupplyLotRepository;
import com.agrisupply.platform.repository.SupplyLotRepository.EvidenceRow;
import com.agrisupply.platform.repository.SupplyLotRepository.LotRow;
import com.agrisupply.platform.repository.SupplyLotRepository.StandardInsert;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

/** The signed-in supplier's supply lots (SRD02-F03 → F07). */
@Service
public class SupplyLotService {

    private final UserService users;
    private final ProductionPlanRepository plans;
    private final SupplyLotRepository lots;
    private final SupplyCatalogRepository catalog;
    private final LotAssembler assembler;
    private final LotQuantityService quantities;
    private final DocumentStorage storage;
    private final PlatformRuleService rules;
    private final ObjectMapper json;
    private final ProductionPlanService planService;

    public SupplyLotService(UserService users, ProductionPlanRepository plans, SupplyLotRepository lots,
                            SupplyCatalogRepository catalog, LotAssembler assembler, LotQuantityService quantities,
                            DocumentStorage storage, PlatformRuleService rules, ObjectMapper json,
                            ProductionPlanService planService) {
        this.users = users;
        this.plans = plans;
        this.lots = lots;
        this.catalog = catalog;
        this.assembler = assembler;
        this.quantities = quantities;
        this.storage = storage;
        this.rules = rules;
        this.json = json;
        this.planService = planService;
    }

    // ── Reading ───────────────────────────────────────────────────────────

    @Transactional
    public List<LotSummary> list(Jwt jwt, String status, UUID planId) {
        String me = users.sync(jwt).id();
        return lots.bySupplier(me, SupplyInputs.code(status), planId).stream().map(assembler::summary).toList();
    }

    @Transactional
    public LotView get(Jwt jwt, UUID id) {
        return assembler.view(own(users.sync(jwt).id(), id, false));
    }

    @Transactional
    public List<VersionView> versions(Jwt jwt, UUID id) {
        own(users.sync(jwt).id(), id, false);
        return lots.versions(id).stream().map(v -> new VersionView(v.number(), read(v.snapshot()), v.reason(), v.createdBy(),
                v.createdByName(), v.createdAt())).toList();
    }

    @Transactional
    public List<QuantityEventView> quantityEvents(Jwt jwt, UUID id) {
        own(users.sync(jwt).id(), id, false);
        return lots.quantityEvents(id).stream().map(e -> new QuantityEventView(e.id(), e.operation(), e.quantity(), e.sourceType(),
                e.sourceRef(), e.availableAfter(), e.reservedAfter(), e.inTransactionAfter(), e.statusAfter(), e.createdAt())).toList();
    }

    @Transactional
    public DocumentStorage.Download evidenceFile(Jwt jwt, UUID id, UUID evidenceId) {
        own(users.sync(jwt).id(), id, false);
        EvidenceRow file = lots.evidence(id, evidenceId).orElseThrow(() -> VerificationWorkflow.notFound("File not found"));
        return new DocumentStorage.Download(storage.load(file.fileUrl()), file.fileName(), file.contentType());
    }

    // ── Drafting (F03 → F05) ──────────────────────────────────────────────

    /**
     * SRD02-FR-16 → FR-20: a draft from a usable plan, its origin copied, its terms started from the area. With
     * quickPlan the plan is made first, in the same transaction (SUP-05).
     */
    @Transactional
    public LotView create(Jwt jwt, LotCreateRequest request) {
        String me = users.sync(jwt).id();
        if (request == null || (request.productionPlanId() == null) == (request.quickPlan() == null)) {
            throw new FieldErrors().add("productionPlanId", "Choose a production plan, or an area and a variety to make one")
                    .asException();
        }
        LotBasics basics = SupplyInputs.basics(request.basics());
        PlanRow plan = request.quickPlan() != null ? quickPlan(me, request.quickPlan(), basics)
                : usablePlan(me, request.productionPlanId());
        if (basics != null && basics.quantityUnit() == null) {
            basics = withUnit(basics, plan.unitCode());
        }
        FieldErrors errors = new FieldErrors();
        LotRules.basics(errors, basics, planContext(plan), false);
        errors.throwIfAny("Check the lot");
        UnitRow unit = weightUnit(basics.quantityUnit());
        UUID id = lots.insert(plan.id(), me, plan.areaId(), plan.productId(), plan.varietyId(), basics, unit.id());

        // Terms start from the production area's address (SRD02-D15).
        LotTerms terms = new LotTerms(null, null, null, null, plan.province(), plan.ward(), plan.detailAddress(), null, null,
                null, null, null, null, null, Boolean.TRUE, null, null, null);
        ZoneRow zone = catalog.zoneForProvince(plan.province());
        lots.saveTerms(id, terms, null, null, zone == null ? null : zone.id());
        return assembler.view(lots.find(id).orElseThrow());
    }

    /** Saves the draft part by part (SRD02-FR-22); only a draft changes this way. */
    @Transactional
    public LotView saveDraft(Jwt jwt, UUID id, LotDraftRequest request) {
        String me = users.sync(jwt).id();
        LotRow lot = own(me, id, true);
        if (!LotStatus.DRAFT.name().equals(lot.status())) {
            throw VerificationWorkflow.conflict("The lot is published; change it with a reason instead");
        }
        LotAssembler.Parts parts = assembler.parts(lot);
        LotRules.LotData current = assembler.data(parts);
        LotBasics basics = SupplyInputs.basics(request == null ? null : request.basics());
        LotQuality quality = SupplyInputs.quality(request == null ? null : request.quality());
        LotTerms terms = SupplyInputs.terms(request == null ? null : request.terms());

        LotBasics nextBasics = basics == null ? current.basics() : basics;
        LotTerms nextTerms = terms == null ? current.terms() : terms;
        LotRules.Context context = assembler.context(lot, SupplyTypes.today());
        FieldErrors errors = new FieldErrors();
        LotRules.basics(errors, nextBasics, context, false);
        if (quality != null) {
            LotRules.quality(errors, quality, current.evidence(), context, false);
        }
        LotRules.terms(errors, nextTerms, nextBasics, context, false);
        errors.throwIfAny("Check the lot");

        Set<EditGroup> changed = LotRules.changes(current, basics, quality, terms);
        write(lot, current, basics, quality, terms, lot.total(), me);
        if (changed.contains(EditGroup.QUALITY) && lot.accuracyConfirmedAt() != null) {
            lots.setAccuracy(id, null);
        }
        return assembler.view(lots.find(id).orElseThrow());
    }

    /** SRD02-FR-28. On a published lot a file is added only, as a new version (FR-40). */
    @Transactional
    public LotView addEvidence(Jwt jwt, UUID id, String evidenceType, String description, MultipartFile file) {
        String me = users.sync(jwt).id();
        LotRow lot = own(me, id, true);
        LotStatus status = LotAssembler.status(lot, SupplyTypes.today());
        if (!LotRules.editable(status, lot.reserved(), lot.inTransaction()).contains(EditGroup.EVIDENCE_ADD)) {
            throw VerificationWorkflow.conflict("Files can no longer be added to this lot");
        }
        String type = SupplyInputs.code(evidenceType);
        FieldErrors errors = new FieldErrors();
        errors.required("evidenceType", type);
        errors.oneOf("evidenceType", type, EvidenceType.class);
        errors.maxLength("description", description, 500);
        errors.throwIfAny("Check the file");
        DocumentStorage.StoredFile stored = storage.store(file);
        lots.insertEvidence(id, type, stored.fileName(), stored.key(), stored.contentType(), stored.sizeBytes(),
                SupplyInputs.text(description), me);
        if (status == LotStatus.DRAFT) {
            if (lot.accuracyConfirmedAt() != null) {
                lots.setAccuracy(id, null);
            }
        } else {
            newVersion(id, lot.currentVersion() + 1, "Added a file: " + stored.fileName(), me);
        }
        return assembler.view(lots.find(id).orElseThrow());
    }

    /** Only a file no published version shows can go (SRD02-NFR-05). */
    @Transactional
    public LotView removeEvidence(Jwt jwt, UUID id, UUID evidenceId) {
        String me = users.sync(jwt).id();
        LotRow lot = own(me, id, true);
        EvidenceRow file = lots.evidence(id, evidenceId).orElseThrow(() -> VerificationWorkflow.notFound("File not found"));
        if (file.firstVersion() != null || !LotStatus.DRAFT.name().equals(lot.status())) {
            throw VerificationWorkflow.conflict("The file is part of a published version and stays with the lot");
        }
        lots.deleteEvidence(id, evidenceId);
        if (lot.accuracyConfirmedAt() != null) {
            lots.setAccuracy(id, null);
        }
        return assembler.view(lots.find(id).orElseThrow());
    }

    /** SRD02-FR-29. */
    @Transactional
    public LotView confirmAccuracy(Jwt jwt, UUID id) {
        String me = users.sync(jwt).id();
        LotRow lot = own(me, id, true);
        if (!LotStatus.DRAFT.name().equals(lot.status())) {
            throw VerificationWorkflow.conflict("Confirm accuracy with the change of a published lot");
        }
        lots.setAccuracy(id, me);
        return assembler.view(lots.find(id).orElseThrow());
    }

    // ── Publication (F06) ─────────────────────────────────────────────────

    /** Every check of publication, without publishing (SRD02-FR-35, FR-36). */
    @Transactional
    public PublishCheckView publishCheck(Jwt jwt, UUID id) {
        String me = users.sync(jwt).id();
        LotRow lot = own(me, id, false);
        if (!LotStatus.DRAFT.name().equals(lot.status())) {
            throw VerificationWorkflow.conflict("Only a draft is published");
        }
        LotRules.LotData data = LotDefaults.fill(assembler.data(assembler.parts(lot)), origin(lot));
        FieldErrors errors = LotRules.publication(data, assembler.context(lot, SupplyTypes.today()));
        OverPlanView over = overPlan(lot, lot.total());
        return new PublishCheckView(errors.isEmpty(), errors.asMap(), over);
    }

    @Transactional
    public LotView publish(Jwt jwt, UUID id, PublishRequest request) {
        String me = users.sync(jwt).id();
        LotRow lot = lockedWithPlan(me, id);
        if (!LotStatus.DRAFT.name().equals(lot.status())) {
            throw VerificationWorkflow.conflict("Only a draft is published");
        }
        LocalDate today = SupplyTypes.today();
        LotRules.LotData data = assembler.data(assembler.parts(lot));
        LotRules.LotData filled = LotDefaults.fill(data, origin(lot));
        FieldErrors errors = LotRules.publication(filled, assembler.context(lot, today));
        String reason = SupplyInputs.text(request == null ? null : request.overPlanReason());
        OverPlanView over = overPlan(lot, lot.total());
        if (over != null && reason == null) {
            errors.add("overPlanReason", "The plan's lots go " + LotQuantityService.plain(over.excessQuantity()) + " "
                    + over.quantityUnit() + " above its expected quantity; give a reason to publish");
        }
        errors.throwIfAny("The lot is not ready to publish");
        write(lot, data, filled.basics(), filled.quality(), filled.terms(), lot.total(), me);

        LotStatus status = LotStatusRules.derive(new LotStatusRules.Counters(LotStatus.PUBLISHED, lot.available(),
                lot.reserved(), lot.inTransaction(), lot.availableUntil(), false), today);
        lots.setOverPlanReason(id, over == null ? null : reason);
        lots.markPublished(id, status.name(), 1);
        quantities.published(lot, status, me);
        newVersion(id, 1, null, me);
        return assembler.view(lots.find(id).orElseThrow());
    }

    // ── Changes after publication (F07) ───────────────────────────────────

    /** SRD02-FR-39 → FR-41: only the groups open in the lot's state, with a reason, as a new version. */
    @Transactional
    public LotView revise(Jwt jwt, UUID id, LotRevisionRequest request) {
        String me = users.sync(jwt).id();
        LotRow lot = lockedWithPlan(me, id);
        return revise(lot, request, me);
    }

    /** SRD02-FR-43: a later deadline while the lot has not expired (D10). */
    @Transactional
    public LotView extend(Jwt jwt, UUID id, ExtendRequest request) {
        String me = users.sync(jwt).id();
        LotRow lot = lockedWithPlan(me, id);
        LotStatus status = LotAssembler.status(lot, SupplyTypes.today());
        if (status == LotStatus.EXPIRED || LotStatusRules.expired(lot.availableUntil(), SupplyTypes.today())) {
            throw VerificationWorkflow.conflict("The lot has expired and cannot be extended; create a new lot");
        }
        if (request == null || request.availableUntil() == null) {
            throw new FieldErrors().add("basics.availableUntil", "Required").asException();
        }
        if (lot.availableUntil() != null && !request.availableUntil().isAfter(lot.availableUntil())) {
            throw new FieldErrors().add("basics.availableUntil", "Choose a date after " + lot.availableUntil()).asException();
        }
        LotBasics current = LotAssembler.basics(lot);
        LotBasics next = new LotBasics(current.lotName(), current.description(), current.additionalInfo(),
                current.additionalSupply(), current.totalQuantity(), current.quantityUnit(), current.harvestDate(),
                current.expectedHarvestDate(), current.availableFrom(), request.availableUntil());
        String reason = SupplyInputs.text(request.reason());
        return revise(lot, new LotRevisionRequest(next, null, null,
                reason == null ? "Supply deadline extended to " + request.availableUntil() : reason, null, null), me);
    }

    /** SRD02-FR-42: nothing held and nothing sold. */
    @Transactional
    public LotView cancel(Jwt jwt, UUID id, CancelRequest request) {
        String me = users.sync(jwt).id();
        LotRow lot = own(me, id, true);
        LotStatus status = LotAssembler.status(lot, SupplyTypes.today());
        if (status.ended()) {
            throw VerificationWorkflow.conflict("The lot has already ended");
        }
        if (lot.inTransaction().signum() > 0) {
            throw VerificationWorkflow.conflict("Part of the lot is in a confirmed transaction; lower the total to withdraw the rest");
        }
        if (lot.reserved().signum() > 0) {
            throw VerificationWorkflow.conflict("Part of the lot is held by a trade in progress; release it first");
        }
        String reason = SupplyInputs.text(request == null ? null : request.reason());
        FieldErrors errors = new FieldErrors();
        errors.maxLength("reason", reason, 1000);
        errors.throwIfAny("Check the reason");
        lots.cancel(id, reason);
        return assembler.view(lots.find(id).orElseThrow());
    }

    /** SRD02-FR-45: a new draft of the same plan, without files and without the accuracy confirmation. */
    @Transactional
    public LotView copy(Jwt jwt, UUID id) {
        String me = users.sync(jwt).id();
        LotRow source = own(me, id, false);
        PlanRow plan = plans.find(source.planId()).orElseThrow();
        String unusable = ProductionPlanService.unusableReason(plan);
        if (unusable != null) {
            throw VerificationWorkflow.conflict("A lot cannot be made from this plan now: " + unusable);
        }
        LotAssembler.Parts parts = assembler.parts(source);
        LotRules.LotData data = assembler.data(parts);
        LotBasics basics = data.basics();
        UUID copy = lots.insert(plan.id(), me, plan.areaId(), plan.productId(), plan.varietyId(), basics,
                weightUnit(basics.quantityUnit()).id());
        LotRow created = lots.find(copy).orElseThrow();
        LotQuality quality = data.quality();
        List<StandardRequest> standards = quality.standards().stream()
                .map(s -> new StandardRequest(s.standardCode(), s.otherName(), null)).toList();
        LotQuality withoutFiles = new LotQuality(quality.gradeCode(), quality.attributes(), standards, quality.packagingType(),
                quality.packagingSpec(), quality.storageCondition(), quality.storageTemperature());
        write(created, assembler.data(assembler.parts(created)), null, withoutFiles, data.terms(), created.total(), me);
        return assembler.view(lots.find(copy).orElseThrow());
    }

    // ── Internals ─────────────────────────────────────────────────────────

    private LotView revise(LotRow lot, LotRevisionRequest request, String me) {
        LocalDate today = SupplyTypes.today();
        LotStatus status = LotAssembler.status(lot, today);
        if (!status.live()) {
            throw VerificationWorkflow.conflict(status == LotStatus.DRAFT ? "Save a draft instead" : "The lot has ended and cannot change");
        }
        if (request == null) {
            throw new FieldErrors().add("reason", "Required").asException();
        }
        LotAssembler.Parts parts = assembler.parts(lot);
        LotRules.LotData current = assembler.data(parts);
        LotBasics basics = SupplyInputs.basics(request.basics());
        LotQuality quality = SupplyInputs.quality(request.quality());
        LotTerms terms = SupplyInputs.terms(request.terms());
        String reason = SupplyInputs.text(request.reason());

        FieldErrors errors = new FieldErrors();
        errors.required("reason", reason);
        errors.maxLength("reason", reason, 1000);
        Set<EditGroup> changed = LotRules.changes(current, basics, quality, terms);
        if (changed.isEmpty()) {
            errors.add("form", "Nothing was changed");
        }
        LotRules.allowed(errors, changed, LotRules.editable(status, lot.reserved(), lot.inTransaction()), current.basics(),
                basics == null ? current.basics() : basics, today);

        LotBasics nextBasics = basics == null ? current.basics() : basics;
        LotQuality nextQuality = quality == null ? current.quality() : quality;
        LotTerms nextTerms = terms == null ? current.terms() : terms;
        // A deadline that is not being changed is not checked against today (a committed lot may be past it).
        LocalDate checkDay = !changed.contains(EditGroup.AVAILABLE_UNTIL) && lot.availableUntil() != null
                && lot.availableUntil().isBefore(today) ? lot.availableUntil() : today;
        LotRules.Context context = assembler.context(lot, checkDay);
        LotRules.basics(errors, nextBasics, context, true);
        LotRules.quality(errors, nextQuality, current.evidence(), context, true);
        LotRules.terms(errors, nextTerms, nextBasics, context, true);

        BigDecimal committed = lot.reserved().add(lot.inTransaction());
        if (nextBasics.totalQuantity() != null && nextBasics.totalQuantity().compareTo(committed) < 0) {
            errors.add("basics.totalQuantity", "At least " + LotQuantityService.plain(committed) + " " + lot.unitCode()
                    + " is held or sold");
        }
        if (changed.contains(EditGroup.QUALITY) && !Boolean.TRUE.equals(request.confirmAccuracy())) {
            errors.add("accuracy", "Confirm that the changed quality information is accurate");
        }
        String overReason = SupplyInputs.text(request.overPlanReason());
        OverPlanView over = null;
        boolean larger = nextBasics.totalQuantity() != null && nextBasics.totalQuantity().compareTo(lot.total()) > 0;
        if (larger) {
            over = overPlan(lot, nextBasics.totalQuantity());
            if (over != null && overReason == null) {
                errors.add("overPlanReason", "The plan's lots would go " + LotQuantityService.plain(over.excessQuantity()) + " "
                        + over.quantityUnit() + " above its expected quantity; give a reason");
            }
        }
        errors.throwIfAny("Check the change");

        write(lot, current, basics, quality, terms, lot.total(), me);
        if (changed.contains(EditGroup.TOTAL_QUANTITY)) {
            quantities.totalChanged(lot, nextBasics.totalQuantity(), me);
        } else if (changed.contains(EditGroup.AVAILABLE_UNTIL)) {
            LotRow fresh = lots.find(lot.id()).orElseThrow();
            lots.setStatus(lot.id(), LotStatusRules.derive(LotAssembler.counters(fresh), today).name());
        }
        if (changed.contains(EditGroup.QUALITY)) {
            lots.setAccuracy(lot.id(), me);
        }
        if (over != null) {
            lots.setOverPlanReason(lot.id(), overReason);
        }
        newVersion(lot.id(), lot.currentVersion() + 1, reason, me);
        return assembler.view(lots.find(lot.id()).orElseThrow());
    }

    private PlanRow usablePlan(String me, UUID id) {
        PlanRow plan = plans.find(id).filter(p -> p.supplierId().equals(me))
                .orElseThrow(() -> new FieldErrors().add("productionPlanId", "Choose one of your production plans").asException());
        String unusable = ProductionPlanService.unusableReason(plan);
        if (unusable != null) {
            throw new FieldErrors().add("productionPlanId", unusable).asException();
        }
        return plan;
    }

    /** The plan of a supplier who has none yet: harvest at the first delivery day, expected yield the lot's quantity. */
    private PlanRow quickPlan(String me, QuickPlan quick, LotBasics basics) {
        FieldErrors errors = new FieldErrors();
        errors.required("basics.totalQuantity", basics == null ? null : basics.totalQuantity());
        errors.positive("basics.totalQuantity", basics == null ? null : basics.totalQuantity());
        errors.required("basics.availableFrom", basics == null ? null : basics.availableFrom());
        errors.throwIfAny("Check the lot");
        UnitRow unit = weightUnit(basics.quantityUnit() == null ? "KG" : basics.quantityUnit());
        PlanRequest plan = new PlanRequest(quick.productionAreaId(), quick.varietyId(), null, "QUANH_NAM", null, null, null,
                null, basics.availableFrom(), null, quick.cultivationAreaHa(), null, null,
                basics.totalQuantity().multiply(unit.factor()), "KG", null, null, null);
        try {
            return planService.createFor(me, plan);
        } catch (ValidationFailedException failure) {
            Map<String, String> fields = new LinkedHashMap<>();
            failure.getErrors().forEach((field, message) -> fields.put("quickPlan." + field, message));
            throw new ValidationFailedException(failure.getMessage(), fields);
        }
    }

    private LotDefaults.Origin origin(LotRow lot) {
        PlanRow plan = plans.find(lot.planId()).orElseThrow();
        return new LotDefaults.Origin(lot.varietyName(), lot.province(), lot.ward(), lot.detailAddress(),
                plan.productionStart(), plan.harvestStart());
    }

    /**
     * Writes the sections that were sent. available keeps the counters whole: a draft's total is all available;
     * a live lot's total goes through LotQuantityService.totalChanged.
     */
    private void write(LotRow lot, LotRules.LotData current, LotBasics basics, LotQuality quality, LotTerms terms,
                       BigDecimal storedTotal, String me) {
        if (basics != null) {
            UnitRow unit = weightUnit(basics.quantityUnit());
            boolean draft = LotStatus.DRAFT.name().equals(lot.status());
            // A live lot keeps its total here; the quantity service moves it with an event.
            LotBasics stored = draft ? basics : withTotal(basics, storedTotal);
            BigDecimal available = draft ? stored.totalQuantity() : lot.available();
            lots.updateBasics(lot.id(), stored, unit.id(), available);
        }
        if (quality != null) {
            Long gradeId = quality.gradeCode() == null ? null : catalog.grades(lot.productId()).stream()
                    .filter(g -> g.code().equals(quality.gradeCode())).map(SupplyCatalogRepository.GradeRow::id).findFirst()
                    .orElse(null);
            lots.updateQualityColumns(lot.id(), gradeId, quality.packagingType(), quality.packagingSpec(),
                    quality.storageCondition(), quality.storageTemperature());
            Map<Long, String> values = new LinkedHashMap<>();
            catalog.attributes(lot.productId()).forEach(a -> {
                String value = quality.attributes().get(a.name());
                if (value != null) {
                    values.put(a.id(), value);
                }
            });
            lots.replaceQuality(lot.id(), values);
            List<StandardInsert> standards = new ArrayList<>();
            for (StandardRequest s : quality.standards()) {
                Long standardId = s.standardCode() == null ? null : catalog.standardId(s.standardCode()).orElse(null);
                standards.add(new StandardInsert(standardId, standardId == null ? s.otherName() : null, s.certificateEvidenceId()));
            }
            lots.replaceStandards(lot.id(), standards);
        }
        if (terms != null) {
            Long currency = terms.currency() == null ? null : catalog.unit(terms.currency()).map(UnitRow::id).orElse(null);
            Long priceUnit = terms.priceUnit() == null ? null : catalog.unit(terms.priceUnit()).map(UnitRow::id).orElse(null);
            ZoneRow zone = catalog.zoneForProvince(terms.deliveryProvince());
            lots.saveTerms(lot.id(), terms, currency, priceUnit, zone == null ? null : zone.id());
            lots.setMinimumOrder(lot.id(), terms.minimumOrderQuantity());
        }
    }

    /** The plan's lots against its expected quantity, with this lot at newTotal (SRD02-D12). */
    private OverPlanView overPlan(LotRow lot, BigDecimal newTotal) {
        BigDecimal declared = lots.declaredKg(lot.planId(), lot.id()).add(newTotal.multiply(lot.unitFactor()));
        return LotRules.overPlan(lot.planExpected(), lot.planUnitFactor(), lot.planUnitCode(), declared,
                rules.value(PlatformRule.SUPPLY_OVER_PLAN_TOLERANCE_PERCENT));
    }

    private void newVersion(UUID id, int number, String reason, String me) {
        lots.sealEvidence(id, number);
        lots.setVersion(id, number);
        LotView snapshot = assembler.view(lots.find(id).orElseThrow());
        try {
            lots.insertVersion(id, number, json.writeValueAsString(snapshot), reason, me);
        } catch (JsonProcessingException failure) {
            throw new IllegalStateException("Could not record the lot version", failure);
        }
    }

    /** The lot, with its plan locked first: publication and larger totals compare against the plan (D12). */
    private LotRow lockedWithPlan(String me, UUID id) {
        LotRow lot = own(me, id, false);
        plans.findForUpdate(lot.planId());
        return own(me, id, true);
    }

    private LotRow own(String me, UUID id, boolean lock) {
        return (lock ? lots.findForUpdate(id) : lots.find(id)).filter(lot -> lot.supplierId().equals(me))
                .orElseThrow(() -> VerificationWorkflow.notFound("Supply lot not found"));
    }

    private UnitRow weightUnit(String code) {
        return catalog.unit(code).filter(u -> "QUANTITY_WEIGHT".equals(u.category()))
                .orElseThrow(() -> new FieldErrors().add("basics.quantityUnit", "Choose a weight unit from the catalog").asException());
    }

    private LotRules.Context planContext(PlanRow plan) {
        return new LotRules.Context(catalog.unitCodes("QUANTITY_WEIGHT"), Set.of(), Set.of(), Set.of(), List.of(), Set.of(),
                plan.productionStart(), plan.productionEnd(), true, true, true, SupplyTypes.today());
    }

    private static LotBasics withUnit(LotBasics b, String unit) {
        return new LotBasics(b.lotName(), b.description(), b.additionalInfo(), b.additionalSupply(), b.totalQuantity(), unit,
                b.harvestDate(), b.expectedHarvestDate(), b.availableFrom(), b.availableUntil());
    }

    private static LotBasics withTotal(LotBasics b, BigDecimal total) {
        return new LotBasics(b.lotName(), b.description(), b.additionalInfo(), b.additionalSupply(), total, b.quantityUnit(),
                b.harvestDate(), b.expectedHarvestDate(), b.availableFrom(), b.availableUntil());
    }

    private com.fasterxml.jackson.databind.JsonNode read(String text) {
        try {
            return json.readTree(text);
        } catch (JsonProcessingException failure) {
            throw new IllegalStateException("Stored lot version is not JSON", failure);
        }
    }
}

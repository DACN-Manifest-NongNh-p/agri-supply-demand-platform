package com.agrisupply.platform.service;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;

import com.agrisupply.platform.domain.SupplyTypes;
import com.agrisupply.platform.domain.SupplyTypes.EvidenceType;
import com.agrisupply.platform.domain.SupplyTypes.LotStatus;
import com.agrisupply.platform.domain.SupplyTypes.PlanStatus;
import com.agrisupply.platform.domain.VerificationTypes.Status;
import com.agrisupply.platform.dto.SupplyDtos.EvidenceView;
import com.agrisupply.platform.dto.SupplyDtos.GradeView;
import com.agrisupply.platform.dto.SupplyDtos.LotBasics;
import com.agrisupply.platform.dto.SupplyDtos.LotOriginView;
import com.agrisupply.platform.dto.SupplyDtos.LotQuality;
import com.agrisupply.platform.dto.SupplyDtos.LotSummary;
import com.agrisupply.platform.dto.SupplyDtos.LotTerms;
import com.agrisupply.platform.dto.SupplyDtos.LotView;
import com.agrisupply.platform.dto.SupplyDtos.QualityValueView;
import com.agrisupply.platform.dto.SupplyDtos.StandardRequest;
import com.agrisupply.platform.dto.SupplyDtos.StandardView;
import com.agrisupply.platform.dto.SupplyDtos.TermsView;
import com.agrisupply.platform.repository.SupplyCatalogRepository;
import com.agrisupply.platform.repository.SupplyLotRepository;
import com.agrisupply.platform.repository.SupplyLotRepository.EvidenceRow;
import com.agrisupply.platform.repository.SupplyLotRepository.LotRow;
import com.agrisupply.platform.repository.SupplyLotRepository.QualityRow;
import com.agrisupply.platform.repository.SupplyLotRepository.StandardRow;
import com.agrisupply.platform.repository.SupplyLotRepository.TermsRow;

/** Builds the views of a lot and the inputs of LotRules from what is stored. */
@Component
class LotAssembler {

    private final SupplyLotRepository lots;
    private final SupplyCatalogRepository catalog;

    LotAssembler(SupplyLotRepository lots, SupplyCatalogRepository catalog) {
        this.lots = lots;
        this.catalog = catalog;
    }

    /** The lot's parts, loaded once. */
    record Parts(LotRow lot, List<QualityRow> quality, List<StandardRow> standards, List<EvidenceRow> evidence, TermsRow terms) {
    }

    Parts parts(LotRow lot) {
        return new Parts(lot, lots.quality(lot.id(), lot.productId()), lots.standards(lot.id()), lots.evidence(lot.id()),
                lots.terms(lot.id()).orElse(null));
    }

    /** Rejected areas take their lots off sale; any other area keeps them, self-declared until verified. */
    static boolean areaUsable(LotRow lot) {
        return !Status.REJECTED.name().equals(lot.areaStatus());
    }

    static boolean identityVerified(LotRow lot) {
        return Status.VERIFIED.name().equals(lot.identityStatus());
    }

    /** The status as of today, which may be ahead of the stored one until the hourly check runs (SRD02-FR-44). */
    static LotStatus status(LotRow lot, LocalDate today) {
        return LotStatusRules.derive(counters(lot), today);
    }

    static LotStatusRules.Counters counters(LotRow lot) {
        return new LotStatusRules.Counters(LotStatus.valueOf(lot.status()), lot.available(), lot.reserved(), lot.inTransaction(),
                lot.availableUntil(), lot.transactionsCompleted());
    }

    static String hiddenReason(LotRow lot, LotStatus status, LocalDate today) {
        return LotStatusRules.hiddenReason(status, lot.availableUntil(), today, areaUsable(lot), identityVerified(lot));
    }

    // ── Rule inputs ───────────────────────────────────────────────────────

    LotRules.Context context(LotRow lot, LocalDate today) {
        List<LotRules.AttributeSpec> attributes = catalog.attributes(lot.productId()).stream()
                .map(a -> new LotRules.AttributeSpec(a.name(), a.valueType(), a.min(), a.max(), a.required())).toList();
        Set<String> grades = catalog.grades(lot.productId()).stream().map(SupplyCatalogRepository.GradeRow::code)
                .collect(Collectors.toSet());
        return new LotRules.Context(catalog.unitCodes("QUANTITY_WEIGHT"), catalog.unitCodes("PRICE_UNIT"),
                catalog.unitCodes("CURRENCY"), grades, attributes, catalog.standardCodes(), lot.productionStart(),
                lot.productionEnd(), PlanStatus.ACTIVE.name().equals(lot.planStatus()), areaUsable(lot),
                identityVerified(lot), today);
    }

    LotRules.LotData data(Parts parts) {
        List<LotRules.EvidenceInfo> evidence = parts.evidence().stream()
                .map(e -> new LotRules.EvidenceInfo(e.id(), EvidenceType.valueOf(e.type()))).toList();
        return new LotRules.LotData(basics(parts.lot()), quality(parts), terms(parts.lot(), parts.terms()), evidence,
                parts.lot().accuracyConfirmedAt() != null);
    }

    static LotBasics basics(LotRow lot) {
        return new LotBasics(lot.lotName(), lot.description(), lot.additionalInfo(), lot.additionalSupply(), lot.total(),
                lot.unitCode(), lot.harvestDate(), lot.expectedHarvestDate(), lot.availableFrom(), lot.availableUntil());
    }

    static LotQuality quality(Parts parts) {
        LotRow lot = parts.lot();
        Map<String, String> values = new LinkedHashMap<>();
        parts.quality().stream().filter(q -> q.value() != null).forEach(q -> values.put(q.name(), q.value()));
        List<StandardRequest> standards = parts.standards().stream()
                .map(s -> new StandardRequest(s.standardCode(), s.otherName(), s.certificateEvidenceId())).toList();
        return new LotQuality(lot.gradeCode(), values, standards, lot.packagingType(), lot.packagingSpec(),
                lot.storageCondition(), lot.storageTemperature());
    }

    /** Stored terms in the request shape; a lot without terms yet answers with empty ones. */
    static LotTerms terms(LotRow lot, TermsRow t) {
        if (t == null) {
            return new LotTerms(null, null, null, null, null, null, null, null, null, null, null, null, null, null,
                    Boolean.TRUE, lot.moq(), null, null);
        }
        return new LotTerms(t.askingPrice(), t.currency(), t.priceUnit(), t.priceNote(), t.province(), t.ward(), t.address(),
                t.locationSource(), t.placeRef(), t.latitude(), t.longitude(), t.deliveryMethod(), t.transportConditions(),
                t.transitStorageConditions(), t.partialSupplyAllowed(), lot.moq(), t.offerValidUntil(), t.termsDescription());
    }

    // ── Views ─────────────────────────────────────────────────────────────

    LotView view(LotRow lot) {
        return view(parts(lot));
    }

    LotView view(Parts parts) {
        LotRow lot = parts.lot();
        LocalDate today = SupplyTypes.today();
        LotStatus status = status(lot, today);
        String hidden = hiddenReason(lot, status, today);
        Set<String> editable = LotRules.editable(status, lot.reserved(), lot.inTransaction()).stream().map(Enum::name)
                .collect(Collectors.toCollection(java.util.TreeSet::new));
        return new LotView(lot.id(), lot.lotCode(), status.name(), origin(lot), lot.productId(), lot.productName(),
                lot.productNameVi(), lot.varietyId(), lot.varietyName(), lot.lotName(), lot.description(), lot.additionalInfo(),
                lot.additionalSupply(), lot.harvestDate(), lot.expectedHarvestDate(), lot.availableFrom(), lot.availableUntil(),
                lot.total(), lot.available(), lot.reserved(), lot.inTransaction(), lot.unitCode(), lot.moq(), grade(lot),
                qualityValues(parts.quality()), standards(parts.standards()), lot.packagingType(), lot.packagingSpec(),
                lot.storageCondition(), lot.storageTemperature(), evidence(parts.evidence(), false), termsView(parts.terms()),
                lot.accuracyConfirmedAt(), lot.overPlanReason(), lot.currentVersion(), lot.publishedAt(), lot.cancelledAt(),
                lot.cancelReason(), hidden == null, hidden, editable, lot.createdAt(), lot.updatedAt());
    }

    LotSummary summary(LotRow lot) {
        LocalDate today = SupplyTypes.today();
        LotStatus status = status(lot, today);
        String hidden = hiddenReason(lot, status, today);
        TermsRow terms = lots.terms(lot.id()).orElse(null);
        // Files come oldest first: the first photo is the lot's picture.
        UUID photo = lots.evidence(lot.id()).stream().filter(e -> EvidenceType.PRODUCT_IMAGE.name().equals(e.type()))
                .map(EvidenceRow::id).findFirst().orElse(null);
        return new LotSummary(lot.id(), lot.lotCode(), lot.lotName(), status.name(), lot.planCode(), lot.areaName(),
                lot.productName(), lot.productNameVi(), lot.varietyName(), lot.gradeName(), lot.total(), lot.available(),
                lot.reserved(), lot.inTransaction(), lot.unitCode(), lot.availableFrom(), lot.availableUntil(),
                terms == null ? null : terms.askingPrice(), hidden == null, hidden, lot.publishedAt(), lot.updatedAt(), photo);
    }

    static LotOriginView origin(LotRow lot) {
        return new LotOriginView(lot.planId(), lot.planCode(), lot.season(), lot.productionYear(), lot.productionStart(),
                lot.productionEnd(), lot.cultivationMethod(), lot.areaId(), lot.areaCode(), lot.areaName(), lot.province(),
                lot.ward(), lot.areaStatus(), lot.puc(), lot.pucVerified());
    }

    static GradeView grade(LotRow lot) {
        return lot.gradeCode() == null ? null : new GradeView(lot.gradeCode(), lot.gradeName(), lot.gradeRank());
    }

    static List<QualityValueView> qualityValues(List<QualityRow> rows) {
        return rows.stream().map(q -> new QualityValueView(q.name(), q.valueType(), q.unit(), q.required(), q.value(),
                q.value() == null ? null : q.declarationType())).toList();
    }

    /** Standards are self-declared, certificates or not (SRD02-D13). */
    static List<StandardView> standards(List<StandardRow> rows) {
        return rows.stream().map(s -> new StandardView(s.id(), s.standardCode(), s.standardName() != null ? s.standardName()
                : s.otherName(), s.otherName(), s.certificateEvidenceId(), "SELF_DECLARED")).toList();
    }

    /** sealedOnly: what a buyer sees, files of published versions only. */
    static List<EvidenceView> evidence(List<EvidenceRow> rows, boolean sealedOnly) {
        return rows.stream().filter(e -> !sealedOnly || e.firstVersion() != null)
                .map(e -> new EvidenceView(e.id(), e.type(), e.fileName(), e.contentType(), e.sizeBytes(), e.description(),
                        e.uploadedAt(), e.firstVersion() == null)).toList();
    }

    static TermsView termsView(TermsRow t) {
        if (t == null) {
            return null;
        }
        return new TermsView(t.askingPrice(), t.currency(), t.priceUnit(), t.priceNote(), t.province(), t.ward(), t.address(),
                t.locationSource(), t.placeRef(), t.latitude(), t.longitude(), t.zoneCode(), t.zoneName(), t.deliveryMethod(),
                t.transportConditions(), t.transitStorageConditions(), t.partialSupplyAllowed(), t.offerValidUntil(),
                t.termsDescription());
    }
}

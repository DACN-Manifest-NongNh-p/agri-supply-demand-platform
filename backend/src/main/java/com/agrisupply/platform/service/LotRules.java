package com.agrisupply.platform.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import com.agrisupply.platform.domain.SupplyTypes.DeliveryMethod;
import com.agrisupply.platform.domain.SupplyTypes.EditGroup;
import com.agrisupply.platform.domain.SupplyTypes.EvidenceType;
import com.agrisupply.platform.domain.SupplyTypes.LotStatus;
import com.agrisupply.platform.domain.SupplyTypes.PackagingType;
import com.agrisupply.platform.domain.VerificationTypes.LocationSource;
import com.agrisupply.platform.dto.SupplyDtos.LotBasics;
import com.agrisupply.platform.dto.SupplyDtos.LotQuality;
import com.agrisupply.platform.dto.SupplyDtos.LotTerms;
import com.agrisupply.platform.dto.SupplyDtos.OverPlanView;
import com.agrisupply.platform.dto.SupplyDtos.StandardRequest;
import com.agrisupply.platform.exception.FieldErrors;

/**
 * Checks of a supply lot (B2-VAL01 → VAL14 with SRD02-D10 → D14) and the edit matrix of SRD-02 §5.7. Pure
 * functions. Error keys are prefixed with the section the field belongs to: basics., quality., terms.
 */
public final class LotRules {

    private LotRules() {
    }

    /** A quality attribute of the lot's crop type, from the catalog. */
    public record AttributeSpec(String name, String valueType, BigDecimal min, BigDecimal max, boolean required) {
    }

    /** An evidence file already attached to the lot. */
    public record EvidenceInfo(UUID id, EvidenceType type) {
    }

    /**
     * Catalog and origin facts the checks need.
     *
     * @param weightUnits  active weight unit codes (and the plan's unit is one of them)
     * @param priceUnits   active price unit codes
     * @param currencies   active currency codes
     * @param gradeCodes   grade codes of the crop type; empty if the crop has no grades
     * @param attributes   quality attributes of the crop type
     * @param standards    active standard codes
     */
    public record Context(Set<String> weightUnits, Set<String> priceUnits, Set<String> currencies,
                          Set<String> gradeCodes, List<AttributeSpec> attributes, Set<String> standards,
                          LocalDate planStart, LocalDate planEnd, boolean planActive, boolean areaVerified,
                          boolean identityVerified, LocalDate today) {
    }

    /** Everything stored for a lot, in the request shapes, so a revision compares section by section. */
    public record LotData(LotBasics basics, LotQuality quality, LotTerms terms, List<EvidenceInfo> evidence,
                          boolean accuracyConfirmed) {
    }

    // ── Sections ──────────────────────────────────────────────────────────

    /**
     * Basics (FR-19, B2-VAL04, VAL06 → VAL08). complete: also what publication needs; a draft only needs a
     * quantity and a unit, and whatever else it has must be well formed.
     */
    public static void basics(FieldErrors errors, LotBasics b, Context context, boolean complete) {
        if (b == null) {
            errors.add("basics", "Required");
            return;
        }
        errors.required("basics.totalQuantity", b.totalQuantity());
        errors.positive("basics.totalQuantity", b.totalQuantity());
        errors.required("basics.quantityUnit", b.quantityUnit());
        if (b.quantityUnit() != null && !context.weightUnits().contains(b.quantityUnit())) {
            errors.add("basics.quantityUnit", "Choose a weight unit from the catalog");
        }
        errors.maxLength("basics.lotName", b.lotName(), 255);
        errors.maxLength("basics.description", b.description(), 4000);
        if (complete) {
            errors.required("basics.description", b.description());
            if (b.harvestDate() == null && b.expectedHarvestDate() == null) {
                errors.add("basics.expectedHarvestDate", "Give the harvest date or the expected harvest date");
            }
            errors.required("basics.availableFrom", b.availableFrom());
            errors.required("basics.availableUntil", b.availableUntil());
            if (b.availableUntil() != null && b.availableUntil().isBefore(context.today())) {
                errors.add("basics.availableUntil", "Cannot be in the past");
            }
        }
        // B2-VAL08: the harvest falls in the plan's production period (A-04).
        inPlan(errors, "basics.harvestDate", b.harvestDate(), context);
        inPlan(errors, "basics.expectedHarvestDate", b.expectedHarvestDate(), context);
        // B2-VAL07: ready no later than the deadline.
        if (b.availableFrom() != null && b.availableUntil() != null && b.availableFrom().isAfter(b.availableUntil())) {
            errors.add("basics.availableFrom", "On or before the supply deadline");
        }
        // Ready no earlier than the harvest (SRD-02 §5.3, B2-VAL08).
        LocalDate harvest = b.harvestDate() != null ? b.harvestDate() : b.expectedHarvestDate();
        if (b.availableFrom() != null && harvest != null && b.availableFrom().isBefore(harvest)) {
            errors.add("basics.availableFrom", "On or after the harvest date");
        }
    }

    /** Quality, grade, standards, packaging (FR-23 → FR-27, B2-VAL09, VAL10). */
    public static void quality(FieldErrors errors, LotQuality q, List<EvidenceInfo> evidence, Context context, boolean complete) {
        if (q == null) {
            if (complete) {
                errors.add("quality", "Declare the quality of the lot");
            }
            return;
        }
        if (q.gradeCode() != null && !context.gradeCodes().contains(q.gradeCode())) {
            errors.add("quality.gradeCode", "Choose a grade of this crop");
        }
        // No grade is required: a farmer cannot grade their own produce; quality is compared at delivery.
        Map<String, String> values = q.attributes() == null ? Map.of() : q.attributes();
        Set<String> known = context.attributes().stream().map(AttributeSpec::name).collect(Collectors.toSet());
        values.keySet().stream().filter(name -> !known.contains(name))
                .forEach(name -> errors.add("quality.attributes." + name, "Not an attribute of this crop"));
        for (AttributeSpec spec : context.attributes()) {
            String key = "quality.attributes." + spec.name();
            String value = values.get(spec.name());
            if (value == null || value.isBlank()) {
                if (complete && spec.required()) {
                    errors.add(key, "Required");
                }
                continue;
            }
            String problem = attributeProblem(spec, value.strip());
            if (problem != null) {
                errors.add(key, problem);
            }
        }

        Set<UUID> certificates = evidence.stream().filter(e -> e.type() == EvidenceType.STANDARD_CERTIFICATE)
                .map(EvidenceInfo::id).collect(Collectors.toSet());
        List<StandardRequest> standards = q.standards() == null ? List.of() : q.standards();
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < standards.size(); i++) {
            StandardRequest s = standards.get(i);
            String key = "quality.standards[" + i + "]";
            boolean catalog = s.standardCode() != null && !s.standardCode().isBlank();
            boolean other = s.otherName() != null && !s.otherName().isBlank();
            if (catalog == other) {
                errors.add(key, "Choose a standard from the list or name another one");
                continue;
            }
            if (catalog && !context.standards().contains(s.standardCode())) {
                errors.add(key, "Unknown standard: " + s.standardCode());
            }
            if (other && s.otherName().length() > 150) {
                errors.add(key, "At most 150 characters");
            }
            String identity = catalog ? s.standardCode() : "other:" + s.otherName().strip().toLowerCase();
            if (!seen.add(identity)) {
                errors.add(key, "Listed twice");
            }
            if (s.certificateEvidenceId() != null && !certificates.contains(s.certificateEvidenceId())) {
                errors.add(key, "Attach a certificate file of this lot");
            } else if (complete && s.certificateEvidenceId() == null) {
                errors.add(key, "Attach the certificate of this standard");
            }
        }

        errors.oneOf("quality.packagingType", q.packagingType(), PackagingType.class);
        errors.maxLength("quality.packagingSpec", q.packagingSpec(), 255);
        errors.maxLength("quality.storageCondition", q.storageCondition(), 255);
        errors.maxLength("quality.storageTemperature", q.storageTemperature(), 50);
        if (complete) {
            errors.required("quality.packagingType", q.packagingType());
            errors.required("quality.packagingSpec", q.packagingSpec());
            errors.required("quality.storageCondition", q.storageCondition());
        }
    }

    /** Supply terms (FR-31 → FR-33, B2-VAL11, VAL12). */
    public static void terms(FieldErrors errors, LotTerms t, LotBasics basics, Context context, boolean complete) {
        if (t == null) {
            if (complete) {
                errors.add("terms", "Declare the supply terms of the lot");
            }
            return;
        }
        if (t.askingPrice() != null) {
            errors.positive("terms.askingPrice", t.askingPrice());
            errors.required("terms.currency", t.currency());
            errors.required("terms.priceUnit", t.priceUnit());
        }
        if (t.currency() != null && !context.currencies().contains(t.currency())) {
            errors.add("terms.currency", "Choose a currency from the catalog");
        }
        if (t.priceUnit() != null && !context.priceUnits().contains(t.priceUnit())) {
            errors.add("terms.priceUnit", "Choose a price unit from the catalog");
        }
        errors.oneOf("terms.deliveryMethod", t.deliveryMethod(), DeliveryMethod.class);
        errors.oneOf("terms.deliveryLocationSource", t.deliveryLocationSource(), LocationSource.class);
        if ((t.deliveryLatitude() == null) != (t.deliveryLongitude() == null)) {
            errors.add("terms.deliveryLatitude", "Give both coordinates or neither");
        }
        errors.maxLength("terms.deliveryAddress", t.deliveryAddress(), 500);
        errors.maxLength("terms.deliveryProvince", t.deliveryProvince(), 100);
        errors.maxLength("terms.deliveryWard", t.deliveryWard(), 100);
        // B2-VAL11: 0 < MOQ <= total.
        if (t.minimumOrderQuantity() != null) {
            errors.positive("terms.minimumOrderQuantity", t.minimumOrderQuantity());
            if (basics != null && basics.totalQuantity() != null
                    && t.minimumOrderQuantity().compareTo(basics.totalQuantity()) > 0) {
                errors.add("terms.minimumOrderQuantity", "At most the lot quantity");
            }
        }
        if (t.offerValidUntil() != null && basics != null && basics.availableUntil() != null
                && t.offerValidUntil().isAfter(basics.availableUntil())) {
            errors.add("terms.offerValidUntil", "On or before the supply deadline");
        }
        if (complete) {
            errors.required("terms.deliveryProvince", t.deliveryProvince());
            errors.required("terms.deliveryAddress", t.deliveryAddress());
            errors.required("terms.deliveryMethod", t.deliveryMethod());
        }
    }

    /** Every problem that stops publication (FR-35, FR-38), in one map. */
    public static FieldErrors publication(LotData lot, Context context) {
        FieldErrors errors = new FieldErrors();
        if (!context.identityVerified()) {
            errors.add("lot", "Your supplier identity must be verified to publish");
        } else if (!context.areaVerified()) {
            errors.add("lot", "The production area is being verified again; publish once it is verified");
        } else if (!context.planActive()) {
            errors.add("lot", "The production plan is closed or cancelled");
        }
        basics(errors, lot.basics(), context, true);
        quality(errors, lot.quality(), lot.evidence(), context, true);
        terms(errors, lot.terms(), lot.basics(), context, true);
        if (lot.evidence().stream().noneMatch(e -> e.type() == EvidenceType.PRODUCT_IMAGE)) {
            errors.add("evidence", "Add at least one photo of the produce");
        }
        if (!lot.accuracyConfirmed()) {
            errors.add("accuracy", "Confirm that the quality information and evidence are accurate");
        }
        return errors;
    }

    // ── Edit matrix (SRD-02 §5.7) ─────────────────────────────────────────

    public static Set<EditGroup> editable(LotStatus status, BigDecimal reserved, BigDecimal inTransaction) {
        return switch (status) {
            case DRAFT -> EnumSet.of(EditGroup.DESCRIPTION, EditGroup.TOTAL_QUANTITY, EditGroup.QUANTITY_UNIT,
                    EditGroup.HARVEST_DATE, EditGroup.AVAILABLE_FROM, EditGroup.AVAILABLE_UNTIL, EditGroup.QUALITY,
                    EditGroup.EVIDENCE_ADD, EditGroup.EVIDENCE_REMOVE, EditGroup.PRICE, EditGroup.DELIVERY_TERMS);
            case PUBLISHED, PARTIALLY_RESERVED, FULLY_RESERVED, IN_TRANSACTION -> {
                boolean committed = reserved.signum() > 0 || inTransaction.signum() > 0;
                yield committed
                        ? EnumSet.of(EditGroup.DESCRIPTION, EditGroup.TOTAL_QUANTITY, EditGroup.ACTUAL_HARVEST_DATE,
                                EditGroup.EXTEND_ONLY, EditGroup.EVIDENCE_ADD, EditGroup.PRICE)
                        : EnumSet.of(EditGroup.DESCRIPTION, EditGroup.TOTAL_QUANTITY, EditGroup.HARVEST_DATE,
                                EditGroup.AVAILABLE_FROM, EditGroup.AVAILABLE_UNTIL, EditGroup.QUALITY,
                                EditGroup.EVIDENCE_ADD, EditGroup.PRICE, EditGroup.DELIVERY_TERMS);
            }
            case COMPLETED, CANCELLED, EXPIRED -> EnumSet.noneOf(EditGroup.class);
        };
    }

    /** The groups a revision changes; a null section changes nothing. */
    public static Set<EditGroup> changes(LotData current, LotBasics basics, LotQuality quality, LotTerms terms) {
        Set<EditGroup> groups = EnumSet.noneOf(EditGroup.class);
        if (basics != null) {
            LotBasics b = current.basics();
            if (!same(b.lotName(), basics.lotName()) || !same(b.description(), basics.description())
                    || !same(b.additionalInfo(), basics.additionalInfo())
                    || !same(b.additionalSupply(), basics.additionalSupply())) {
                groups.add(EditGroup.DESCRIPTION);
            }
            if (!same(b.totalQuantity(), basics.totalQuantity())) {
                groups.add(EditGroup.TOTAL_QUANTITY);
            }
            if (!same(b.quantityUnit(), basics.quantityUnit())) {
                groups.add(EditGroup.QUANTITY_UNIT);
            }
            if (!same(b.expectedHarvestDate(), basics.expectedHarvestDate())) {
                groups.add(EditGroup.HARVEST_DATE);
            }
            if (!same(b.harvestDate(), basics.harvestDate())) {
                groups.add(EditGroup.ACTUAL_HARVEST_DATE);
            }
            if (!same(b.availableFrom(), basics.availableFrom())) {
                groups.add(EditGroup.AVAILABLE_FROM);
            }
            if (!same(b.availableUntil(), basics.availableUntil())) {
                groups.add(EditGroup.AVAILABLE_UNTIL);
            }
        }
        if (quality != null && !sameQuality(current.quality(), quality)) {
            groups.add(EditGroup.QUALITY);
        }
        if (terms != null) {
            LotTerms t = current.terms();
            if (!same(t.askingPrice(), terms.askingPrice()) || !same(t.currency(), terms.currency())
                    || !same(t.priceUnit(), terms.priceUnit()) || !same(t.priceNote(), terms.priceNote())
                    || !same(t.offerValidUntil(), terms.offerValidUntil())) {
                groups.add(EditGroup.PRICE);
            }
            if (!same(t.deliveryProvince(), terms.deliveryProvince()) || !same(t.deliveryWard(), terms.deliveryWard())
                    || !same(t.deliveryAddress(), terms.deliveryAddress())
                    || !same(t.deliveryLocationSource(), terms.deliveryLocationSource())
                    || !same(t.deliveryPlaceRef(), terms.deliveryPlaceRef())
                    || !same(t.deliveryLatitude(), terms.deliveryLatitude())
                    || !same(t.deliveryLongitude(), terms.deliveryLongitude())
                    || !same(t.deliveryMethod(), terms.deliveryMethod())
                    || !same(t.transportConditions(), terms.transportConditions())
                    || !same(t.transitStorageConditions(), terms.transitStorageConditions())
                    || !same(t.partialSupplyAllowed(), terms.partialSupplyAllowed())
                    || !same(t.minimumOrderQuantity(), terms.minimumOrderQuantity())
                    || !same(t.termsDescription(), terms.termsDescription())) {
                groups.add(EditGroup.DELIVERY_TERMS);
            }
        }
        return groups;
    }

    /**
     * Whether the revision may make these changes in the lot's state (FR-39, D10, D11). Errors use the first field
     * of each locked group.
     */
    public static void allowed(FieldErrors errors, Set<EditGroup> changed, Set<EditGroup> open, LotBasics current,
                               LotBasics next, LocalDate today) {
        for (EditGroup group : changed) {
            switch (group) {
                case ACTUAL_HARVEST_DATE -> {
                    if (!open.contains(EditGroup.HARVEST_DATE) && !open.contains(EditGroup.ACTUAL_HARVEST_DATE)) {
                        errors.add("basics.harvestDate", locked());
                    } else if (next.harvestDate() == null && current.harvestDate() != null) {
                        errors.add("basics.harvestDate", "The harvest date cannot be removed");
                    }
                }
                case AVAILABLE_UNTIL -> {
                    if (open.contains(EditGroup.AVAILABLE_UNTIL)) {
                        if (next.availableUntil() != null && next.availableUntil().isBefore(today)) {
                            errors.add("basics.availableUntil", "Cannot be in the past");
                        }
                    } else if (open.contains(EditGroup.EXTEND_ONLY)) {
                        if (next.availableUntil() == null || current.availableUntil() == null
                                || !next.availableUntil().isAfter(current.availableUntil())) {
                            errors.add("basics.availableUntil", "Part of the lot is committed; the deadline can only move later");
                        }
                    } else {
                        errors.add("basics.availableUntil", locked());
                    }
                }
                default -> {
                    if (!open.contains(group)) {
                        errors.add(fieldOf(group), locked());
                    }
                }
            }
        }
    }

    // ── Over plan (SRD02-D12) ─────────────────────────────────────────────

    /**
     * The plan's lots against its expected quantity, all in the plan's unit. declaredBase is the lots' total in the
     * base unit (kg); planFactor converts the plan's unit to it. Returns null while within the tolerance.
     */
    public static OverPlanView overPlan(BigDecimal expected, BigDecimal planFactor, String planUnit, BigDecimal declaredBase,
                                        BigDecimal tolerancePercent) {
        BigDecimal declared = declaredBase.divide(planFactor, 3, RoundingMode.HALF_UP);
        BigDecimal tolerance = expected.multiply(tolerancePercent).divide(BigDecimal.valueOf(100), 3, RoundingMode.HALF_UP);
        BigDecimal excess = declared.subtract(expected.add(tolerance));
        if (excess.signum() <= 0) {
            return null;
        }
        return new OverPlanView(expected.stripTrailingZeros(), declared.stripTrailingZeros(), tolerance.stripTrailingZeros(),
                excess.stripTrailingZeros(), planUnit);
    }

    // ── Helpers ───────────────────────────────────────────────────────────

    static String attributeProblem(AttributeSpec spec, String value) {
        return switch (spec.valueType()) {
            case "NUMBER", "PERCENT" -> numberProblem(spec, value);
            case "RANGE" -> {
                String[] parts = value.split("\\s*[-–]\\s*");
                if (parts.length != 2) {
                    yield "Write a range as low–high";
                }
                String low = numberProblem(spec, parts[0]);
                String high = low == null ? numberProblem(spec, parts[1]) : low;
                if (high != null) {
                    yield high;
                }
                yield new BigDecimal(parts[0]).compareTo(new BigDecimal(parts[1])) > 0 ? "The low end is above the high end" : null;
            }
            case "BOOLEAN" -> "true".equalsIgnoreCase(value) || "false".equalsIgnoreCase(value) ? null : "Answer yes or no";
            default -> value.length() > 255 ? "At most 255 characters" : null;
        };
    }

    private static String numberProblem(AttributeSpec spec, String text) {
        BigDecimal number;
        try {
            number = new BigDecimal(text.strip().replace(',', '.'));
        } catch (NumberFormatException failure) {
            return "Enter a number";
        }
        if (spec.min() != null && number.compareTo(spec.min()) < 0 || spec.max() != null && number.compareTo(spec.max()) > 0) {
            return "Between " + plain(spec.min()) + " and " + plain(spec.max());
        }
        return null;
    }

    private static String plain(BigDecimal value) {
        return value == null ? "…" : value.stripTrailingZeros().toPlainString();
    }

    private static void inPlan(FieldErrors errors, String field, LocalDate date, Context context) {
        if (date != null && context.planStart() != null && context.planEnd() != null
                && (date.isBefore(context.planStart()) || date.isAfter(context.planEnd()))) {
            errors.add(field, "Within the plan's production period (" + context.planStart() + " to " + context.planEnd() + ")");
        }
    }

    private static boolean sameQuality(LotQuality a, LotQuality b) {
        return same(a.gradeCode(), b.gradeCode()) && same(a.packagingType(), b.packagingType())
                && same(a.packagingSpec(), b.packagingSpec()) && same(a.storageCondition(), b.storageCondition())
                && same(a.storageTemperature(), b.storageTemperature())
                && attributes(a.attributes()).equals(attributes(b.attributes()))
                && standards(a.standards()).equals(standards(b.standards()));
    }

    private static Map<String, String> attributes(Map<String, String> values) {
        Map<String, String> clean = new LinkedHashMap<>();
        if (values != null) {
            values.forEach((name, value) -> {
                if (value != null && !value.isBlank()) {
                    clean.put(name, value.strip());
                }
            });
        }
        return clean;
    }

    private static Set<String> standards(List<StandardRequest> values) {
        if (values == null) {
            return Set.of();
        }
        return values.stream().map(s -> (s.standardCode() != null && !s.standardCode().isBlank() ? s.standardCode()
                : "other:" + String.valueOf(s.otherName()).strip().toLowerCase()) + "|" + s.certificateEvidenceId())
                .collect(Collectors.toSet());
    }

    /** Equal, with blank text as null and numbers by value. */
    static boolean same(Object a, Object b) {
        Object x = a instanceof String s && s.isBlank() ? null : a;
        Object y = b instanceof String s && s.isBlank() ? null : b;
        if (x instanceof BigDecimal m && y instanceof BigDecimal n) {
            return m.compareTo(n) == 0;
        }
        if (x instanceof String s && y instanceof String t) {
            return s.strip().equals(t.strip());
        }
        return Objects.equals(x, y);
    }

    private static String locked() {
        return "Locked while part of the lot is held or sold, or once the lot has ended";
    }

    private static String fieldOf(EditGroup group) {
        return switch (group) {
            case DESCRIPTION -> "basics.description";
            case TOTAL_QUANTITY -> "basics.totalQuantity";
            case QUANTITY_UNIT -> "basics.quantityUnit";
            case HARVEST_DATE -> "basics.expectedHarvestDate";
            case ACTUAL_HARVEST_DATE -> "basics.harvestDate";
            case AVAILABLE_FROM -> "basics.availableFrom";
            case AVAILABLE_UNTIL, EXTEND_ONLY -> "basics.availableUntil";
            case QUALITY -> "quality";
            case EVIDENCE_ADD, EVIDENCE_REMOVE -> "evidence";
            case PRICE -> "terms.askingPrice";
            case DELIVERY_TERMS -> "terms.deliveryAddress";
        };
    }
}

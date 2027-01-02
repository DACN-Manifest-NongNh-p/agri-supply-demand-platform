package com.agrisupply.platform.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import com.agrisupply.platform.domain.SupplyTypes.ProductionType;
import com.agrisupply.platform.domain.VerificationTypes.CultivationMethod;
import com.agrisupply.platform.domain.VerificationTypes.Season;
import com.agrisupply.platform.dto.SupplyDtos.PlanRequest;
import com.agrisupply.platform.exception.FieldErrors;

/** Checks of a production plan (B1-VAL01 → VAL10 with SRD02-D02, D04 → D06). Pure functions. */
public final class PlanRules {

    private PlanRules() {
    }

    /** The plan's fields that cannot change once it has lots (SRD02-D02). */
    public static final List<String> ROOT_FIELDS = List.of("productionAreaId", "varietyId", "quantityUnit");

    /**
     * What the checks need to know beyond the request.
     *
     * @param areaFound        the area exists and belongs to the supplier
     * @param areaUsable       the area is not REJECTED (an unverified origin is shown as self-declared)
     * @param identityVerified the supplier identity is VERIFIED
     * @param areaProductIds   crop types the area declares (D04)
     * @param varietyProductId crop type of the chosen variety, or null if the variety is unknown or inactive
     * @param unitIsWeight     the unit code names an active weight unit
     * @param freeHa           area free over the requested period, other plans taken out (D05); null if unknown
     * @param before           the stored plan when editing, else null
     * @param lotHarvestFrom   earliest harvest date of the plan's lots, or null
     * @param lotHarvestTo     latest harvest date of the plan's lots, or null
     */
    public record Context(boolean areaFound, boolean areaUsable, boolean identityVerified, Set<Long> areaProductIds,
                          Long varietyProductId, boolean unitIsWeight, BigDecimal freeHa, Stored before,
                          LocalDate lotHarvestFrom, LocalDate lotHarvestTo, LocalDate today) {
    }

    /** The stored values the edit rules compare with. hasLots: the plan has lots other than cancelled ones. */
    public record Stored(UUID areaId, long varietyId, String quantityUnit, int productionYear, LocalDate productionEnd,
                         boolean hasLots) {
    }

    public static FieldErrors check(PlanRequest plan, Context context) {
        FieldErrors errors = new FieldErrors();
        Stored before = context.before();
        boolean locked = before != null && before.hasLots();

        // Root fields: chosen once the plan has lots (D02).
        if (locked) {
            if (!Objects.equals(plan.productionAreaId(), before.areaId())) {
                errors.add("productionAreaId", "The plan has lots; its production area cannot change");
            }
            if (plan.varietyId() == null || plan.varietyId() != before.varietyId()) {
                errors.add("varietyId", "The plan has lots; its variety cannot change");
            }
            if (!Objects.equals(plan.quantityUnit(), before.quantityUnit())) {
                errors.add("quantityUnit", "The plan has lots; its unit cannot change");
            }
        }

        // B1-VAL01: a usable area of the supplier, and a verified supplier.
        errors.required("productionAreaId", plan.productionAreaId());
        if (plan.productionAreaId() != null && !errors.has("productionAreaId")) {
            if (!context.areaFound()) {
                errors.add("productionAreaId", "Choose one of your production areas");
            } else if (!context.identityVerified()) {
                errors.add("productionAreaId", "Your supplier identity must be verified first");
            } else if (!context.areaUsable()) {
                errors.add("productionAreaId", "This production area was rejected; choose another one");
            }
        }

        // B1-VAL02, VAL03: a catalog variety; of a crop the area declares, when it declares any (D04).
        errors.required("varietyId", plan.varietyId());
        if (plan.varietyId() != null && !errors.has("varietyId")) {
            if (context.varietyProductId() == null) {
                errors.add("varietyId", "Choose a variety from the catalog");
            } else if (context.areaFound() && !context.areaProductIds().isEmpty()
                    && !context.areaProductIds().contains(context.varietyProductId())) {
                errors.add("varietyId", "This crop is not declared for the production area");
            }
        }

        // B1-VAL05: this year or next, from the catalog of seasons (D06). Checked when set or changed.
        errors.required("productionYear", plan.productionYear());
        int year = context.today().getYear();
        boolean yearChanged = before == null || plan.productionYear() == null || plan.productionYear() != before.productionYear();
        if (plan.productionYear() != null && yearChanged && (plan.productionYear() < year || plan.productionYear() > year + 1)) {
            errors.add("productionYear", "Use " + year + " or " + (year + 1));
        }
        errors.required("season", plan.season());
        errors.oneOf("season", plan.season(), Season.class);

        // B1-VAL06, VAL07: the production period and the dates inside it.
        errors.required("productionStart", plan.productionStart());
        errors.required("productionEnd", plan.productionEnd());
        errors.required("sowingDate", plan.sowingDate());
        errors.required("harvestStart", plan.harvestStart());
        errors.required("harvestEnd", plan.harvestEnd());
        LocalDate start = plan.productionStart();
        LocalDate end = plan.productionEnd();
        if (start != null && end != null && !end.isAfter(start)) {
            errors.add("productionEnd", "Must be after the production start");
        }
        boolean endChanged = before == null || !Objects.equals(end, before.productionEnd());
        if (end != null && endChanged && end.isBefore(context.today())) {
            errors.add("productionEnd", "Cannot be in the past");
        }
        order(errors, "sowingDate", plan.sowingDate(), start, "On or after the production start");
        order(errors, "harvestStart", plan.harvestStart(), plan.sowingDate(), "On or after the sowing date");
        order(errors, "harvestEnd", plan.harvestEnd(), plan.harvestStart(), "On or after the harvest start");
        if (plan.harvestEnd() != null && end != null && plan.harvestEnd().isAfter(end)) {
            errors.add("harvestEnd", "On or before the production end");
        }
        if (plan.growthDays() != null && plan.growthDays() <= 0) {
            errors.add("growthDays", "Must be greater than 0");
        }
        // D02: the period keeps every lot's harvest date.
        if (start != null && context.lotHarvestFrom() != null && start.isAfter(context.lotHarvestFrom())) {
            errors.add("productionStart", "A lot of this plan is harvested on " + context.lotHarvestFrom());
        }
        if (end != null && context.lotHarvestTo() != null && end.isBefore(context.lotHarvestTo())) {
            errors.add("productionEnd", "A lot of this plan is harvested on " + context.lotHarvestTo());
        }

        // B1-VAL04: more than 0 and within the area free over the period (D05).
        errors.required("cultivationAreaHa", plan.cultivationAreaHa());
        errors.positive("cultivationAreaHa", plan.cultivationAreaHa());
        if (plan.cultivationAreaHa() != null && !errors.has("cultivationAreaHa") && context.freeHa() != null
                && plan.cultivationAreaHa().compareTo(context.freeHa()) > 0) {
            errors.add("cultivationAreaHa", "Only " + context.freeHa().stripTrailingZeros().toPlainString()
                    + " ha of the area is free over this period");
        }
        errors.required("cultivationMethod", plan.cultivationMethod());
        errors.oneOf("cultivationMethod", plan.cultivationMethod(), CultivationMethod.class);
        errors.required("productionType", plan.productionType());
        errors.oneOf("productionType", plan.productionType(), ProductionType.class);

        // B1-VAL08, VAL09.
        errors.required("expectedQuantity", plan.expectedQuantity());
        errors.positive("expectedQuantity", plan.expectedQuantity());
        errors.required("quantityUnit", plan.quantityUnit());
        if (plan.quantityUnit() != null && !plan.quantityUnit().isBlank() && !context.unitIsWeight()) {
            errors.add("quantityUnit", "Choose a weight unit from the catalog");
        }

        errors.maxLength("technicalInfo", plan.technicalInfo(), 4000);
        errors.maxLength("notes", plan.notes(), 4000);
        errors.maxLength("yieldFactors", plan.yieldFactors(), 4000);
        return errors;
    }

    /** Fields shown read-only because the plan has lots. */
    public static List<String> lockedFields(boolean hasLots) {
        return hasLots ? ROOT_FIELDS : List.of();
    }

    /** Two production periods overlap (D05). */
    public static boolean overlaps(LocalDate aStart, LocalDate aEnd, LocalDate bStart, LocalDate bEnd) {
        return !aStart.isAfter(bEnd) && !bStart.isAfter(aEnd);
    }

    private static void order(FieldErrors errors, String field, LocalDate value, LocalDate notBefore, String message) {
        if (value != null && notBefore != null && value.isBefore(notBefore) && !errors.has(field)) {
            errors.add(field, message);
        }
    }
}

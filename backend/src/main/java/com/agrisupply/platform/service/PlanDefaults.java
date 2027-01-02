package com.agrisupply.platform.service;

import java.time.LocalDate;

import com.agrisupply.platform.dto.SupplyDtos.PlanRequest;
import com.agrisupply.platform.repository.ProductionPlanRepository.PlanRow;

/**
 * What the plan form does not ask (SUP-04): filled for a new plan, kept from the stored one when editing. Only empty
 * fields are filled. Pure functions.
 */
public final class PlanDefaults {

    /** How long a harvest lasts when the supplier only says when it starts. */
    static final int HARVEST_DAYS = 30;

    private PlanDefaults() {
    }

    public static PlanRequest fill(PlanRequest p, PlanRow before, LocalDate today) {
        LocalDate harvest = p.harvestStart();
        Integer year = p.productionYear();
        LocalDate start = p.productionStart();
        LocalDate sowing = p.sowingDate();
        LocalDate harvestEnd = p.harvestEnd();
        LocalDate end = p.productionEnd();
        if (before == null) {
            if (harvest != null) {
                LocalDate first = harvest.isBefore(today) ? harvest : today;
                LocalDate last = harvest.plusDays(HARVEST_DAYS);
                year = or(year, Math.max(harvest.getYear(), today.getYear()));
                start = or(start, first);
                sowing = or(sowing, first);
                harvestEnd = or(harvestEnd, last);
                end = or(end, last);
            }
        } else {
            harvest = or(harvest, before.harvestStart());
            year = or(year, before.productionYear());
            start = or(start, before.productionStart());
            sowing = or(sowing, before.sowingDate());
            harvestEnd = or(harvestEnd, before.harvestEnd());
            end = or(end, before.productionEnd());
            // A harvest moved outside the stored dates widens them; dates the caller sent stay as sent.
            if (!harvest.equals(before.harvestStart())) {
                if (p.sowingDate() == null && harvest.isBefore(sowing)) {
                    sowing = harvest;
                }
                if (p.productionStart() == null && sowing.isBefore(start)) {
                    start = sowing;
                }
                LocalDate last = harvest.plusDays(HARVEST_DAYS);
                boolean past = last.isAfter(end);
                if (p.harvestEnd() == null && (past || harvestEnd.isBefore(harvest))) {
                    harvestEnd = last;
                }
                if (p.productionEnd() == null && past) {
                    end = last;
                }
            }
        }
        return new PlanRequest(p.productionAreaId(), p.varietyId(), year, p.season(), start, end, sowing,
                or(p.growthDays(), before == null ? null : before.growthDays()), harvest, harvestEnd, p.cultivationAreaHa(),
                or(p.cultivationMethod(), before == null ? "CONVENTIONAL" : before.cultivationMethod()),
                or(p.productionType(), before == null ? "OUTDOOR" : before.productionType()), p.expectedQuantity(),
                or(p.quantityUnit(), before == null ? "KG" : before.unitCode()),
                or(p.technicalInfo(), before == null ? null : before.technicalInfo()),
                or(p.notes(), before == null ? null : before.notes()),
                or(p.yieldFactors(), before == null ? null : before.yieldFactors()));
    }

    private static <T> T or(T value, T otherwise) {
        return value != null ? value : otherwise;
    }
}

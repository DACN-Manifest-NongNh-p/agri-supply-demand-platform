package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.dto.SupplyDtos.PlanRequest;
import com.agrisupply.platform.repository.ProductionPlanRepository.PlanRow;

class PlanDefaultsTest {

    private static final LocalDate TODAY = LocalDate.of(2027, 1, 10);

    /** What the form sends: area, variety, season, hectares, harvest day and expected yield. */
    private static PlanRequest form(LocalDate harvest) {
        return new PlanRequest(UUID.randomUUID(), 1L, null, "QUANH_NAM", null, null, null, null, harvest, null,
                BigDecimal.ONE, null, null, new BigDecimal("2000"), null, null, null, null);
    }

    @Test
    void aFutureHarvestIsSownTodayAndEndsThirtyDaysAfterItStarts() {
        PlanRequest plan = PlanDefaults.fill(form(LocalDate.of(2027, 3, 1)), null, TODAY);

        assertThat(plan.sowingDate()).isEqualTo(TODAY);
        assertThat(plan.productionStart()).isEqualTo(TODAY);
        assertThat(plan.harvestEnd()).isEqualTo(plan.productionEnd()).isEqualTo(LocalDate.of(2027, 3, 31));
        assertThat(plan.productionYear()).isEqualTo(2027);
        assertThat(plan.cultivationMethod()).isEqualTo("CONVENTIONAL");
        assertThat(plan.productionType()).isEqualTo("OUTDOOR");
        assertThat(plan.quantityUnit()).isEqualTo("KG");
    }

    @Test
    void aHarvestTenDaysAgoIsSownThatDayAndEndsAfterToday() {
        PlanRequest plan = PlanDefaults.fill(form(TODAY.minusDays(10)), null, TODAY);

        assertThat(plan.sowingDate()).isEqualTo(plan.harvestStart()).isEqualTo(TODAY.minusDays(10));
        assertThat(plan.productionEnd()).isAfter(TODAY);
        assertThat(plan.productionYear()).isEqualTo(2027);
    }

    @Test
    void aLaterHarvestWidensTheEndAndKeepsTheStart() {
        LocalDate start = LocalDate.of(2026, 10, 1);
        LocalDate harvest = LocalDate.of(2027, 2, 1);
        PlanRow before = new PlanRow(null, "PP-1", "s1", null, 1, 1, 2027, "QUANH_NAM", start, harvest.plusDays(30), start,
                null, harvest, harvest.plusDays(30), BigDecimal.ONE, "VIETGAP", "OUTDOOR", BigDecimal.TEN, "TON",
                new BigDecimal("1000"), null, null, null, "ACTIVE", null, null, null, null, null, null, null, null, null,
                null, null, null, null, null, null);

        PlanRequest plan = PlanDefaults.fill(form(harvest.plusDays(60)), before, TODAY);

        assertThat(plan.productionStart()).isEqualTo(start);
        assertThat(plan.sowingDate()).isEqualTo(start);
        assertThat(plan.productionEnd()).isEqualTo(plan.harvestEnd()).isEqualTo(harvest.plusDays(90));
        assertThat(plan.cultivationMethod()).isEqualTo("VIETGAP");
        assertThat(plan.quantityUnit()).isEqualTo("TON");
    }
}

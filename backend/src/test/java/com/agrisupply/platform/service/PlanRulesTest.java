package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.dto.SupplyDtos.PlanRequest;

class PlanRulesTest {

    private static final LocalDate TODAY = LocalDate.of(2027, 1, 10);

    private static PlanRequest plan(String hectares) {
        return PlanDefaults.fill(new PlanRequest(UUID.randomUUID(), 1L, null, "QUANH_NAM", null, null, null, null,
                TODAY.plusDays(40), null, new BigDecimal(hectares), null, null, BigDecimal.TEN, null, null, null, null), null, TODAY);
    }

    private static PlanRules.Context context(boolean areaUsable, String freeHa) {
        return new PlanRules.Context(true, areaUsable, true, Set.of(), 7L, true, new BigDecimal(freeHa), null, null, null, TODAY);
    }

    @Test
    void anAreaWithoutDeclaredCropsTakesAnyVariety() {
        assertThat(PlanRules.check(plan("1"), context(true, "2")).asMap()).isEmpty();
    }

    @Test
    void aRejectedAreaTakesNoPlan() {
        assertThat(PlanRules.check(plan("1"), context(false, "2")).asMap()).containsOnlyKeys("productionAreaId");
    }

    @Test
    void moreHectaresThanAreFreeSaysHowMuchIs() {
        assertThat(PlanRules.check(plan("0.8"), context(true, "0.5")).asMap())
                .containsEntry("cultivationAreaHa", "Only 0.5 ha of the area is free over this period");
    }
}

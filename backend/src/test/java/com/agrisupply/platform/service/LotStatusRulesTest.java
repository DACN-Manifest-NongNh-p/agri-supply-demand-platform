package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.domain.SupplyTypes.LotStatus;

class LotStatusRulesTest {

    private static final LocalDate TODAY = LocalDate.of(2027, 1, 10);

    @Test
    void onlyARejectedAreaOrAnUnverifiedSupplierTakesAnOpenLotOffSale() {
        assertThat(LotStatusRules.hiddenReason(LotStatus.PUBLISHED, TODAY, TODAY, true, true)).isNull();
        assertThat(LotStatusRules.hiddenReason(LotStatus.PUBLISHED, TODAY, TODAY, false, true)).contains("rejected");
        assertThat(LotStatusRules.hiddenReason(LotStatus.PUBLISHED, TODAY, TODAY, true, false)).contains("supplier profile");
    }
}

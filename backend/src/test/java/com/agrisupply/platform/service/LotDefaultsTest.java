package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.dto.SupplyDtos.LotBasics;
import com.agrisupply.platform.dto.SupplyDtos.LotQuality;
import com.agrisupply.platform.dto.SupplyDtos.LotTerms;

class LotDefaultsTest {

    private static final LocalDate FROM = LocalDate.of(2027, 2, 1);
    private static final LotDefaults.Origin ORIGIN = new LotDefaults.Origin("Cát Hòa Lộc", "Đồng Tháp", "Mỹ Xương",
            "Ấp Mỹ Thạnh", LocalDate.of(2027, 1, 1), LocalDate.of(2027, 3, 15));

    private static LotRules.LotData filled(String deliveryMethod) {
        LotBasics basics = new LotBasics(null, "Xoài chín cây", null, null, BigDecimal.TEN, "KG", null, null, FROM,
                FROM.plusDays(10));
        LotQuality quality = new LotQuality(null, Map.of(), List.of(), "CRATE", null, null, null);
        LotTerms terms = new LotTerms(new BigDecimal("25000"), null, null, null, null, null, null, null, null, null, null,
                deliveryMethod, null, null, null, null, null, null);
        return LotDefaults.fill(new LotRules.LotData(basics, quality, terms, List.of(), true), ORIGIN);
    }

    @Test
    void aDeliveryBeforeThePlansHarvestIsExpectedHarvestedOnThatDay() {
        LotRules.LotData lot = filled(null);

        assertThat(lot.basics().expectedHarvestDate()).isEqualTo(FROM);
        assertThat(lot.basics().lotName()).isEqualTo("Cát Hòa Lộc 02/2027");
        assertThat(lot.quality().packagingSpec()).isEqualTo("Sọt");
        assertThat(lot.quality().storageCondition()).isEqualTo(LotDefaults.STORAGE);
        assertThat(lot.terms().deliveryProvince()).isEqualTo("Đồng Tháp");
        assertThat(lot.terms().deliveryMethod()).isEqualTo("BUYER_PICKUP");
        assertThat(lot.terms().priceUnit()).isEqualTo("PER_KG");
    }

    @Test
    void whatTheSupplierChoseStays() {
        assertThat(filled("SUPPLIER_DELIVERY").terms().deliveryMethod()).isEqualTo("SUPPLIER_DELIVERY");
    }
}

package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.domain.SupplyTypes.EvidenceType;
import com.agrisupply.platform.dto.SupplyDtos.LotBasics;
import com.agrisupply.platform.dto.SupplyDtos.LotQuality;
import com.agrisupply.platform.dto.SupplyDtos.LotTerms;

class LotRulesTest {

    private static final LocalDate TODAY = LocalDate.of(2027, 1, 10);
    private static final LotRules.Context CONTEXT = new LotRules.Context(Set.of("KG"), Set.of("PER_KG"), Set.of("VND"),
            Set.of(), List.of(new LotRules.AttributeSpec("Brix", "NUMBER", null, null, true)), Set.of(), TODAY.minusDays(30),
            TODAY.plusDays(90), true, true, true, TODAY);

    private static Map<String, String> publication(List<LotRules.EvidenceInfo> evidence) {
        LotBasics basics = new LotBasics("Xoài", "Xoài chín cây", null, null, BigDecimal.TEN, "KG", null, TODAY, TODAY,
                TODAY.plusDays(10));
        LotQuality quality = new LotQuality(null, Map.of(), List.of(), "CRATE", "Sọt", "Nơi khô mát", null);
        LotTerms terms = new LotTerms(null, null, null, null, "Đồng Tháp", null, "Ấp Mỹ Thạnh", null, null, null, null,
                "BUYER_PICKUP", null, null, true, null, null, null);
        return LotRules.publication(new LotRules.LotData(basics, quality, terms, evidence, true), CONTEXT).asMap();
    }

    @Test
    void aMissingQualityAttributeDoesNotStopPublication() {
        assertThat(publication(List.of(new LotRules.EvidenceInfo(UUID.randomUUID(), EvidenceType.PRODUCT_IMAGE)))).isEmpty();
    }

    @Test
    void aPhotoOfTheProduceIsNeeded() {
        assertThat(publication(List.of())).containsOnlyKeys("evidence");
    }
}

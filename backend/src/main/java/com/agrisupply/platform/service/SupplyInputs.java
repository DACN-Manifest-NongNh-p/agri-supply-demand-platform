package com.agrisupply.platform.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.dto.SupplyDtos.LotBasics;
import com.agrisupply.platform.dto.SupplyDtos.LotQuality;
import com.agrisupply.platform.dto.SupplyDtos.LotTerms;
import com.agrisupply.platform.dto.SupplyDtos.PlanRequest;
import com.agrisupply.platform.dto.SupplyDtos.StandardRequest;

/** Input as one shape: text trimmed, blank text as null, codes in upper case. */
final class SupplyInputs {

    private SupplyInputs() {
    }

    static String text(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.strip();
        return trimmed.isEmpty() ? null : trimmed;
    }

    static String code(String value) {
        String trimmed = text(value);
        return trimmed == null ? null : trimmed.toUpperCase(java.util.Locale.ROOT);
    }

    static PlanRequest plan(PlanRequest p) {
        if (p == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Send the plan");
        }
        return new PlanRequest(p.productionAreaId(), p.varietyId(), p.productionYear(), code(p.season()), p.productionStart(),
                p.productionEnd(), p.sowingDate(), p.growthDays(), p.harvestStart(), p.harvestEnd(), p.cultivationAreaHa(),
                code(p.cultivationMethod()), code(p.productionType()), p.expectedQuantity(), code(p.quantityUnit()),
                text(p.technicalInfo()), text(p.notes()), text(p.yieldFactors()));
    }

    static LotBasics basics(LotBasics b) {
        if (b == null) {
            return null;
        }
        return new LotBasics(text(b.lotName()), text(b.description()), text(b.additionalInfo()), text(b.additionalSupply()),
                b.totalQuantity(), code(b.quantityUnit()), b.harvestDate(), b.expectedHarvestDate(), b.availableFrom(),
                b.availableUntil());
    }

    static LotQuality quality(LotQuality q) {
        if (q == null) {
            return null;
        }
        Map<String, String> attributes = new LinkedHashMap<>();
        if (q.attributes() != null) {
            q.attributes().forEach((name, value) -> {
                String cleanName = text(name);
                String cleanValue = text(value);
                if (cleanName != null && cleanValue != null) {
                    attributes.put(cleanName, cleanValue);
                }
            });
        }
        List<StandardRequest> standards = q.standards() == null ? List.of()
                : q.standards().stream().filter(java.util.Objects::nonNull)
                        .map(s -> new StandardRequest(code(s.standardCode()), text(s.otherName()), s.certificateEvidenceId()))
                        .toList();
        return new LotQuality(code(q.gradeCode()), attributes, standards, code(q.packagingType()), text(q.packagingSpec()),
                text(q.storageCondition()), text(q.storageTemperature()));
    }

    static LotTerms terms(LotTerms t) {
        if (t == null) {
            return null;
        }
        return new LotTerms(t.askingPrice(), code(t.currency()), code(t.priceUnit()), text(t.priceNote()),
                text(t.deliveryProvince()), text(t.deliveryWard()), text(t.deliveryAddress()), code(t.deliveryLocationSource()),
                text(t.deliveryPlaceRef()), t.deliveryLatitude(), t.deliveryLongitude(), code(t.deliveryMethod()),
                text(t.transportConditions()), text(t.transitStorageConditions()),
                t.partialSupplyAllowed() == null ? Boolean.TRUE : t.partialSupplyAllowed(), t.minimumOrderQuantity(),
                t.offerValidUntil(), text(t.termsDescription()));
    }
}

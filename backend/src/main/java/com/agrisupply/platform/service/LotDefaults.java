package com.agrisupply.platform.service;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

import com.agrisupply.platform.dto.SupplyDtos.LotBasics;
import com.agrisupply.platform.dto.SupplyDtos.LotQuality;
import com.agrisupply.platform.dto.SupplyDtos.LotTerms;

/**
 * What the lot form does not ask (SUP-05), filled when the lot is published; only empty fields change. Pure
 * functions.
 */
public final class LotDefaults {

    static final String STORAGE = "Nơi khô mát, tránh nắng";

    private static final DateTimeFormatter MONTH = DateTimeFormatter.ofPattern("MM/yyyy");

    private LotDefaults() {
    }

    /** What a lot takes from its variety, area and plan. */
    public record Origin(String variety, String province, String ward, String address, LocalDate productionStart,
                         LocalDate harvestStart) {
    }

    public static LotRules.LotData fill(LotRules.LotData lot, Origin origin) {
        return new LotRules.LotData(basics(lot.basics(), origin), quality(lot.quality()), terms(lot.terms(), origin),
                lot.evidence(), lot.accuracyConfirmed());
    }

    private static LotBasics basics(LotBasics b, Origin origin) {
        LocalDate from = b.availableFrom();
        String name = b.lotName() != null || from == null ? b.lotName() : origin.variety() + " " + MONTH.format(from);
        LocalDate expected = b.expectedHarvestDate();
        // The plan's harvest, but not after the first delivery day and not before production starts.
        if (expected == null && b.harvestDate() == null && from != null) {
            expected = origin.harvestStart() != null && origin.harvestStart().isBefore(from) ? origin.harvestStart() : from;
            if (origin.productionStart() != null && expected.isBefore(origin.productionStart())) {
                expected = origin.productionStart();
            }
        }
        return new LotBasics(name, b.description(), b.additionalInfo(), b.additionalSupply(), b.totalQuantity(),
                or(b.quantityUnit(), "KG"), b.harvestDate(), expected, from, b.availableUntil());
    }

    private static LotQuality quality(LotQuality q) {
        return new LotQuality(q.gradeCode(), q.attributes(), q.standards(), q.packagingType(),
                or(q.packagingSpec(), packagingName(q.packagingType())), or(q.storageCondition(), STORAGE),
                q.storageTemperature());
    }

    private static LotTerms terms(LotTerms t, Origin origin) {
        boolean priced = t.askingPrice() != null;
        return new LotTerms(t.askingPrice(), priced ? or(t.currency(), "VND") : t.currency(),
                priced ? or(t.priceUnit(), "PER_KG") : t.priceUnit(), t.priceNote(),
                or(t.deliveryProvince(), origin.province()), or(t.deliveryWard(), origin.ward()),
                or(t.deliveryAddress(), origin.address()), t.deliveryLocationSource(), t.deliveryPlaceRef(),
                t.deliveryLatitude(), t.deliveryLongitude(), or(t.deliveryMethod(), "BUYER_PICKUP"),
                t.transportConditions(), t.transitStorageConditions(), or(t.partialSupplyAllowed(), Boolean.TRUE),
                t.minimumOrderQuantity(), t.offerValidUntil(), t.termsDescription());
    }

    private static String packagingName(String type) {
        if (type == null) {
            return null;
        }
        return switch (type) {
            case "CARTON" -> "Thùng";
            case "CRATE" -> "Sọt";
            case "BAG" -> "Bao";
            case "BASKET" -> "Rổ";
            case "BULK" -> "Hàng xá";
            default -> "Khác";
        };
    }

    private static <T> T or(T value, T otherwise) {
        return value != null ? value : otherwise;
    }
}

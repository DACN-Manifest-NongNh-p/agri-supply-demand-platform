package com.agrisupply.platform.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Stream;

import com.agrisupply.platform.dto.TradeDtos.Acceptance;
import com.agrisupply.platform.dto.TradeDtos.AdditionalTerms;
import com.agrisupply.platform.dto.TradeDtos.Inspection;
import com.agrisupply.platform.dto.TradeDtos.Instalment;
import com.agrisupply.platform.dto.TradeDtos.OtherTerms;
import com.agrisupply.platform.dto.TradeDtos.Packaging;
import com.agrisupply.platform.dto.TradeDtos.Rejection;
import com.agrisupply.platform.dto.TradeDtos.SettlementTerms;
import com.agrisupply.platform.dto.TradeDtos.Storage;
import com.agrisupply.platform.dto.TradeDtos.Transportation;
import com.agrisupply.platform.exception.FieldErrors;

/** What the terms must hold (SUP-11). The form of the supplier checks the same before it sends. */
final class TermSheetRules {

    private static final Set<String> METHODS = Set.of("SUPPLIER_DELIVERY", "BUYER_PICKUP", "THIRD_PARTY_LOGISTICS");
    private static final Set<String> PAYERS = Set.of("SUPPLIER", "BUYER", "SHARED");
    private static final BigDecimal WIDEST_TOLERANCE = BigDecimal.valueOf(20);
    private static final BigDecimal WHOLE = BigDecimal.valueOf(100);
    private static final int LONGEST_TEXT = 1000;

    private TermSheetRules() {
    }

    /** A draft may be unfinished, but what it already holds must make sense. */
    static void draft(AdditionalTerms terms) {
        FieldErrors errors = new FieldErrors();
        if (terms == null) {
            errors.add("form", "Required");
        } else {
            values(errors, terms);
        }
        errors.throwIfAny("These terms cannot be saved");
    }

    /** Everything a buyer needs to answer; a second or later version also says what changed. */
    static void submit(AdditionalTerms terms, String changeReason, boolean revising) {
        FieldErrors errors = new FieldErrors();
        if (terms == null) {
            errors.add("form", "Required");
            errors.throwIfAny("These terms cannot be sent");
            return;
        }
        Packaging packaging = terms.packaging();
        errors.required("packaging.specification", packaging == null ? null : packaging.specification());
        errors.required("packaging.material", packaging == null ? null : packaging.material());
        Storage storage = terms.storage();
        errors.required("storage.temperature", storage == null ? null : storage.temperature());
        errors.required("storage.preHandoverRequirement", storage == null ? null : storage.preHandoverRequirement());
        Transportation transport = terms.transportation();
        errors.required("transportation.deliveryLocation", transport == null ? null : transport.deliveryLocation());
        errors.required("transportation.deliveryMethod", transport == null ? null : transport.deliveryMethod());
        errors.required("transportation.transportCostBy", transport == null ? null : transport.transportCostBy());
        if (transport == null || transport.deliveryFrom() == null || transport.deliveryTo() == null
                || transport.deliveryTo().isBefore(transport.deliveryFrom())) {
            errors.add("transportation.deliveryWindow", "Give both delivery dates, the last one not before the first");
        }
        Inspection inspection = terms.inspection();
        errors.required("inspection.method", inspection == null ? null : inspection.method());
        errors.required("inspection.timingAndLocation", inspection == null ? null : inspection.timingAndLocation());
        Acceptance acceptance = terms.acceptance();
        errors.required("acceptance.criteria",
                list(acceptance == null ? null : acceptance.criteria()).filter(line -> !line.isBlank()).toList());
        errors.required("acceptance.tolerancePercent", acceptance == null ? null : acceptance.tolerancePercent());
        errors.required("acceptance.acceptanceWindow", acceptance == null ? null : acceptance.acceptanceWindow());
        Rejection rejection = terms.rejection();
        errors.required("rejection.conditions", rejection == null ? null : rejection.conditions());
        errors.required("rejection.handlingProcedure", rejection == null ? null : rejection.handlingProcedure());
        SettlementTerms settlement = terms.settlement();
        errors.required("settlement.paymentMethod", settlement == null ? null : settlement.paymentMethod());
        instalments(errors, settlement);
        values(errors, terms);
        if (revising) {
            errors.required("changeReason", changeReason);
        }
        errors.maxLength("changeReason", changeReason, LONGEST_TEXT);
        errors.throwIfAny("These terms cannot be sent");
    }

    private static void instalments(FieldErrors errors, SettlementTerms settlement) {
        List<Instalment> items = settlement == null || settlement.instalments() == null ? List.of() : settlement.instalments();
        boolean incomplete = items.stream().anyMatch(item -> item == null || item.label() == null || item.label().isBlank()
                || item.percent() == null || item.percent().signum() <= 0 || item.dueDays() == null || item.dueDays() < 0);
        if (incomplete) {
            errors.add("settlement.instalments", "Each instalment needs a name, a share above 0 and a number of days");
        } else if (items.stream().map(Instalment::percent).reduce(BigDecimal.ZERO, BigDecimal::add).compareTo(WHOLE) != 0) {
            errors.add("settlement.instalments", "The instalments must add up to exactly 100%");
        }
    }

    /** Checks of single values, for a draft as much as for a version. */
    private static void values(FieldErrors errors, AdditionalTerms terms) {
        Transportation transport = terms.transportation();
        if (transport != null) {
            if (transport.deliveryMethod() != null && !METHODS.contains(transport.deliveryMethod())) {
                errors.add("transportation.deliveryMethod", "Unknown value: " + transport.deliveryMethod());
            }
            if (transport.transportCostBy() != null && !PAYERS.contains(transport.transportCostBy())) {
                errors.add("transportation.transportCostBy", "Unknown value: " + transport.transportCostBy());
            }
        }
        BigDecimal tolerance = terms.acceptance() == null ? null : terms.acceptance().tolerancePercent();
        if (tolerance != null && (tolerance.signum() < 0 || tolerance.compareTo(WIDEST_TOLERANCE) > 0)) {
            errors.add("acceptance.tolerancePercent", "The tolerance must be between 0 and 20%");
        }
        texts(terms).forEach(text -> errors.maxLength("form", text, LONGEST_TEXT));
    }

    private static Stream<String> texts(AdditionalTerms terms) {
        Packaging p = terms.packaging();
        Storage s = terms.storage();
        Transportation t = terms.transportation();
        Inspection i = terms.inspection();
        Acceptance a = terms.acceptance();
        Rejection r = terms.rejection();
        SettlementTerms m = terms.settlement();
        OtherTerms o = terms.otherTerms();
        return Stream.of(
                p == null ? Stream.<String>empty() : Stream.of(p.specification(), p.material(), p.unitWeight(), p.labelling()),
                s == null ? Stream.<String>empty() : Stream.of(s.temperature(), s.humidityAndVentilation(), s.preHandoverRequirement()),
                t == null ? Stream.<String>empty() : Stream.of(t.deliveryLocation(), t.vehicleAndLoading()),
                i == null ? Stream.<String>empty() : Stream.of(i.method(), i.timingAndLocation(), i.evaluationNotes()),
                a == null ? Stream.<String>empty() : Stream.concat(list(a.criteria()), Stream.of(a.acceptanceWindow())),
                r == null ? Stream.<String>empty() : Stream.of(r.conditions(), r.handlingProcedure()),
                m == null ? Stream.<String>empty() : Stream.concat(Stream.of(m.paymentMethod(), m.requiredDocuments()),
                        list(m.instalments()).map(Instalment::label)),
                o == null ? Stream.<String>empty() : Stream.of(o.penalties(), o.disputeResolution(), o.notes()))
                .flatMap(group -> group).filter(Objects::nonNull);
    }

    private static <T> Stream<T> list(List<T> items) {
        return items == null ? Stream.empty() : items.stream().filter(Objects::nonNull);
    }
}

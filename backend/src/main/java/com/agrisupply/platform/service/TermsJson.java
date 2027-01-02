package com.agrisupply.platform.service;

import java.util.Map;

import org.springframework.stereotype.Component;

import com.agrisupply.platform.dto.TradeDtos.AdditionalTerms;
import com.agrisupply.platform.dto.TradeDtos.TransactionSnapshot;
import com.agrisupply.platform.dto.TradeDtos.Transportation;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;

/** Reads and writes the JSON of a term sheet. A time stored as a number is in milliseconds. */
@Component
public class TermsJson {

    /** Older names of the delivery methods, still found in stored versions. */
    private static final Map<String, String> METHODS = Map.of("SUPPLIER_DELIVERS", "SUPPLIER_DELIVERY",
            "BUYER_PICKS_UP", "BUYER_PICKUP", "AGREED_CARRIER", "THIRD_PARTY_LOGISTICS");

    private final ObjectMapper mapper;

    public TermsJson(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    public AdditionalTerms terms(String json) {
        AdditionalTerms terms = read(json, AdditionalTerms.class);
        if (terms == null || terms.transportation() == null) {
            return terms;
        }
        Transportation t = terms.transportation();
        String method = t.deliveryMethod() == null ? null : METHODS.getOrDefault(t.deliveryMethod(), t.deliveryMethod());
        return new AdditionalTerms(terms.packaging(), terms.storage(),
                new Transportation(t.deliveryLocation(), t.deliveryFrom(), t.deliveryTo(), method, t.transportCostBy(),
                        t.vehicleAndLoading()),
                terms.inspection(), terms.acceptance(), terms.rejection(), terms.settlement(), terms.otherTerms());
    }

    public TransactionSnapshot snapshot(String json) {
        return read(json, TransactionSnapshot.class);
    }

    public String write(Object value) {
        try {
            return mapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Cannot write the terms", e);
        }
    }

    private <T> T read(String json, Class<T> type) {
        if (json == null) {
            return null;
        }
        try {
            return mapper.readerFor(type)
                    .without(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES,
                            DeserializationFeature.READ_DATE_TIMESTAMPS_AS_NANOSECONDS)
                    .readValue(json);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Stored terms cannot be read", e);
        }
    }
}

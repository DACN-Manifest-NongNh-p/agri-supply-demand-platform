package com.agrisupply.platform.domain;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.EnumSet;
import java.util.Set;

/**
 * Value sets of supply management (M05, M06), as in the CHECK constraints of V5__supply_management.sql.
 * docs/srd/02. srd_supply_management.md.
 */
public final class SupplyTypes {

    private SupplyTypes() {
    }

    /** Dates of the supply flows are Vietnamese calendar days (DR-G04). */
    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    public static LocalDate today() {
        return LocalDate.now(ZONE);
    }

    /** SRD02-D01: no review step; a saved plan is in use at once. */
    public enum PlanStatus { ACTIVE, CLOSED, CANCELLED }

    public enum ProductionType { OUTDOOR, GREENHOUSE, OTHER }

    /** SRD-02 §5.5. */
    public enum LotStatus {
        DRAFT, PUBLISHED, PARTIALLY_RESERVED, FULLY_RESERVED, IN_TRANSACTION, COMPLETED, CANCELLED, EXPIRED;

        /** Has been published and is neither finished nor cancelled. */
        public boolean live() {
            return this == PUBLISHED || this == PARTIALLY_RESERVED || this == FULLY_RESERVED || this == IN_TRANSACTION;
        }

        /** No change is possible any more. */
        public boolean ended() {
            return this == COMPLETED || this == CANCELLED || this == EXPIRED;
        }

        /** Shows in search and takes new reservations, given the extra conditions of SRD-02 §5.6. */
        public boolean offering() {
            return this == PUBLISHED || this == PARTIALLY_RESERVED;
        }
    }

    public enum EvidenceType { PRODUCT_IMAGE, HARVEST_MEDIA, TEST_RESULT, STANDARD_CERTIFICATE, OTHER }

    public enum DeliveryMethod { SUPPLIER_DELIVERY, BUYER_PICKUP, THIRD_PARTY_LOGISTICS }

    public enum PackagingType { CARTON, CRATE, BAG, BASKET, BULK, OTHER }

    /** What changed a lot's quantity counters (SRD02-FR-51). */
    public enum QuantityOperation { PUBLISH, TOTAL_CHANGED, RESERVE, RELEASE, COMMIT, CANCEL_TRANSACTION, COMPLETE }

    /**
     * Groups of lot fields that may be edited, by lot state (SRD-02 §5.7). The API sends the groups open now,
     * so the frontend does not keep its own copy of the matrix.
     */
    public enum EditGroup {
        DESCRIPTION, TOTAL_QUANTITY, QUANTITY_UNIT, HARVEST_DATE, ACTUAL_HARVEST_DATE, AVAILABLE_FROM,
        AVAILABLE_UNTIL, EXTEND_ONLY, QUALITY, EVIDENCE_ADD, EVIDENCE_REMOVE, PRICE, DELIVERY_TERMS;

        public static final Set<EditGroup> NONE = EnumSet.noneOf(EditGroup.class);
    }
}

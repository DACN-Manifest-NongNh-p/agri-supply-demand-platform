package com.agrisupply.platform.domain;

/** Value sets of buyer-led procurement (SRD03 B3.1): the CHECK lists of demand, supplier_proposal and their children. */
public final class ProcurementTypes {

    private ProcurementTypes() {
    }

    public enum DemandStatus {
        DRAFT, PUBLISHED, CLOSED, NO_PROPOSAL, UNDER_EVALUATION, AWARDED, CANCELLED
    }

    public enum SupplierScope {
        ALL_VERIFIED, RESTRICTED
    }

    public enum CriteriaType {
        PRICE, QUALITY, CAPACITY, DELIVERY_TIME, OTHER
    }

    public enum ProposalStatus {
        SUBMITTED, UNDER_REVIEW, SELECTED, NOT_SELECTED, WITHDRAWN, INVALID
    }

    public enum NegotiationStatus {
        PENDING, ACCEPTED, REJECTED, COUNTERED, WITHDRAWN
    }

    public enum Side {
        BUYER, SUPPLIER
    }

    public enum AllocationStatus {
        PENDING_SUPPLIER_CONFIRMATION, CONFIRMED, DECLINED
    }

    public enum DeliveryMethod {
        SUPPLIER_DELIVERY, BUYER_PICKUP, THIRD_PARTY_LOGISTICS
    }

    /** award.status has no CHECK list; these are the values the service writes. */
    public enum AwardStatus {
        PENDING_CONFIRMATION, PARTIALLY_CONFIRMED, CONFIRMED
    }
}

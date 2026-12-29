package com.agrisupply.platform.domain;

/** Value sets of the supplier-led auction (SRD03 B3.2): the CHECK lists of auction, bid and auction_allocation. */
public final class AuctionTypes {

    private AuctionTypes() {
    }

    public enum AuctionStatus {
        DRAFT, SCHEDULED, ACTIVE, ENDED, PENDING_CONFIRMATION, COMPLETED, CANCELLED, NO_WINNER
    }

    public enum EndReason {
        SCHEDULED_END, SUPPLIER_EARLY_END
    }

    public enum BidStatus {
        SUBMITTED, WITHDRAWN, ACCEPTED, REJECTED, CONFIRMED, DECLINED, EXPIRED
    }

    public enum AuctionAllocationStatus {
        PENDING_CONFIRMATION, CONFIRMED, DECLINED, EXPIRED, RELEASED
    }
}

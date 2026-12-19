package com.agrisupply.platform.service;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.agrisupply.platform.repository.SupplyLotRepository;

/**
 * Tells a supplier that lots went out of search because their area or their identity is being verified again
 * (SRD02-D08, FR-50). Nothing about the lots changes: they come back by themselves once verified.
 */
@Component
public class SupplyNotices {

    private final SupplyLotRepository lots;
    private final NotificationService notifications;

    public SupplyNotices(SupplyLotRepository lots, NotificationService notifications) {
        this.lots = lots;
        this.notifications = notifications;
    }

    public void areaReverification(String supplierId, UUID areaId, String areaCode) {
        hidden(supplierId, lots.offeringCodesOnArea(areaId), "while production area " + areaCode + " is verified again");
    }

    public void identityReverification(String supplierId) {
        hidden(supplierId, lots.offeringCodesOfSupplier(supplierId), "while your supplier profile is verified again");
    }

    private void hidden(String supplierId, List<String> codes, String why) {
        if (codes.isEmpty()) {
            return;
        }
        notifications.notify(supplierId, codes.size() == 1 ? "Lot " + codes.get(0) + " is hidden for now"
                        : codes.size() + " lots are hidden for now",
                "Buyers do not see " + String.join(", ", codes) + " " + why
                        + ". Held and sold quantities carry on; the lots show again once verified.",
                "/supplier/lots");
    }
}

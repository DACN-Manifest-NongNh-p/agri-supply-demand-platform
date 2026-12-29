package com.agrisupply.platform.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Deadlines of buyer-led procurement (SRD03 B3.1): closes demands whose submission deadline has passed (B3.1.4) and
 * lets award allocations lapse when the supplier did not confirm in time (FR-B3.1-36). Runs every minute.
 */
@Component
public class ProcurementJob {

    private static final Logger log = LoggerFactory.getLogger(ProcurementJob.class);

    private final ProcurementService procurement;

    public ProcurementJob(ProcurementService procurement) {
        this.procurement = procurement;
    }

    @Scheduled(fixedDelayString = "${app.procurement.check-ms:60000}", initialDelayString = "${app.procurement.first-check-ms:20000}")
    public void run() {
        try {
            int closed = procurement.closeDue();
            int lapsed = procurement.lapseAllocations();
            if (closed + lapsed > 0) {
                log.info("Procurement deadlines: {} demand(s) closed, {} allocation(s) lapsed", closed, lapsed);
            }
        } catch (RuntimeException failure) {
            log.warn("Could not apply the procurement deadlines", failure);
        }
    }
}

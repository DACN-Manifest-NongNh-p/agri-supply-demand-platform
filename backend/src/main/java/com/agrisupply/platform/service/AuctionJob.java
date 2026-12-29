package com.agrisupply.platform.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Clock of supplier-led auctions (SRD03 B3.2): opens and ends auctions on time and lets unconfirmed results expire. */
@Component
public class AuctionJob {

    private static final Logger log = LoggerFactory.getLogger(AuctionJob.class);

    private final AuctionService auctions;

    public AuctionJob(AuctionService auctions) {
        this.auctions = auctions;
    }

    @Scheduled(fixedDelayString = "${app.auction.check-ms:30000}", initialDelayString = "${app.auction.first-check-ms:20000}")
    public void run() {
        try {
            int changed = auctions.tick();
            int lapsed = auctions.lapseAllocations();
            if (changed + lapsed > 0) {
                log.info("Auction clock: {} auction(s) opened or ended, {} result(s) expired", changed, lapsed);
            }
        } catch (RuntimeException failure) {
            log.warn("Could not apply the auction clock", failure);
        }
    }
}

package com.agrisupply.platform.service;

import java.time.LocalDate;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import com.agrisupply.platform.domain.SupplyTypes;
import com.agrisupply.platform.domain.SupplyTypes.LotStatus;
import com.agrisupply.platform.repository.SupplyLotRepository;
import com.agrisupply.platform.repository.SupplyLotRepository.LotRow;

/**
 * Takes lots past their supply deadline off offer (SRD02-FR-44, D10): what is held or sold carries on, the rest is no
 * longer offered. Runs every hour by default (NFR-10); each lot in its own transaction.
 */
@Component
public class LotExpiryJob {

    private static final Logger log = LoggerFactory.getLogger(LotExpiryJob.class);

    private final SupplyLotRepository lots;
    private final NotificationService notifications;
    private final TransactionTemplate transactions;

    public LotExpiryJob(SupplyLotRepository lots, NotificationService notifications, TransactionTemplate transactions) {
        this.lots = lots;
        this.notifications = notifications;
        this.transactions = transactions;
    }

    @Scheduled(cron = "${app.supply.expiry-cron:0 7 * * * *}", zone = "Asia/Ho_Chi_Minh")
    public void run() {
        int changed = runFor(SupplyTypes.today());
        if (changed > 0) {
            log.info("Supply deadline check: {} lot(s) changed status", changed);
        }
    }

    /** Returns how many lots changed status. */
    public int runFor(LocalDate today) {
        int changed = 0;
        for (UUID id : lots.liveAndPastDeadline(today)) {
            try {
                Boolean moved = transactions.execute(status -> expire(id, today));
                if (Boolean.TRUE.equals(moved)) {
                    changed++;
                }
            } catch (RuntimeException failure) {
                log.warn("Could not apply the supply deadline to lot {}", id, failure);
            }
        }
        return changed;
    }

    private boolean expire(UUID id, LocalDate today) {
        LotRow lot = lots.findForUpdate(id).orElse(null);
        if (lot == null) {
            return false;
        }
        LotStatus before = LotStatus.valueOf(lot.status());
        LotStatus after = LotStatusRules.derive(LotAssembler.counters(lot), today);
        if (after == before) {
            return false;
        }
        lots.setStatus(id, after.name());
        notifications.notify(lot.supplierId(), "Lot " + lot.lotCode() + " passed its supply deadline",
                after == LotStatus.EXPIRED ? "The lot has expired. Create a new lot to offer more of this harvest."
                        : "The lot is no longer offered; what is held or sold carries on. It is now "
                        + LotQuantityService.label(after) + ".",
                "/supplier/lots/" + id);
        return true;
    }
}

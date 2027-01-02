package com.agrisupply.platform.service;

import java.time.LocalDate;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.agrisupply.platform.domain.SupplyTypes;
import com.agrisupply.platform.domain.VerificationTypes.Status;
import com.agrisupply.platform.dto.SupplierHomeDtos.HomeBadges;
import com.agrisupply.platform.dto.SupplierHomeDtos.SupplierHomeView;
import com.agrisupply.platform.repository.SupplierHomeRepository;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplierRepository.SupplierRow;

/** The supplier's home page: who they are, what waits for them, and the lots, harvests and demands worth a look (SUP-01). */
@Service
public class SupplierHomeService {

    /** Months on the harvest timeline, the current one included. */
    private static final int HARVEST_MONTHS = 6;

    private final UserService users;
    private final SupplierRepository suppliers;
    private final SupplierHomeRepository home;

    public SupplierHomeService(UserService users, SupplierRepository suppliers, SupplierHomeRepository home) {
        this.users = users;
        this.suppliers = suppliers;
        this.home = home;
    }

    @Transactional
    public SupplierHomeView view(Jwt jwt) {
        String me = users.sync(jwt).id();
        SupplierRow profile = suppliers.find(me).orElse(null);
        LocalDate today = SupplyTypes.today();
        LocalDate from = today.withDayOfMonth(1);
        return new SupplierHomeView(
                profile == null ? null : profile.legalName(),
                profile == null ? Status.NOT_SUBMITTED.name() : profile.review().status(),
                home.transactionCodes(me),
                new HomeBadges(home.proposalsToAnswer(me), home.auctionsToAllocate(me), home.contractsToAct(me)),
                home.lots(me, today),
                home.harvests(me, from, from.plusMonths(HARVEST_MONTHS)),
                home.closingDemands(),
                home.openDemands());
    }
}

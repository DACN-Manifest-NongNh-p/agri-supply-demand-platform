package com.agrisupply.platform.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.agrisupply.platform.dto.SupplierHomeDtos.ClosingDemand;
import com.agrisupply.platform.dto.SupplierHomeDtos.HarvestWindow;
import com.agrisupply.platform.dto.SupplierHomeDtos.LotVolume;

class SupplierHomeRepositoryTest extends RepositoryTestDatabase {

    private static final LocalDate TODAY = LocalDate.of(2027, 1, 10);

    private SupplierHomeRepository home;
    private int next;

    @BeforeEach
    void catalog() {
        home = new SupplierHomeRepository(jdbc);
        sql("INSERT INTO product (id, name, name_vi, crop_category_id) VALUES (1, 'Mango', 'Xoài', 1)");
        sql("INSERT INTO variety (id, product_id, name) VALUES (1, 1, 'Cát Hòa Lộc')");
        sql("""
                INSERT INTO measurement_unit (id, code, name, symbol, category, conversion_factor) VALUES
                (1, 'KG', 'Kilogram', 'kg', 'QUANTITY_WEIGHT', 1), (2, 'TON', 'Tonne', 't', 'QUANTITY_WEIGHT', 1000)""");
    }

    /** Ids a test can refer to: id(1), id(2)... */
    private static String id(int n) {
        return "'00000000-0000-0000-0000-%012d'".formatted(n);
    }

    private int lot(String supplier, String status, int unit, double available, double reserved, double inTransaction, String until) {
        int n = ++next;
        boolean draft = status.equals("DRAFT");
        sql("""
                INSERT INTO supply_lot (id, code, production_plan_id, supplier_id, production_area_id, product_id, variety_id,
                    total_quantity, available_quantity, reserved_quantity, in_transaction_quantity, quantity_unit_id,
                    available_to, status, published_at, current_version)
                VALUES (%s, 'SL-%d', %s, '%s', %s, 1, 1, %s, %s, %s, %s, %d, '%s', '%s', %s, %d)"""
                .formatted(id(n), n, id(1), supplier, id(1), available + reserved + inTransaction, available, reserved, inTransaction, unit,
                        until, status, draft ? "NULL" : "now()", draft ? 0 : 1));
        return n;
    }

    private void plan(String supplier, String status, String from, String to) {
        int n = ++next;
        sql("""
                INSERT INTO production_plan (id, code, supplier_id, production_area_id, product_id, variety_id, year, season, period_from, period_to,
                    sowing_date, harvest_from, harvest_to, cultivation_area_ha, cultivation_method, type, expected_quantity, quantity_unit_id, status, cancelled_at)
                SELECT %s, 'PP-%d', '%s', %s, 1, 1, 2027, 'DONG_XUAN', '2026-01-01', '2028-01-01', '2026-01-01', '%s', '%s', 1,
                    'CONVENTIONAL', 'OUTDOOR', 8, 2, '%s', %s"""
                .formatted(id(n), n, supplier, id(1), from, to, status, status.equals("CANCELLED") ? "now()" : "NULL"));
    }

    private void demand(String code, String status, String dueIn) {
        int n = ++next;
        sql("""
                INSERT INTO demand (id, code, buyer_id, delivery_from, delivery_to, delivery_location, budget, currency_unit_id, submission_due_at, status, published_at)
                VALUES (%s, '%s', 'b1', '2027-02-01', '2027-02-02', 'TP. Hồ Chí Minh', NULL, NULL, now() + interval '%s', '%s', now())"""
                .formatted(id(n), code, dueIn, status));
        sql("INSERT INTO demand_item (demand_id, no, product_id, product_description, required_quantity, quantity_unit_id) VALUES (%s, 1, 1, 'Mango', 5, 2)"
                .formatted(id(n)));
    }

    private int proposal(String supplier, int demand) {
        int n = ++next;
        sql("""
                INSERT INTO supplier_proposal (id, code, demand_id, supplier_id, supply_lot_id, offered_quantity, quantity_unit_id, unit_price, price_unit_id,
                    currency_unit_id, delivery_date, delivery_location, delivery_method)
                VALUES (%s, 'PR-%d', %s, '%s', %s, 1, 1, 1, 1, 1, '2027-02-01', 'x', 'SUPPLIER_DELIVERY')"""
                .formatted(id(n), n, id(demand), supplier, id(n)));
        return n;
    }

    private int transaction(String supplier) {
        int n = ++next;
        sql("INSERT INTO trade_transaction (id, code, buyer_id, supplier_id, supply_lot_id, delivery_terms) VALUES (%s, 'TX-%d', 'b1', '%s', %s, 'x')"
                .formatted(id(n), n, supplier, id(1)));
        return n;
    }

    @Test
    void lotsAreTheThreeLargestOnOfferInKg() {
        lot("s1", "PUBLISHED", 1, 100, 0, 0, "2027-02-01");
        lot("s1", "PARTIALLY_RESERVED", 2, 1.2, 0.3, 0.5, "2027-02-01");
        lot("s1", "PUBLISHED", 1, 900, 0, 0, "2027-01-10");
        lot("s1", "PUBLISHED", 1, 500, 0, 0, "2027-02-01");
        lot("s1", "DRAFT", 1, 9000, 0, 0, "2027-02-01");
        lot("s1", "FULLY_RESERVED", 1, 0, 9000, 0, "2027-02-01");
        lot("s1", "PUBLISHED", 1, 9000, 0, 0, "2027-01-09");
        lot("s2", "PUBLISHED", 1, 9000, 0, 0, "2027-02-01");

        var lots = home.lots("s1", TODAY);

        assertThat(lots).extracting(lot -> lot.availableKg().intValueExact()).containsExactly(1200, 900, 500);
        LotVolume tonnes = lots.get(0);
        assertThat(tonnes.reservedKg()).isEqualByComparingTo(new BigDecimal(300));
        assertThat(tonnes.inTransactionKg()).isEqualByComparingTo(new BigDecimal(500));
        assertThat(tonnes.productNameVi()).isEqualTo("Xoài");
    }

    @Test
    void harvestsOverlapTheComingMonthsAndAreStillPlanned() {
        plan("s1", "ACTIVE", "2027-03-01", "2027-03-20");
        plan("s1", "ACTIVE", "2026-12-20", "2027-01-05");
        plan("s1", "ACTIVE", "2026-12-01", "2026-12-31");
        plan("s1", "ACTIVE", "2027-07-01", "2027-07-20");
        plan("s1", "CANCELLED", "2027-02-01", "2027-02-20");
        plan("s2", "ACTIVE", "2027-02-01", "2027-02-20");

        var harvests = home.harvests("s1", LocalDate.of(2027, 1, 1), LocalDate.of(2027, 7, 1));

        assertThat(harvests).extracting(HarvestWindow::harvestFrom).containsExactly(LocalDate.of(2026, 12, 20), LocalDate.of(2027, 3, 1));
        assertThat(harvests.get(0).expectedKg()).isEqualByComparingTo(new BigDecimal(8000));
    }

    @Test
    void closingDemandsAreTheFourNextToCloseOfAllStillOpen() {
        for (int day = 6; day >= 1; day--) {
            demand("D" + day, "PUBLISHED", day + " days");
        }
        demand("LATE", "PUBLISHED", "-1 day");
        demand("CLOSED", "CLOSED", "1 hour");

        var demands = home.closingDemands();

        assertThat(demands).extracting(ClosingDemand::code).containsExactly("D1", "D2", "D3", "D4");
        assertThat(demands.get(0).requiredKg()).isEqualByComparingTo(new BigDecimal(5000));
        assertThat(demands.get(0).varietyName()).isNull();
        assertThat(home.openDemands()).isEqualTo(6);
    }

    @Test
    void aDemandWaitingForTwoAnswersCountsOnce() {
        int both = proposal("s1", 900);
        sql("INSERT INTO award_allocation (award_id, supplier_proposal_id, status) VALUES (%s, %s, 'PENDING_SUPPLIER_CONFIRMATION')".formatted(id(1), id(both)));
        sql("INSERT INTO proposal_negotiation (supplier_proposal_id, round_no, initiator_role, status, proposed_unit_price) VALUES (%s, 1, 'BUYER', 'PENDING', 1)".formatted(id(both)));
        int mine = proposal("s1", 901);
        sql("INSERT INTO proposal_negotiation (supplier_proposal_id, round_no, initiator_role, status, proposed_unit_price) VALUES (%s, 1, 'SUPPLIER', 'PENDING', 1)".formatted(id(mine)));
        int other = proposal("s2", 902);
        sql("INSERT INTO award_allocation (award_id, supplier_proposal_id, status) VALUES (%s, %s, 'PENDING_SUPPLIER_CONFIRMATION')".formatted(id(1), id(other)));

        assertThat(home.proposalsToAnswer("s1")).isEqualTo(1);
    }

    @Test
    void onlyMyEndedAuctionsNeedAnAllocation() {
        for (String status : new String[] { "ACTIVE", "SCHEDULED", "ENDED" }) {
            auction("s1", status);
        }
        auction("s2", "ENDED");

        assertThat(home.auctionsToAllocate("s1")).isEqualTo(1);
    }

    private void auction(String supplier, String status) {
        int n = ++next;
        sql("""
                INSERT INTO auction (id, code, supply_lot_id, supplier_id, name, starting_price, currency_unit_id, price_unit_id, quantity,
                    minimum_bid_quantity, start_at, end_at, delivery_location, status)
                VALUES (%s, 'AU-%d', %s, '%s', 'Mango', 1, 1, 1, 10, 1, '2027-01-01', '2027-01-02', 'x', '%s')"""
                .formatted(id(n), n, id(n), supplier, status));
    }

    @Test
    void aTransactionWithTermsAndASignatureToDoCountsOnce() {
        int busy = transaction("s1");
        sql("INSERT INTO term_sheet (id, code, trade_transaction_id, status) VALUES (%s, 'TS-1', %s, 'REVISION_REQUESTED')".formatted(id(800), id(busy)));
        sql("""
                INSERT INTO contract (id, code, term_sheet_version_id, term_sheet_id, trade_transaction_id, file_url, effective_date, expiry_date)
                VALUES (%s, 'CT-1', %s, %s, %s, 'x', '2027-01-01', '2027-02-01')""".formatted(id(801), id(1), id(800), id(busy)));
        sql("INSERT INTO contract_signing (contract_id, party_role, status) VALUES (%s, 'SUPPLIER', 'PENDING')".formatted(id(801)));
        int buyersTurn = transaction("s1");
        sql("INSERT INTO term_sheet (code, trade_transaction_id, status) VALUES ('TS-2', %s, 'PENDING_BUYER_REVIEW')".formatted(id(buyersTurn)));
        transaction("s2");

        assertThat(home.contractsToAct("s1")).isEqualTo(1);
        assertThat(home.transactionCodes("s1")).containsExactly("TX-" + busy, "TX-" + buyersTurn);
    }
}

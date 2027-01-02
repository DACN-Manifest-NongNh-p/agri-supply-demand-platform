package com.agrisupply.platform.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class AuctionRepositoryTest extends RepositoryTestDatabase {

    private static final String ID = "'00000000-0000-0000-0000-000000000001'";

    private AuctionRepository auctions;

    @BeforeEach
    void data() {
        auctions = new AuctionRepository(jdbc);
        sql("INSERT INTO product (id, name, crop_category_id) VALUES (1, 'Mango', 1)");
        sql("INSERT INTO variety (id, product_id, name) VALUES (1, 1, 'Cát Hòa Lộc')");
        sql("INSERT INTO supplier (id, legal_name, status) VALUES ('s1', 'HTX Thuận Nam', 'VERIFIED')");
        sql("""
                INSERT INTO production_area (id, code, supplier_id, name, province, status)
                VALUES (%s, 'VT-1', 's1', 'Vườn', 'Đồng Tháp', 'VERIFIED')""".formatted(ID));
        sql("""
                INSERT INTO supply_lot (id, code, production_plan_id, supplier_id, production_area_id, product_id, variety_id,
                    total_quantity, available_quantity, reserved_quantity, in_transaction_quantity, quantity_unit_id,
                    minimum_order_quantity, available_from, available_to, status, published_at, current_version)
                VALUES (%1$s, 'LOT-1', %1$s, 's1', %1$s, 1, 1, 3000, 0, 3000, 0, 1, 200, '2027-01-10', '2027-01-25',
                    'PUBLISHED', now(), 1)""".formatted(ID));
        sql("""
                INSERT INTO auction (id, code, supply_lot_id, supplier_id, name, starting_price, currency_unit_id, price_unit_id,
                    quantity, minimum_bid_quantity, start_at, end_at, delivery_location, status)
                VALUES (%1$s, 'AU-1', %1$s, 's1', 'Xoài', 28000, 1, 1, 3000, 500, '2027-01-01', '2027-02-01', 'x', 'ACTIVE')"""
                .formatted(ID));
    }

    @Test
    void theHighestPriceCountsEveryBidThatWasNotWithdrawn() {
        assertThat(auctions.auction("AU-1").orElseThrow().highestPrice()).isNull();
        assertThat(auctions.auction("AU-1").orElseThrow().originChecked()).isTrue();

        bid("b1", 30000, "SUBMITTED");
        bid("b2", 33000, "SUBMITTED");
        bid("b3", 31000, "SUBMITTED");
        assertThat(auctions.auction("AU-1").orElseThrow().highestPrice()).isEqualByComparingTo(new BigDecimal(33000));

        // Allocating keeps the figure; withdrawing does not.
        sql("UPDATE bid SET status = 'ACCEPTED' WHERE buyer_id = 'b2'");
        assertThat(auctions.auction("AU-1").orElseThrow().highestPrice()).isEqualByComparingTo(new BigDecimal(33000));
        sql("UPDATE bid SET status = 'WITHDRAWN' WHERE buyer_id = 'b2'");
        assertThat(auctions.auction("AU-1").orElseThrow().highestPrice()).isEqualByComparingTo(new BigDecimal(31000));
    }

    private void bid(String buyer, int price, String status) {
        sql("""
                INSERT INTO bid (id, auction_id, buyer_id, price, quantity, status)
                VALUES (gen_random_uuid(), %s, '%s', %d, 500, '%s')""".formatted(ID, buyer, price, status));
    }
}

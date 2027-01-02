package com.agrisupply.platform.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.agrisupply.platform.dto.SupplyDtos.MarketFilter;
import com.agrisupply.platform.dto.SupplyDtos.MarketLotCard;

class MarketRepositoryTest extends RepositoryTestDatabase {

    private static final LocalDate TODAY = LocalDate.of(2027, 1, 10);

    private MarketRepository market;
    private int next;

    @BeforeEach
    void catalog() {
        market = new MarketRepository(jdbc);
        sql("INSERT INTO product (id, name, name_vi, crop_category_id) VALUES (1, 'Mango', 'Xoài', 1)");
        sql("INSERT INTO variety (id, product_id, name) VALUES (1, 1, 'Cát Hòa Lộc')");
        sql("""
                INSERT INTO measurement_unit (id, code, name, symbol, category, conversion_factor)
                VALUES (1, 'KG', 'Kilogram', 'kg', 'QUANTITY_WEIGHT', 1)""");
        sql("INSERT INTO supplier (id, legal_name, status) VALUES ('s1', 'HTX Xoài Thuận Nam', 'VERIFIED')");
    }

    private static String id(int n) {
        return "'00000000-0000-0000-0000-%012d'".formatted(n);
    }

    /** A published lot of 2000 kg on its own production area. */
    private String lot(String areaStatus, boolean pucVerified) {
        int n = ++next;
        sql("""
                INSERT INTO production_area (id, code, supplier_id, name, province, status, puc, is_puc_verified)
                VALUES (%s, 'VT-%d', 's1', 'Vườn %d', 'Đồng Tháp', '%s', 'VN-DTOR-%d', %s)"""
                .formatted(id(n), n, n, areaStatus, n, pucVerified));
        sql("""
                INSERT INTO supply_lot (id, code, production_plan_id, supplier_id, production_area_id, product_id, variety_id,
                    total_quantity, available_quantity, reserved_quantity, in_transaction_quantity, quantity_unit_id,
                    minimum_order_quantity, available_from, available_to, status, published_at, current_version)
                VALUES (%s, 'LOT-%d', %s, 's1', %s, 1, 1, 2000, 2000, 0, 0, 1, 200, '2027-01-10', '2027-01-25',
                    'PUBLISHED', now(), 1)""".formatted(id(n), n, id(1), id(n)));
        return "LOT-" + n;
    }

    private static MarketFilter filter(Boolean originChecked, String search) {
        return new MarketFilter(null, null, null, null, null, null, null, null, null, null, null, null, null, null, 0, 20,
                originChecked, search);
    }

    @Test
    void lotsOfRejectedAreasAreNotOnOfferAndUncheckedOnesAreMarked() {
        String checked = lot("VERIFIED", true);
        String unchecked = lot("NOT_SUBMITTED", false);
        String rejected = lot("REJECTED", false);

        var page = market.search(filter(null, null), "buyer", TODAY);

        assertThat(page.items()).extracting(MarketLotCard::lotCode).containsExactlyInAnyOrder(checked, unchecked);
        assertThat(page.total()).isEqualTo(2);
        assertThat(market.card(rejected, "buyer", TODAY)).isEmpty();
        MarketLotCard card = market.card(unchecked, "buyer", TODAY).orElseThrow();
        assertThat(card.originChecked()).isFalse();
        assertThat(card.puc()).isNull();
        assertThat(card.ownLotId()).isNull();
        MarketLotCard good = market.card(checked, "buyer", TODAY).orElseThrow();
        assertThat(good.originChecked()).isTrue();
        assertThat(good.puc()).isEqualTo("VN-DTOR-1");
        assertThat(good.minimumOrderQuantity()).isEqualByComparingTo(new BigDecimal(200));
    }

    @Test
    void theOwnerGetsTheIdOfTheLotAndTheFileLookupNeedsNoAccount() {
        String mine = lot("VERIFIED", false);

        assertThat(market.card(mine, "s1", TODAY).orElseThrow().ownLotId())
                .isEqualTo(UUID.fromString("00000000-0000-0000-0000-000000000001"));
        assertThat(market.card(mine, null, TODAY)).isPresent();
    }

    @Test
    void originAndTextFiltersCombine() {
        String checked = lot("VERIFIED", false);
        lot("PENDING_VERIFICATION", false);

        assertThat(market.search(filter(true, null), "buyer", TODAY).items()).extracting(MarketLotCard::lotCode)
                .containsExactly(checked);
        assertThat(market.search(filter(null, "xoai cat"), "buyer", TODAY).total()).isEqualTo(2);
        assertThat(market.search(filter(null, "thuận nam"), "buyer", TODAY).total()).isEqualTo(2);
        assertThat(market.search(filter(null, checked.toLowerCase()), "buyer", TODAY).total()).isEqualTo(1);
        assertThat(market.search(filter(null, "sầu riêng"), "buyer", TODAY).total()).isZero();
        assertThat(market.search(filter(null, "%"), "buyer", TODAY).total()).isZero();
    }

    @Test
    void theOpenAuctionOfALotIsTheOneEndingFirst() {
        String code = lot("VERIFIED", false);
        auction("AU-ENDED", "ENDED", "2027-01-02");
        auction("AU-DRAFT", "DRAFT", "2027-01-03");
        assertThat(market.openAuctionOf(code)).isEmpty();

        auction("AU-LATER", "SCHEDULED", "2027-01-09");
        auction("AU-NOW", "ACTIVE", "2027-01-05");

        assertThat(market.openAuctionOf(code)).contains("AU-NOW");
    }

    private void auction(String code, String status, String end) {
        sql("""
                INSERT INTO auction (id, code, supply_lot_id, supplier_id, name, starting_price, currency_unit_id, price_unit_id, quantity,
                    minimum_bid_quantity, start_at, end_at, delivery_location, status)
                VALUES (gen_random_uuid(), '%s', %s, 's1', 'Mango', 1, 1, 1, 10, 1, '2027-01-01', '%s', 'x', '%s')"""
                .formatted(code, id(1), end, status));
    }
}

package com.agrisupply.platform.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class TradeRepositoryTest extends RepositoryTestDatabase {

    private static final String LOT = "'00000000-0000-0000-0000-000000000001'";
    private static final String TRADE = "'00000000-0000-0000-0000-000000000002'";

    private TradeRepository trades;

    @BeforeEach
    void data() {
        trades = new TradeRepository(jdbc);
        sql("INSERT INTO product (id, name, name_vi, crop_category_id) VALUES (1, 'Mango', 'Xoài', 1)");
        sql("INSERT INTO variety (id, product_id, name) VALUES (1, 1, 'Cát Hòa Lộc')");
        sql("""
                INSERT INTO measurement_unit (id, code, name, symbol, category, conversion_factor)
                VALUES (1, 'KG', 'Kilogram', 'kg', 'QUANTITY_WEIGHT', 1)""");
        sql("INSERT INTO app_user (id, username, email, first_name) VALUES ('b1', 'an', 'an@example.test', 'An')");
        sql("INSERT INTO buyer (id, business_name, province, status, business_phone) VALUES ('b1', 'Nông sản Xanh', 'Hà Nội', 'VERIFIED', '0900000001')");
        sql("INSERT INTO supplier (id, legal_name, status, contact_phone) VALUES ('s1', 'HTX Thuận Nam', 'VERIFIED', '0900000002')");
        sql("""
                INSERT INTO production_area (id, code, supplier_id, name, province, status)
                VALUES (%s, 'VT-1', 's1', 'Vườn', 'Đồng Tháp', 'VERIFIED')""".formatted(LOT));
        sql("""
                INSERT INTO supply_lot (id, code, production_plan_id, supplier_id, production_area_id, product_id, variety_id,
                    total_quantity, available_quantity, reserved_quantity, in_transaction_quantity, quantity_unit_id,
                    minimum_order_quantity, available_from, available_to, status, published_at, current_version)
                VALUES (%1$s, 'LOT-1', %1$s, 's1', %1$s, 1, 1, 3000, 0, 0, 3000, 1, 200, '2027-01-10', '2027-01-25',
                    'PUBLISHED', now(), 1)""".formatted(LOT));
        sql("""
                INSERT INTO demand (id, code, buyer_id, delivery_from, delivery_to, delivery_location, status)
                VALUES (%s, 'DM-1', 'b1', '2027-01-18', '2027-01-20', 'Kho', 'AWARDED')""".formatted(LOT));
        sql("INSERT INTO award (id, demand_id) VALUES (%1$s, %1$s)".formatted(LOT));
        sql("INSERT INTO award_allocation (id, award_id, supplier_proposal_id) VALUES (%1$s, %1$s, %1$s)".formatted(LOT));
        sql("""
                INSERT INTO trade_transaction (id, code, source_mechanism, award_allocation_id, buyer_id, supplier_id,
                    supply_lot_id, quantity, quantity_unit_id, agreed_price, total_amount, delivery_terms, confirmed_at)
                VALUES (%s, 'TX-1', 'BUYER_LED_PROCUREMENT', %s, 'b1', 's1', %s, 3000, 1, 29000, 87000000, 'Giao TP.HCM',
                    '2027-01-10T03:00:00Z')""".formatted(TRADE, LOT, LOT));
    }

    @Test
    void aTradeCarriesItsSourceBothSidesAndTheOrigin() {
        assertThat(trades.tradesOf("b1")).hasSize(1);
        assertThat(trades.tradesOf("s1")).hasSize(1);
        assertThat(trades.tradesOf("someone")).isEmpty();

        var row = trades.trade("TX-1").orElseThrow();
        assertThat(row.sourceCode()).isEqualTo("DM-1");
        assertThat(row.buyerName()).isEqualTo("Nông sản Xanh");
        assertThat(row.supplierName()).isEqualTo("HTX Thuận Nam");
        assertThat(row.originProvince()).isEqualTo("Đồng Tháp");
        assertThat(row.originChecked()).isTrue();
        assertThat(row.productNameVi()).isEqualTo("Xoài");
        assertThat(row.total()).isEqualByComparingTo(new BigDecimal("87000000"));
        assertThat(row.termSheetStatus()).isNull();
        assertThat(row.contractStatus()).isNull();
        assertThat(row.contractCreatedAt()).isNull();
    }

    @Test
    void theContractAndItsConfirmationsComeWithTheTradeAndItsJournal() {
        sql("""
                INSERT INTO term_sheet (id, code, trade_transaction_id, current_version, status, submitted_at)
                VALUES (%s, 'TS-1', %s, 2, 'CONFIRMED', '2027-01-11T03:00:00Z')""".formatted(LOT, TRADE));
        sql("""
                INSERT INTO term_sheet_version (id, term_sheet_id, version_no, change_reason, created_at)
                VALUES (%s, %s, 1, 'Bản đầu', '2027-01-11T03:00:00Z')""".formatted(LOT, LOT));
        sql("""
                INSERT INTO term_sheet_review (id, term_sheet_version_id, term_sheet_id, result, reviewed_at)
                VALUES (gen_random_uuid(), %s, %s, 'CONFIRMED', '2027-01-12T03:00:00Z')""".formatted(LOT, LOT));
        sql("""
                INSERT INTO contract (id, code, term_sheet_version_id, term_sheet_id, trade_transaction_id, file_url,
                    effective_date, expiry_date, status, created_at)
                VALUES (%s, 'CT-1', %s, %s, %s, 'x', '2027-01-12', '2027-02-12', 'PARTIALLY_SIGNED', '2027-01-12T04:00:00Z')"""
                .formatted(LOT, LOT, LOT, TRADE));
        sql("""
                INSERT INTO contract_signing (id, contract_id, party_role, status, signed_at)
                VALUES (gen_random_uuid(), %s, 'SUPPLIER', 'SIGNED', '2027-01-13T03:00:00Z'),
                    (gen_random_uuid(), %s, 'BUYER', 'PENDING', NULL)""".formatted(LOT, LOT));

        var row = trades.trade("TX-1").orElseThrow();
        assertThat(row.termSheetVersion()).isEqualTo(2);
        assertThat(row.contractCode()).isEqualTo("CT-1");
        assertThat(row.contractCreatedAt()).hasToString("2027-01-12T04:00:00Z");
        assertThat(row.supplierSigning()).isEqualTo("SIGNED");
        assertThat(row.buyerSigning()).isEqualTo("PENDING");
        assertThat(trades.tradesOf("b1")).hasSize(1);
        assertThat(trades.events(row.id())).extracting(TradeRepository.EventRow::type)
                .containsExactly("ORDER_CREATED", "TERM_SHEET_SUBMITTED", "TERM_SHEET_CONFIRMED", "CONTRACT_SIGNED");
    }
}

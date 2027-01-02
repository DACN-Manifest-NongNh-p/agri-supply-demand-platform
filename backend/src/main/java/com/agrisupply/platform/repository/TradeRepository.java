package com.agrisupply.platform.repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** Reads trade_transaction with its source, term sheet and contract. Trades are written by the procurement and auction flows. */
@Repository
public class TradeRepository {

    public record TradeRow(UUID id, String code, String sourceMechanism, String sourceCode, String buyerId, String supplierId,
                           String buyerName, String supplierName, String buyerProvince, String originProvince,
                           boolean originChecked, boolean buyerVerified, boolean supplierVerified, String buyerPhone,
                           String buyerEmail, String supplierPhone, String supplierEmail, String lotCode, String productName,
                           String productNameVi, String varietyName, BigDecimal quantity, String quantityUnit,
                           BigDecimal price, String priceUnit, BigDecimal total, String qualityTerms, String deliveryTerms,
                           String additionalTerms, Instant confirmedAt, String termSheetStatus, int termSheetVersion,
                           Instant termSheetGeneratedAt, Instant termSheetSubmittedAt, Instant termSheetUpdatedAt,
                           String contractCode, String contractStatus, Instant contractCreatedAt, Instant activatedAt,
                           String buyerSigning, String supplierSigning) {
    }

    /** type names the milestone; party is BUYER, SUPPLIER or null for the platform. */
    public record EventRow(String type, String party, Instant at, String note) {
    }

    private static final String TRADE = """
            SELECT t.*, COALESCE(d.code, au.code) AS source_code, l.code AS lot_code, p.name AS product_name,
                   p.name_vi AS product_name_vi, v.name AS variety_name, qu.code AS quantity_unit_code,
                   pu.code AS price_unit_code, ar.province AS origin_province, ar.status = 'VERIFIED' AS origin_checked,
                   COALESCE(b.business_name, %s) AS buyer_name, b.province AS buyer_province,
                   b.status = 'VERIFIED' AS buyer_verified, b.business_phone, b.business_email,
                   s.legal_name, s.status = 'VERIFIED' AS supplier_verified, s.contact_phone, s.contact_email,
                   ts.status AS term_sheet_status, ts.current_version, ts.generated_at, ts.submitted_at,
                   ts.updated_at AS term_sheet_updated_at, c.code AS contract_code, c.status AS contract_status,
                   c.created_at AS contract_created_at, c.activated_at, sb.status AS buyer_signing,
                   ss.status AS supplier_signing
            FROM trade_transaction t
            JOIN supply_lot l ON l.id = t.supply_lot_id
            JOIN product p ON p.id = l.product_id
            JOIN variety v ON v.id = l.variety_id
            JOIN production_area ar ON ar.id = l.production_area_id
            JOIN buyer b ON b.id = t.buyer_id
            JOIN app_user bu ON bu.id = t.buyer_id
            JOIN supplier s ON s.id = t.supplier_id
            LEFT JOIN measurement_unit qu ON qu.id = t.quantity_unit_id
            LEFT JOIN measurement_unit pu ON pu.id = t.price_unit_id
            LEFT JOIN award_allocation aa ON aa.id = t.award_allocation_id
            LEFT JOIN award aw ON aw.id = aa.award_id
            LEFT JOIN demand d ON d.id = aw.demand_id
            LEFT JOIN auction_allocation xa ON xa.id = t.auction_allocation_id
            LEFT JOIN auction au ON au.id = xa.auction_id
            LEFT JOIN term_sheet ts ON ts.trade_transaction_id = t.id
            LEFT JOIN contract c ON c.trade_transaction_id = t.id
            LEFT JOIN contract_signing sb ON sb.contract_id = c.id AND sb.party_role = 'BUYER'
            LEFT JOIN contract_signing ss ON ss.contract_id = c.id AND ss.party_role = 'SUPPLIER'
            """.formatted(ReviewSql.name("bu"));

    private static final String EVENTS = """
            SELECT 'ORDER_CREATED' AS type, NULL AS party, t.confirmed_at AS at, NULL AS note
              FROM trade_transaction t WHERE t.id = :id
            UNION ALL
            SELECT 'TERM_SHEET_SUBMITTED', 'SUPPLIER', v.created_at, v.change_reason
              FROM term_sheet_version v JOIN term_sheet ts ON ts.id = v.term_sheet_id WHERE ts.trade_transaction_id = :id
            UNION ALL
            SELECT CASE r.result WHEN 'CONFIRMED' THEN 'TERM_SHEET_CONFIRMED' ELSE 'REVISION_REQUESTED' END, 'BUYER',
                   r.reviewed_at, r.comment
              FROM term_sheet_review r JOIN term_sheet ts ON ts.id = r.term_sheet_id WHERE ts.trade_transaction_id = :id
            UNION ALL
            SELECT 'CONTRACT_SIGNED', g.party_role, g.signed_at, NULL
              FROM contract_signing g JOIN contract c ON c.id = g.contract_id
             WHERE c.trade_transaction_id = :id AND g.status = 'SIGNED'
            UNION ALL
            SELECT 'CONTRACT_ACTIVATED', NULL, c.activated_at, NULL
              FROM contract c WHERE c.trade_transaction_id = :id AND c.activated_at IS NOT NULL
            ORDER BY at
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public TradeRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Every trade the user is a side of, newest first. */
    public List<TradeRow> tradesOf(String userId) {
        return jdbc.query(TRADE + "WHERE t.buyer_id = :me OR t.supplier_id = :me ORDER BY t.confirmed_at DESC NULLS LAST, t.code DESC",
                new MapSqlParameterSource("me", userId), TradeRepository::trade);
    }

    public Optional<TradeRow> trade(String code) {
        return jdbc.query(TRADE + "WHERE t.code = :code", new MapSqlParameterSource("code", code), TradeRepository::trade)
                .stream().findFirst();
    }

    public List<EventRow> events(UUID tradeId) {
        return jdbc.query(EVENTS, new MapSqlParameterSource("id", tradeId),
                (rs, i) -> new EventRow(rs.getString("type"), rs.getString("party"), ReviewSql.instant(rs, "at"), rs.getString("note")));
    }

    private static TradeRow trade(ResultSet rs, int i) throws SQLException {
        return new TradeRow(rs.getObject("id", UUID.class), rs.getString("code"), rs.getString("source_mechanism"),
                rs.getString("source_code"), rs.getString("buyer_id"), rs.getString("supplier_id"), rs.getString("buyer_name"),
                rs.getString("legal_name"), rs.getString("buyer_province"), rs.getString("origin_province"),
                rs.getBoolean("origin_checked"), rs.getBoolean("buyer_verified"), rs.getBoolean("supplier_verified"),
                rs.getString("business_phone"), rs.getString("business_email"), rs.getString("contact_phone"),
                rs.getString("contact_email"), rs.getString("lot_code"), rs.getString("product_name"),
                rs.getString("product_name_vi"), rs.getString("variety_name"), rs.getBigDecimal("quantity"),
                rs.getString("quantity_unit_code"), rs.getBigDecimal("agreed_price"), rs.getString("price_unit_code"),
                rs.getBigDecimal("total_amount"), rs.getString("quality_terms"), rs.getString("delivery_terms"),
                rs.getString("additional_terms"), ReviewSql.instant(rs, "confirmed_at"), rs.getString("term_sheet_status"),
                rs.getInt("current_version"), ReviewSql.instant(rs, "generated_at"), ReviewSql.instant(rs, "submitted_at"),
                ReviewSql.instant(rs, "term_sheet_updated_at"), rs.getString("contract_code"), rs.getString("contract_status"),
                ReviewSql.instant(rs, "contract_created_at"), ReviewSql.instant(rs, "activated_at"),
                rs.getString("buyer_signing"), rs.getString("supplier_signing"));
    }
}

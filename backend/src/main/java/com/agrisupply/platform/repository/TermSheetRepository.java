package com.agrisupply.platform.repository;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** term_sheet, its versions and the buyer's reviews. Versions and reviews are only ever added. */
@Repository
public class TermSheetRepository {

    public record SheetRow(UUID id, String code, int currentVersion, String status, String snapshot, String terms,
                           Instant submittedAt, Instant confirmedAt) {
    }

    public record VersionRow(UUID id, int versionNo, String snapshot, String terms, String changeReason, Instant createdAt,
                             String reviewResult, String reviewComment, Instant reviewedAt) {
    }

    /** What the order, its lot and the chosen proposal or auction say, to fill in a new term sheet. */
    public record Source(String transactionCode, String sourceMechanism, String sourceCode, Instant confirmedAt,
                         String buyerName, String supplierName, String lotCode, String crop, String variety,
                         BigDecimal quantity, String quantityUnit, BigDecimal price, String priceUnit, String currency,
                         BigDecimal total, String qualityTerms, String deliveryTerms, String packagingSpec,
                         String packagingType, String storageTemperature, String storageCondition, LocalDate deliveryDate,
                         String deliveryLocation, String deliveryMethod) {
    }

    private static final String SHEET = """
            SELECT id, code, current_version, status, transaction_snapshot, additional_terms, submitted_at, confirmed_at
            FROM term_sheet WHERE trade_transaction_id = :trade""";

    private final NamedParameterJdbcTemplate jdbc;

    public TermSheetRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<SheetRow> find(UUID tradeId) {
        return sheet(SHEET, tradeId);
    }

    /** The same row, held until the transaction ends. */
    public Optional<SheetRow> lock(UUID tradeId) {
        return sheet(SHEET + " FOR UPDATE", tradeId);
    }

    private Optional<SheetRow> sheet(String sql, UUID tradeId) {
        return jdbc.query(sql, new MapSqlParameterSource("trade", tradeId),
                (rs, i) -> new SheetRow(rs.getObject("id", UUID.class), rs.getString("code"), rs.getInt("current_version"),
                        rs.getString("status"), rs.getString("transaction_snapshot"), rs.getString("additional_terms"),
                        ReviewSql.instant(rs, "submitted_at"), ReviewSql.instant(rs, "confirmed_at"))).stream().findFirst();
    }

    public Optional<Source> source(UUID tradeId) {
        return jdbc.query("""
                SELECT t.code, t.source_mechanism, COALESCE(d.code, au.code) AS source_code, t.confirmed_at,
                       COALESCE(b.business_name, %s) AS buyer_name, s.legal_name, l.code AS lot_code,
                       COALESCE(p.name_vi, p.name) AS crop, v.name AS variety, t.quantity, qu.code AS quantity_unit,
                       t.agreed_price, pu.code AS price_unit, cu.code AS currency, t.total_amount, t.quality_terms,
                       t.delivery_terms, l.packaging_spec, l.packaging_type, l.storage_temperature, l.storage_condition,
                       sp.delivery_date, COALESCE(sp.delivery_location, au.delivery_location) AS delivery_location,
                       sp.delivery_method
                FROM trade_transaction t
                JOIN supply_lot l ON l.id = t.supply_lot_id
                JOIN product p ON p.id = l.product_id
                JOIN variety v ON v.id = l.variety_id
                JOIN buyer b ON b.id = t.buyer_id
                JOIN app_user bu ON bu.id = t.buyer_id
                JOIN supplier s ON s.id = t.supplier_id
                LEFT JOIN measurement_unit qu ON qu.id = t.quantity_unit_id
                LEFT JOIN measurement_unit pu ON pu.id = t.price_unit_id
                LEFT JOIN measurement_unit cu ON cu.id = t.currency_unit_id
                LEFT JOIN award_allocation aa ON aa.id = t.award_allocation_id
                LEFT JOIN award aw ON aw.id = aa.award_id
                LEFT JOIN demand d ON d.id = aw.demand_id
                LEFT JOIN supplier_proposal sp ON sp.id = aa.supplier_proposal_id
                LEFT JOIN auction_allocation xa ON xa.id = t.auction_allocation_id
                LEFT JOIN auction au ON au.id = xa.auction_id
                WHERE t.id = :trade
                """.formatted(ReviewSql.name("bu")), new MapSqlParameterSource("trade", tradeId),
                (rs, i) -> new Source(rs.getString("code"), rs.getString("source_mechanism"), rs.getString("source_code"),
                        ReviewSql.instant(rs, "confirmed_at"), rs.getString("buyer_name"), rs.getString("legal_name"),
                        rs.getString("lot_code"), rs.getString("crop"), rs.getString("variety"), rs.getBigDecimal("quantity"),
                        rs.getString("quantity_unit"), rs.getBigDecimal("agreed_price"), rs.getString("price_unit"),
                        rs.getString("currency"), rs.getBigDecimal("total_amount"), rs.getString("quality_terms"),
                        rs.getString("delivery_terms"), rs.getString("packaging_spec"), rs.getString("packaging_type"),
                        rs.getString("storage_temperature"), rs.getString("storage_condition"),
                        rs.getDate("delivery_date") == null ? null : rs.getDate("delivery_date").toLocalDate(),
                        rs.getString("delivery_location"), rs.getString("delivery_method"))).stream().findFirst();
    }

    /**
     * Starts the term sheet of a trade, unless it has one. generatedAt is when the order was confirmed, so a sheet created
     * late does not give the supplier a new deadline.
     */
    public void insert(UUID tradeId, String snapshot, String terms, Instant generatedAt, String by) {
        MapSqlParameterSource params = new MapSqlParameterSource("trade", tradeId).addValue("snapshot", snapshot)
                .addValue("terms", terms).addValue("by", by);
        ReviewSql.timestamp(params, "generatedAt", generatedAt);
        jdbc.update("""
                INSERT INTO term_sheet (code, trade_transaction_id, current_version, transaction_snapshot, additional_terms,
                                        status, generated_at, created_by, updated_by)
                VALUES (farmora_code('TS', 'term_sheet_code_seq'), :trade, 0, CAST(:snapshot AS jsonb), CAST(:terms AS jsonb),
                        'PENDING_SUPPLIER_INPUT', COALESCE(CAST(:generatedAt AS timestamptz), now()), :by, :by)
                ON CONFLICT (trade_transaction_id) DO NOTHING""", params);
    }

    /** Every version that was sent, oldest first, each with the answer it got. */
    public List<VersionRow> versions(UUID sheetId) {
        return jdbc.query("""
                SELECT v.id, v.version_no, v.transaction_snapshot, v.additional_terms, v.change_reason, v.created_at,
                       r.result, r.comment, r.reviewed_at
                FROM term_sheet_version v
                LEFT JOIN LATERAL (SELECT result, comment, reviewed_at FROM term_sheet_review
                                    WHERE term_sheet_version_id = v.id ORDER BY created_at DESC LIMIT 1) r ON TRUE
                WHERE v.term_sheet_id = :sheet ORDER BY v.version_no""", new MapSqlParameterSource("sheet", sheetId),
                (rs, i) -> new VersionRow(rs.getObject("id", UUID.class), rs.getInt("version_no"),
                        rs.getString("transaction_snapshot"), rs.getString("additional_terms"), rs.getString("change_reason"),
                        ReviewSql.instant(rs, "created_at"), rs.getString("result"), rs.getString("comment"),
                        ReviewSql.instant(rs, "reviewed_at")));
    }

    /** updated_at is left alone: the deadline of a revision runs from when the buyer asked for it. */
    public void saveDraft(UUID sheetId, String terms, String by) {
        jdbc.update("UPDATE term_sheet SET additional_terms = CAST(:terms AS jsonb), updated_by = :by WHERE id = :id",
                new MapSqlParameterSource("id", sheetId).addValue("terms", terms).addValue("by", by));
    }

    public void addVersion(UUID sheetId, int versionNo, String snapshot, String terms, String changeReason, String supplierId) {
        jdbc.update("""
                INSERT INTO term_sheet_version (term_sheet_id, version_no, transaction_snapshot, additional_terms,
                                                change_reason, submitted_by, created_by)
                VALUES (:sheet, :no, CAST(:snapshot AS jsonb), CAST(:terms AS jsonb), :reason, :by, :by)""",
                new MapSqlParameterSource("sheet", sheetId).addValue("no", versionNo).addValue("snapshot", snapshot)
                        .addValue("terms", terms).addValue("reason", changeReason).addValue("by", supplierId));
    }

    public void markSubmitted(UUID sheetId, int versionNo, String by) {
        jdbc.update("""
                UPDATE term_sheet SET status = 'PENDING_BUYER_REVIEW', current_version = :no, submitted_at = now(),
                       updated_at = now(), updated_by = :by WHERE id = :id""",
                new MapSqlParameterSource("id", sheetId).addValue("no", versionNo).addValue("by", by));
    }

    public void addReview(UUID versionId, UUID sheetId, String buyerId, String result, String comment) {
        jdbc.update("""
                INSERT INTO term_sheet_review (term_sheet_version_id, term_sheet_id, reviewed_by, result, comment, reviewed_at,
                                               created_by)
                VALUES (:version, :sheet, :by, :result, :comment, now(), :by)""",
                new MapSqlParameterSource("version", versionId).addValue("sheet", sheetId).addValue("by", buyerId)
                        .addValue("result", result).addValue("comment", comment));
    }

    public void setStatus(UUID sheetId, String status, String by) {
        jdbc.update("""
                UPDATE term_sheet SET status = :status, updated_at = now(), updated_by = :by,
                       confirmed_at = CASE WHEN :status = 'CONFIRMED' THEN now() ELSE confirmed_at END
                WHERE id = :id""", new MapSqlParameterSource("id", sheetId).addValue("status", status).addValue("by", by));
    }
}

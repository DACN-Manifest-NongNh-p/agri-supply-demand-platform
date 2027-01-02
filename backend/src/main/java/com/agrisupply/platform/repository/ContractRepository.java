package com.agrisupply.platform.repository;

import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** contract, its two confirmations and its amendments. */
@Repository
public class ContractRepository {

    public record ContractRow(UUID id, String code, String status, LocalDate effectiveDate, LocalDate expiryDate,
                              Instant createdAt, Instant activatedAt, int termSheetVersion, String snapshot, String terms) {
    }

    /** One side as it is named in a contract. */
    public record PartyRow(String role, String name, String representative, String position, String taxCode, String address,
                           String phone, String email) {
    }

    public record SigningRow(String role, String status, Instant signedAt) {
    }

    public record AmendmentRow(UUID id, String code, String description, String status, String createdBy, Instant createdAt,
                               Instant approvedAt) {
    }

    /** The trade and contract an amendment belongs to. */
    public record AmendmentOwner(String tradeCode, UUID contractId) {
    }

    private static final String CONTRACT = """
            SELECT c.id, c.code, c.status, c.effective_date, c.expiry_date, c.created_at, c.activated_at, v.version_no,
                   v.transaction_snapshot, v.additional_terms
            FROM contract c JOIN term_sheet_version v ON v.id = c.term_sheet_version_id
            WHERE c.trade_transaction_id = :trade""";

    private static final String AMENDMENT = """
            SELECT id, code, description, status, created_by, created_at, approved_at FROM contract_amendment""";

    private final NamedParameterJdbcTemplate jdbc;

    public ContractRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<ContractRow> find(UUID tradeId) {
        return contract(CONTRACT, tradeId);
    }

    /** The same row, held until the transaction ends, so the two sides are handled one after the other. */
    public Optional<ContractRow> lock(UUID tradeId) {
        return contract(CONTRACT + " FOR UPDATE OF c", tradeId);
    }

    private Optional<ContractRow> contract(String sql, UUID tradeId) {
        return jdbc.query(sql, new MapSqlParameterSource("trade", tradeId),
                (rs, i) -> new ContractRow(rs.getObject("id", UUID.class), rs.getString("code"), rs.getString("status"),
                        rs.getDate("effective_date").toLocalDate(), rs.getDate("expiry_date").toLocalDate(),
                        ReviewSql.instant(rs, "created_at"), ReviewSql.instant(rs, "activated_at"), rs.getInt("version_no"),
                        rs.getString("transaction_snapshot"), rs.getString("additional_terms"))).stream().findFirst();
    }

    public void insert(UUID tradeId, UUID sheetId, UUID versionId, String fileUrl, LocalDate effective, LocalDate expiry,
                       String by) {
        jdbc.update("""
                INSERT INTO contract (code, term_sheet_version_id, term_sheet_id, trade_transaction_id, file_url,
                                      effective_date, expiry_date, status, created_by, updated_by)
                VALUES (farmora_code('CT', 'contract_code_seq'), :version, :sheet, :trade, :url, :effective, :expiry,
                        'PENDING_REVIEW', :by, :by)""",
                new MapSqlParameterSource("trade", tradeId).addValue("sheet", sheetId).addValue("version", versionId)
                        .addValue("url", fileUrl).addValue("effective", Date.valueOf(effective))
                        .addValue("expiry", Date.valueOf(expiry)).addValue("by", by));
        jdbc.update("""
                INSERT INTO contract_signing (contract_id, party_role, status, created_by, updated_by)
                SELECT c.id, side.role, 'PENDING', :by, :by
                FROM contract c CROSS JOIN (VALUES ('BUYER'), ('SUPPLIER')) AS side (role)
                WHERE c.trade_transaction_id = :trade""", new MapSqlParameterSource("trade", tradeId).addValue("by", by));
    }

    /** The buyer, then the supplier, of a trade. */
    public List<PartyRow> parties(UUID tradeId) {
        return jdbc.query("""
                SELECT 'BUYER' AS role, COALESCE(b.business_name, %s) AS name, b.rep_name AS representative,
                       b.rep_position AS position, b.tax_code,
                       NULLIF(CONCAT_WS(', ', b.street_address, b.ward, b.province), '') AS address,
                       b.business_phone AS phone, b.business_email AS email
                FROM trade_transaction t JOIN buyer b ON b.id = t.buyer_id JOIN app_user bu ON bu.id = t.buyer_id
                WHERE t.id = :trade
                UNION ALL
                SELECT 'SUPPLIER', s.legal_name, COALESCE(s.representative, s.contact_name), NULL, s.tax_code, s.address,
                       s.contact_phone, s.contact_email
                FROM trade_transaction t JOIN supplier s ON s.id = t.supplier_id
                WHERE t.id = :trade""".formatted(ReviewSql.name("bu")), new MapSqlParameterSource("trade", tradeId),
                (rs, i) -> new PartyRow(rs.getString("role"), rs.getString("name"), rs.getString("representative"),
                        rs.getString("position"), rs.getString("tax_code"), rs.getString("address"), rs.getString("phone"),
                        rs.getString("email")));
    }

    public List<SigningRow> signings(UUID contractId) {
        return jdbc.query("SELECT party_role, status, signed_at FROM contract_signing WHERE contract_id = :id",
                new MapSqlParameterSource("id", contractId),
                (rs, i) -> new SigningRow(rs.getString("party_role"), rs.getString("status"), ReviewSql.instant(rs, "signed_at")));
    }

    /** Records one side's answer: SIGNED, or REJECTED which takes back an earlier confirmation. */
    public void answer(UUID contractId, String role, String status, String by) {
        jdbc.update("""
                INSERT INTO contract_signing (contract_id, party_role, status, signed_by, signed_at, confirmed_at, created_by,
                                              updated_by)
                VALUES (:id, :role, :status, :by, CASE WHEN :status = 'SIGNED' THEN now() END,
                        CASE WHEN :status = 'SIGNED' THEN now() END, :by, :by)
                ON CONFLICT (contract_id, party_role) DO UPDATE SET status = excluded.status, signed_by = excluded.signed_by,
                    signed_at = excluded.signed_at, confirmed_at = excluded.confirmed_at, updated_at = now(),
                    updated_by = excluded.updated_by""",
                new MapSqlParameterSource("id", contractId).addValue("role", role).addValue("status", status).addValue("by", by));
    }

    /** An active contract takes effect on the day both sides have confirmed it. */
    public void setStatus(UUID contractId, String status, LocalDate today, String by) {
        jdbc.update("""
                UPDATE contract SET status = :status, updated_at = now(), updated_by = :by,
                       activated_at = CASE WHEN :status = 'ACTIVE' THEN now() ELSE activated_at END,
                       effective_date = CASE WHEN :status = 'ACTIVE' THEN :today ELSE effective_date END,
                       expiry_date = CASE WHEN :status = 'ACTIVE' AND expiry_date < :today THEN :today ELSE expiry_date END
                WHERE id = :id""",
                new MapSqlParameterSource("id", contractId).addValue("status", status).addValue("today", Date.valueOf(today))
                        .addValue("by", by));
    }

    public List<String> coordinators() {
        return jdbc.queryForList("SELECT id FROM coordinator", new MapSqlParameterSource(), String.class);
    }

    public List<AmendmentRow> amendments(UUID contractId) {
        return jdbc.query(AMENDMENT + " WHERE contract_id = :contract ORDER BY created_at DESC, code DESC",
                new MapSqlParameterSource("contract", contractId), (rs, i) -> new AmendmentRow(rs.getObject("id", UUID.class),
                        rs.getString("code"), rs.getString("description"), rs.getString("status"), rs.getString("created_by"),
                        ReviewSql.instant(rs, "created_at"), ReviewSql.instant(rs, "approved_at")));
    }

    public Optional<AmendmentOwner> owner(UUID amendmentId) {
        return jdbc.query("""
                SELECT t.code, a.contract_id FROM contract_amendment a
                JOIN contract c ON c.id = a.contract_id
                JOIN trade_transaction t ON t.id = c.trade_transaction_id
                WHERE a.id = :id""", new MapSqlParameterSource("id", amendmentId),
                (rs, i) -> new AmendmentOwner(rs.getString("code"), rs.getObject("contract_id", UUID.class))).stream().findFirst();
    }

    public void addAmendment(UUID contractId, String description, String by) {
        jdbc.update("""
                INSERT INTO contract_amendment (code, contract_id, description, status, created_by, updated_by)
                VALUES (farmora_code('CA', 'contract_amendment_code_seq'), :contract, :description, 'PENDING_APPROVAL', :by, :by)""",
                new MapSqlParameterSource("contract", contractId).addValue("description", description).addValue("by", by));
    }

    public void decideAmendment(UUID amendmentId, String status, String by) {
        jdbc.update("""
                UPDATE contract_amendment SET status = :status, updated_at = now(), updated_by = :by,
                       approved_at = CASE WHEN :status = 'APPROVED' THEN now() END
                WHERE id = :id""", new MapSqlParameterSource("id", amendmentId).addValue("status", status).addValue("by", by));
    }
}

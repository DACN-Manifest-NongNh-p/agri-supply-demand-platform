package com.agrisupply.platform.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import com.agrisupply.platform.dto.ProfileDtos.PublicAreaItemView;
import com.agrisupply.platform.dto.ProfileDtos.PublicDemandItemView;
import com.agrisupply.platform.dto.ProfileDtos.PublicLotItemView;
import com.agrisupply.platform.dto.ProfileDtos.SharedTradeItemView;

/** Reads for the personal profile (USR-01) and the public profile of a supplier or buyer (USR-02). */
@Repository
public class UserPublicProfileRepository {

    /** An app_user row, read past the JPA cache so that a change made in the same transaction shows. */
    public record AccountRow(String id, String username, String email, String phone, String firstName, String lastName,
                             boolean emailVerified, boolean enabled, List<String> roles, String accountType,
                             Instant memberSince) {
    }

    private static final int LIST_LIMIT = 20;

    private static final String LOT_FROM = """
            FROM supply_lot l
            JOIN measurement_unit u ON u.id = l.quantity_unit_id
            LEFT JOIN quality_grade g ON g.id = l.quality_grade_id
            JOIN product p ON p.id = l.product_id
            JOIN variety v ON v.id = l.variety_id
            JOIN production_area a ON a.id = l.production_area_id
            JOIN supplier s ON s.id = l.supplier_id
            WHERE l.supplier_id = :id AND
            """ + " " + MarketRepository.ON_OFFER;

    private static final String OPEN_DEMAND =
            "d.buyer_id = :id AND d.status = 'PUBLISHED' AND (d.submission_due_at IS NULL OR d.submission_due_at > now())";

    private static final String BETWEEN =
            "((t.buyer_id = :viewer AND t.supplier_id = :target) OR (t.buyer_id = :target AND t.supplier_id = :viewer))";

    private final NamedParameterJdbcTemplate jdbc;

    public UserPublicProfileRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<AccountRow> account(String userId) {
        return jdbc.query("SELECT * FROM app_user WHERE id = :id", new MapSqlParameterSource("id", userId),
                UserPublicProfileRepository::account).stream().findFirst();
    }

    /** True when the two have a contract in effect: this alone opens contact details between two traders. */
    public boolean hasActiveContractBetween(String viewerId, String targetId) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM trade_transaction t JOIN contract c ON c.trade_transaction_id = t.id "
                        + "WHERE c.status = 'ACTIVE' AND " + BETWEEN + ")",
                new MapSqlParameterSource("viewer", viewerId).addValue("target", targetId), Boolean.class));
    }

    public int confirmedTrades(String userId) {
        return count("SELECT count(*) FROM trade_transaction WHERE buyer_id = :id OR supplier_id = :id",
                new MapSqlParameterSource("id", userId));
    }

    public List<PublicAreaItemView> publicAreas(String supplierId) {
        return jdbc.query("""
                SELECT code, name, ward, province, total_area_ha, status = 'VERIFIED' AS origin_checked,
                       CASE WHEN is_puc_verified THEN puc END AS verified_puc
                FROM production_area WHERE supplier_id = :id AND status <> 'REJECTED'
                ORDER BY created_at, code
                """, new MapSqlParameterSource("id", supplierId), (rs, i) -> new PublicAreaItemView(rs.getString("code"),
                rs.getString("name"), rs.getString("ward"), rs.getString("province"), rs.getBigDecimal("total_area_ha"),
                rs.getBoolean("origin_checked"), rs.getString("verified_puc")));
    }

    public int openLotCount(String supplierId, LocalDate today) {
        return count("SELECT count(*) " + LOT_FROM, new MapSqlParameterSource("id", supplierId).addValue("today", today));
    }

    /** The same lots the market shows, so every link opens. */
    public List<PublicLotItemView> openLots(String supplierId, LocalDate today) {
        return jdbc.query("""
                SELECT l.code, p.name AS product_name, p.name_vi, v.name AS variety_name, g.name AS grade_name,
                       l.available_quantity, u.code AS unit_code, l.available_from, l.available_to,
                       a.status = 'VERIFIED' AS origin_checked
                """ + LOT_FROM + " ORDER BY l.published_at DESC LIMIT " + LIST_LIMIT,
                new MapSqlParameterSource("id", supplierId).addValue("today", today),
                (rs, i) -> new PublicLotItemView(rs.getString("code"), rs.getString("product_name"), rs.getString("name_vi"),
                        rs.getString("variety_name"), rs.getString("grade_name"), rs.getBigDecimal("available_quantity"),
                        rs.getString("unit_code"), ProductionPlanRepository.date(rs, "available_from"),
                        ProductionPlanRepository.date(rs, "available_to"), rs.getBoolean("origin_checked")));
    }

    public int openDemandCount(String buyerId) {
        return count("SELECT count(*) FROM demand d WHERE " + OPEN_DEMAND, new MapSqlParameterSource("id", buyerId));
    }

    public List<PublicDemandItemView> openDemands(String buyerId) {
        return jdbc.query("""
                SELECT d.code, d.title, p.name AS product_name, p.name_vi, v.name AS variety_name, i.required_quantity,
                       u.code AS unit_code, d.submission_due_at,
                       (SELECT count(*) FROM demand_item x WHERE x.demand_id = d.id) AS item_count
                FROM demand d
                JOIN demand_item i ON i.demand_id = d.id
                     AND i.no = (SELECT min(x.no) FROM demand_item x WHERE x.demand_id = d.id)
                JOIN product p ON p.id = i.product_id
                LEFT JOIN variety v ON v.id = i.variety_id
                JOIN measurement_unit u ON u.id = i.quantity_unit_id
                WHERE """ + " " + OPEN_DEMAND + " ORDER BY d.published_at DESC LIMIT " + LIST_LIMIT,
                new MapSqlParameterSource("id", buyerId),
                (rs, i) -> new PublicDemandItemView(rs.getString("code"), rs.getString("title"), rs.getString("product_name"),
                        rs.getString("name_vi"), rs.getString("variety_name"), rs.getBigDecimal("required_quantity"),
                        rs.getString("unit_code"), rs.getInt("item_count"), ReviewSql.instant(rs, "submission_due_at")));
    }

    public List<SharedTradeItemView> sharedTrades(String viewerId, String targetId) {
        return jdbc.query("""
                SELECT t.code, p.name AS product_name, p.name_vi, t.quantity, u.code AS unit_code, t.agreed_price,
                       c.status AS contract_status, t.confirmed_at
                FROM trade_transaction t
                JOIN supply_lot l ON l.id = t.supply_lot_id
                JOIN product p ON p.id = l.product_id
                LEFT JOIN measurement_unit u ON u.id = t.quantity_unit_id
                LEFT JOIN contract c ON c.trade_transaction_id = t.id
                WHERE """ + " " + BETWEEN + " ORDER BY t.confirmed_at DESC NULLS LAST LIMIT " + LIST_LIMIT,
                new MapSqlParameterSource("viewer", viewerId).addValue("target", targetId),
                (rs, i) -> new SharedTradeItemView(rs.getString("code"), rs.getString("product_name"), rs.getString("name_vi"),
                        rs.getBigDecimal("quantity"), rs.getString("unit_code"), rs.getBigDecimal("agreed_price"),
                        rs.getString("contract_status"), ReviewSql.instant(rs, "confirmed_at")));
    }

    private int count(String sql, MapSqlParameterSource params) {
        Integer n = jdbc.queryForObject(sql, params, Integer.class);
        return n == null ? 0 : n;
    }

    private static AccountRow account(ResultSet rs, int i) throws SQLException {
        String roles = rs.getString("roles");
        Instant registered = ReviewSql.instant(rs, "registered_at");
        return new AccountRow(rs.getString("id"), rs.getString("username"), rs.getString("email"), rs.getString("phone"),
                rs.getString("first_name"), rs.getString("last_name"), rs.getBoolean("is_email_verified"),
                rs.getBoolean("is_enabled"), roles == null || roles.isEmpty() ? List.of() : Arrays.asList(roles.split(",")),
                rs.getString("account_type"), registered != null ? registered : ReviewSql.instant(rs, "first_seen_at"));
    }
}

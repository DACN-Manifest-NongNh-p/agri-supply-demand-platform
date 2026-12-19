package com.agrisupply.platform.repository;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** Catalog lookups of supply management (M02): units, varieties, grades, quality attributes, standards, zones. */
@Repository
public class SupplyCatalogRepository {

    public record UnitRow(long id, String code, String symbol, String category, BigDecimal factor) {
    }

    public record VarietyRow(long id, long productId, String varietyName, String productName, String productNameVi) {
    }

    public record GradeRow(long id, String code, String name, int rank) {
    }

    public record AttributeRow(long id, String name, String valueType, String unit, BigDecimal min, BigDecimal max,
                               boolean required) {
    }

    public record ZoneRow(long id, String code, String name, String provinces) {
    }

    private final NamedParameterJdbcTemplate jdbc;

    public SupplyCatalogRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<UnitRow> unit(String code) {
        if (code == null) {
            return Optional.empty();
        }
        return jdbc.query("SELECT id, unit_code, symbol, unit_category, conversion_factor FROM measurement_unit "
                        + "WHERE unit_code = :code AND is_active", new MapSqlParameterSource("code", code), SupplyCatalogRepository::unit)
                .stream().findFirst();
    }

    /** Active unit codes of one group: QUANTITY_WEIGHT, PRICE_UNIT, CURRENCY. */
    public Set<String> unitCodes(String category) {
        return new HashSet<>(jdbc.queryForList("SELECT unit_code FROM measurement_unit WHERE unit_category = :category AND is_active",
                new MapSqlParameterSource("category", category), String.class));
    }

    /** An active variety of an active crop type. */
    public Optional<VarietyRow> variety(Long id) {
        if (id == null) {
            return Optional.empty();
        }
        return jdbc.query("""
                SELECT v.id, v.product_id, v.variety_name, p.name, p.name_vi FROM variety v JOIN product p ON p.id = v.product_id
                WHERE v.id = :id AND v.is_active AND p.active
                """, new MapSqlParameterSource("id", id),
                (rs, i) -> new VarietyRow(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4), rs.getString(5)))
                .stream().findFirst();
    }

    /** Crop types an area declares now (SRD02-D04). */
    public Set<Long> areaProductIds(UUID areaId) {
        return new HashSet<>(jdbc.queryForList("""
                SELECT DISTINCT v.product_id FROM production_area_crop c JOIN variety v ON v.id = c.variety_id
                WHERE c.production_area_id = :area
                """, new MapSqlParameterSource("area", areaId), Long.class));
    }

    public List<GradeRow> grades(long productId) {
        return jdbc.query("SELECT id, grade_code, grade_name, grade_rank FROM quality_grade WHERE product_id = :product AND is_active "
                        + "ORDER BY grade_rank", new MapSqlParameterSource("product", productId),
                (rs, i) -> new GradeRow(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getInt(4)));
    }

    public List<AttributeRow> attributes(long productId) {
        return jdbc.query("""
                SELECT a.id, a.attribute_name, a.value_type, u.symbol, a.min_allowed_value, a.max_allowed_value, a.is_required
                FROM quality_attribute a LEFT JOIN measurement_unit u ON u.id = a.unit_id
                WHERE a.product_id = :product ORDER BY a.id
                """, new MapSqlParameterSource("product", productId),
                (rs, i) -> new AttributeRow(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4),
                        rs.getBigDecimal(5), rs.getBigDecimal(6), rs.getBoolean(7)));
    }

    public Set<String> standardCodes() {
        return new HashSet<>(jdbc.getJdbcTemplate().queryForList("SELECT standard_code FROM quality_standard WHERE is_active", String.class));
    }

    public Optional<Long> standardId(String code) {
        return jdbc.queryForList("SELECT id FROM quality_standard WHERE standard_code = :code AND is_active",
                new MapSqlParameterSource("code", code), Long.class).stream().findFirst();
    }

    /**
     * The delivery zone a province belongs to (SRD02-D15), matched without accents and case, since areas keep
     * provinces as typed or as the map provider spells them. Null when none matches.
     */
    public ZoneRow zoneForProvince(String province) {
        if (province == null || province.isBlank()) {
            return null;
        }
        String wanted = fold(province);
        List<ZoneRow> zones = jdbc.getJdbcTemplate().query(
                "SELECT id, zone_code, zone_name, provinces FROM delivery_zone WHERE is_active ORDER BY id",
                (rs, i) -> new ZoneRow(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4)));
        for (ZoneRow zone : zones) {
            for (String name : zone.provinces().split(",")) {
                if (fold(name).equals(wanted)) {
                    return zone;
                }
            }
        }
        return null;
    }

    /** "Tỉnh Đồng Tháp", "Dong Thap" and "đồng tháp" all become "dong thap". */
    public static String fold(String text) {
        String plain = Normalizer.normalize(text.replace('đ', 'd').replace('Đ', 'D'), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT).strip();
        for (String prefix : List.of("tinh ", "thanh pho ", "tp. ", "tp ")) {
            if (plain.startsWith(prefix)) {
                plain = plain.substring(prefix.length()).strip();
            }
        }
        return plain.replaceAll("\\s+", " ");
    }

    private static UnitRow unit(java.sql.ResultSet rs, int i) throws java.sql.SQLException {
        return new UnitRow(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getBigDecimal(5));
    }
}

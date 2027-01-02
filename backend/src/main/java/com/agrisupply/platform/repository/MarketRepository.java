package com.agrisupply.platform.repository;

import java.math.BigDecimal;
import java.sql.Array;
import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import com.agrisupply.platform.dto.SupplyDtos.MarketFilter;
import com.agrisupply.platform.dto.SupplyDtos.MarketLotCard;

/** Search over the lots on offer (SRD02-F09). */
@Repository
public class MarketRepository {

    /**
     * A lot is on offer when it is published or partly reserved, before its deadline, with something available,
     * its supplier is verified and its production area is not rejected (BUY04-D02, SUP06-D03); an area that is not
     * verified yet shows as self-declared. Changing a verification status hides or shows the lot at once (SRD02-D08).
     */
    static final String ON_OFFER = """
            l.status IN ('PUBLISHED', 'PARTIALLY_RESERVED') AND l.available_to >= :today
              AND l.available_quantity > 0 AND a.status <> 'REJECTED' AND s.status = 'VERIFIED'
            """;

    private static final String FROM = """
            FROM supply_lot l
            JOIN measurement_unit u ON u.id = l.quantity_unit_id
            LEFT JOIN quality_grade g ON g.id = l.quality_grade_id
            JOIN product p ON p.id = l.product_id
            JOIN variety v ON v.id = l.variety_id
            JOIN production_area a ON a.id = l.production_area_id
            JOIN supplier s ON s.id = l.supplier_id
            LEFT JOIN supply_lot_terms t ON t.supply_lot_id = l.id
            LEFT JOIN measurement_unit cu ON cu.id = t.currency_unit_id
            LEFT JOIN measurement_unit pu ON pu.id = t.price_unit_id
            LEFT JOIN delivery_zone z ON z.id = t.delivery_zone_id
            """;

    private static final String CARD = """
            SELECT l.code AS lot_code, l.product_id, p.name AS product_name, p.name_vi AS product_name_vi,
                   v.name AS variety_name, g.code AS grade_code, g.name AS grade_name, g.rank AS grade_rank, a.province,
                   z.code AS zone_code, z.name AS zone_name, l.available_quantity,
                   u.code AS unit_code, l.available_from, l.available_to, t.asking_price, cu.code AS currency_code,
                   pu.code AS price_unit_code, t.delivery_method, a.is_puc_verified, s.legal_name, l.supplier_id, l.published_at,
                   ARRAY(SELECT COALESCE(qs.name, ls.other_name) FROM supply_lot_standard ls
                         LEFT JOIN quality_standard qs ON qs.id = ls.quality_standard_id WHERE ls.supply_lot_id = l.id
                         ORDER BY qs.id NULLS LAST, ls.other_name) AS standards,
                   (SELECT e.id FROM supply_lot_evidence e WHERE e.supply_lot_id = l.id AND e.type = 'PRODUCT_IMAGE'
                      AND e.first_version IS NOT NULL ORDER BY e.uploaded_at, e.id LIMIT 1) AS image_id,
                   a.status = 'VERIFIED' AS origin_checked,
                   CASE WHEN l.supplier_id = :me THEN l.id END AS own_lot_id,
                   l.minimum_order_quantity, CASE WHEN a.is_puc_verified THEN a.puc END AS puc
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public MarketRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record Page(List<MarketLotCard> items, long total) {
    }

    /** me: the signed-in account, to mark its own lots. */
    public Page search(MarketFilter filter, String me, LocalDate today) {
        MapSqlParameterSource params = new MapSqlParameterSource("today", Date.valueOf(today))
                .addValue("me", me, Types.VARCHAR);
        StringBuilder where = new StringBuilder("WHERE ").append(ON_OFFER);
        if (filter.productId() != null) {
            where.append("AND l.product_id = :product ");
            params.addValue("product", filter.productId());
        }
        if (filter.varietyId() != null) {
            where.append("AND l.variety_id = :variety ");
            params.addValue("variety", filter.varietyId());
        }
        if (filter.province() != null) {
            // Areas keep provinces as typed or as the map provider spells them; compare without accents or case.
            where.append("AND fold_vi(a.province) = fold_vi(:province) ");
            params.addValue("province", filter.province());
        }
        if (filter.zone() != null) {
            where.append("AND z.code = :zone ");
            params.addValue("zone", filter.zone());
        }
        if (filter.minQuantityKg() != null) {
            where.append("AND l.available_quantity * u.conversion_factor >= :minKg ");
            params.addValue("minKg", filter.minQuantityKg());
        }
        if (filter.maxGradeRank() != null) {
            where.append("AND g.rank <= :rank ");
            params.addValue("rank", filter.maxGradeRank());
        }
        if (filter.standard() != null) {
            where.append("AND EXISTS (SELECT 1 FROM supply_lot_standard ls JOIN quality_standard qs ON qs.id = ls.quality_standard_id "
                    + "WHERE ls.supply_lot_id = l.id AND qs.code = :standard) ");
            params.addValue("standard", filter.standard());
        }
        if (Boolean.TRUE.equals(filter.pucVerified())) {
            where.append("AND a.is_puc_verified ");
        }
        if (Boolean.TRUE.equals(filter.originChecked())) {
            where.append("AND a.status = 'VERIFIED' ");
        }
        if (filter.search() != null) {
            // Produce, variety, seller or lot code, typed with or without accents; position() keeps % and _ literal.
            where.append("AND position(fold_vi(:search) IN fold_vi(concat_ws(' ', p.name_vi, v.name, p.name, s.legal_name, l.code))) > 0 ");
            params.addValue("search", filter.search());
        }
        // The lot's window [available_from, available_to] overlaps the asked window.
        if (filter.availableTo() != null) {
            where.append("AND l.available_from <= :to ");
            params.addValue("to", Date.valueOf(filter.availableTo()));
        }
        if (filter.availableFrom() != null) {
            where.append("AND l.available_to >= :from ");
            params.addValue("from", Date.valueOf(filter.availableFrom()));
        }
        if (filter.priceMin() != null) {
            where.append("AND t.asking_price >= :priceMin ");
            params.addValue("priceMin", filter.priceMin());
        }
        if (filter.priceMax() != null) {
            where.append("AND t.asking_price <= :priceMax ");
            params.addValue("priceMax", filter.priceMax());
        }
        if (filter.deliveryMethod() != null) {
            where.append("AND t.delivery_method = :method ");
            params.addValue("method", filter.deliveryMethod());
        }

        Long total = jdbc.queryForObject("SELECT COUNT(*) " + FROM + where, params, Long.class);
        String order = switch (filter.sort() == null ? "newest" : filter.sort()) {
            case "price" -> "t.asking_price ASC NULLS LAST, l.published_at DESC";
            case "ready" -> "l.available_from ASC, l.published_at DESC";
            case "quantity" -> "l.available_quantity * u.conversion_factor DESC, l.published_at DESC";
            default -> "l.published_at DESC";
        };
        params.addValue("limit", filter.size()).addValue("offset", (long) filter.page() * filter.size());
        List<MarketLotCard> items = jdbc.query(CARD + FROM + where + "ORDER BY " + order + ", l.id LIMIT :limit OFFSET :offset",
                params, MarketRepository::card);
        return new Page(items, total == null ? 0 : total);
    }

    /** One lot on offer, by code; empty when the lot is not on offer. */
    public Optional<MarketLotCard> card(String lotCode, String me, LocalDate today) {
        return jdbc.query(CARD + FROM + "WHERE l.code = :code AND " + ON_OFFER,
                new MapSqlParameterSource("code", lotCode).addValue("today", Date.valueOf(today))
                        .addValue("me", me, Types.VARCHAR), MarketRepository::card)
                .stream().findFirst();
    }

    /** The scheduled or running auction of a lot, the one ending first. */
    public Optional<String> openAuctionOf(String lotCode) {
        return jdbc.queryForList("""
                SELECT a.code
                FROM auction a JOIN supply_lot l ON l.id = a.supply_lot_id
                WHERE l.code = :code AND a.status IN ('SCHEDULED', 'ACTIVE')
                ORDER BY a.end_at
                LIMIT 1
                """, new MapSqlParameterSource("code", lotCode), String.class).stream().findFirst();
    }

    private static MarketLotCard card(ResultSet rs, int i) throws SQLException {
        Array standards = rs.getArray("standards");
        List<String> names = standards == null ? List.of()
                : Arrays.stream((Object[]) standards.getArray()).map(String::valueOf).toList();
        BigDecimal price = rs.getBigDecimal("asking_price");
        return new MarketLotCard(rs.getString("lot_code"), rs.getLong("product_id"), rs.getString("product_name"),
                rs.getString("product_name_vi"), rs.getString("variety_name"), rs.getString("grade_code"),
                rs.getString("grade_name"), (Integer) rs.getObject("grade_rank"), rs.getString("province"),
                rs.getString("zone_code"), rs.getString("zone_name"), rs.getBigDecimal("available_quantity"),
                rs.getString("unit_code"), ProductionPlanRepository.date(rs, "available_from"),
                ProductionPlanRepository.date(rs, "available_to"), price, rs.getString("currency_code"),
                rs.getString("price_unit_code"), rs.getString("delivery_method"), rs.getBoolean("is_puc_verified"), names,
                rs.getString("legal_name"), rs.getString("supplier_id"), rs.getObject("image_id", UUID.class), ReviewSql.instant(rs, "published_at"),
                rs.getBoolean("origin_checked"), rs.getObject("own_lot_id", UUID.class),
                rs.getBigDecimal("minimum_order_quantity"), rs.getString("puc"));
    }
}

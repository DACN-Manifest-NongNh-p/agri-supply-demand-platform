package com.agrisupply.platform.repository;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import com.agrisupply.platform.dto.SupplyDtos.PlanLotSummary;
import com.agrisupply.platform.dto.SupplyDtos.PlanRequest;

/** M05 production plans and their change history. */
@Repository
public class ProductionPlanRepository {

    /** A plan with the names and states it is shown with. */
    public record PlanRow(UUID id, String planCode, String supplierId, UUID areaId, long productId, long varietyId,
                          int productionYear, String season, LocalDate productionStart, LocalDate productionEnd,
                          LocalDate sowingDate, Integer growthDays, LocalDate harvestStart, LocalDate harvestEnd,
                          BigDecimal cultivationAreaHa, String cultivationMethod, String productionType,
                          BigDecimal expectedQuantity, String unitCode, BigDecimal unitFactor, String technicalInfo,
                          String notes, String yieldFactors, String status, Instant closedAt, Instant cancelledAt,
                          Instant createdAt, Instant updatedAt, String productName, String productNameVi,
                          String varietyName, String areaCode, String areaName, String province, String ward,
                          String detailAddress, BigDecimal areaTotalHa, String areaStatus, String identityStatus) {
    }

    /** Lots of a plan: how many (not cancelled), their harvest dates, their total in kg (not cancelled or expired). */
    public record LotStats(int lots, LocalDate harvestFrom, LocalDate harvestTo, BigDecimal declaredKg) {
    }

    public record ChangeRow(long id, String changes, String changedBy, String changedByName, Instant changedAt) {
    }

    private static final String SELECT = """
            SELECT pp.*, u.code AS unit_code, u.conversion_factor, p.name AS product_name, p.name_vi AS product_name_vi,
                   v.name AS variety_name, a.code AS area_code, a.name AS area_name, a.province, a.ward, a.detail_address,
                   a.total_area_ha, a.status AS area_status, s.status AS supplier_status
            FROM production_plan pp
            JOIN measurement_unit u ON u.id = pp.quantity_unit_id
            JOIN product p ON p.id = pp.product_id
            JOIN variety v ON v.id = pp.variety_id
            JOIN production_area a ON a.id = pp.production_area_id
            JOIN supplier s ON s.id = pp.supplier_id
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public ProductionPlanRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<PlanRow> find(UUID id) {
        return jdbc.query(SELECT + "WHERE pp.id = :id", new MapSqlParameterSource("id", id), ProductionPlanRepository::row)
                .stream().findFirst();
    }

    public Optional<PlanRow> findForUpdate(UUID id) {
        return jdbc.query(SELECT + "WHERE pp.id = :id FOR UPDATE OF pp", new MapSqlParameterSource("id", id),
                ProductionPlanRepository::row).stream().findFirst();
    }

    /** The supplier's plans, newest first; each filter is optional. */
    public List<PlanRow> bySupplier(String supplierId, UUID areaId, String season, Integer year, String status) {
        StringBuilder sql = new StringBuilder(SELECT).append("WHERE pp.supplier_id = :supplier ");
        MapSqlParameterSource params = new MapSqlParameterSource("supplier", supplierId);
        if (areaId != null) {
            sql.append("AND pp.production_area_id = :area ");
            params.addValue("area", areaId);
        }
        if (season != null) {
            sql.append("AND pp.season = :season ");
            params.addValue("season", season);
        }
        if (year != null) {
            sql.append("AND pp.year = :year ");
            params.addValue("year", year);
        }
        if (status != null) {
            sql.append("AND pp.status = :status ");
            params.addValue("status", status);
        }
        sql.append("ORDER BY pp.created_at DESC");
        return jdbc.query(sql.toString(), params, ProductionPlanRepository::row);
    }

    public UUID insert(String supplierId, long productId, long unitId, PlanRequest plan) {
        return jdbc.queryForObject("""
                INSERT INTO production_plan (supplier_id, production_area_id, product_id, variety_id, year, season,
                    period_from, period_to, sowing_date, growth_days, harvest_from, harvest_to, cultivation_area_ha,
                    cultivation_method, type, expected_quantity, quantity_unit_id, technical_info, note, yield_factors,
                    created_by, updated_by)
                VALUES (:supplier, :area, :product, :variety, :year, :season, :start, :end, :sowing, :growth, :harvestStart,
                    :harvestEnd, :ha, :method, :type, :quantity, :unit, :technical, :notes, :factors, :supplier, :supplier)
                RETURNING id
                """, params(plan, productId, unitId).addValue("supplier", supplierId), UUID.class);
    }

    public void update(UUID id, long productId, long unitId, PlanRequest plan) {
        jdbc.update("""
                UPDATE production_plan SET production_area_id = :area, product_id = :product, variety_id = :variety,
                    year = :year, season = :season, period_from = :start, period_to = :end,
                    sowing_date = :sowing, growth_days = :growth, harvest_from = :harvestStart, harvest_to = :harvestEnd,
                    cultivation_area_ha = :ha, cultivation_method = :method, type = :type,
                    expected_quantity = :quantity, quantity_unit_id = :unit, technical_info = :technical, note = :notes,
                    yield_factors = :factors, updated_at = now(), updated_by = supplier_id
                WHERE id = :id
                """, params(plan, productId, unitId).addValue("id", id));
    }

    public void close(UUID id) {
        jdbc.update("UPDATE production_plan SET status = 'CLOSED', closed_at = now(), updated_at = now(), updated_by = supplier_id WHERE id = :id",
                new MapSqlParameterSource("id", id));
    }

    public void cancel(UUID id) {
        jdbc.update("UPDATE production_plan SET status = 'CANCELLED', cancelled_at = now(), updated_at = now(), updated_by = supplier_id WHERE id = :id",
                new MapSqlParameterSource("id", id));
    }

    /** Locks the area so two plans cannot take the same free area at once (SRD02-D05). */
    public void lockArea(UUID areaId) {
        jdbc.query("SELECT id FROM production_area WHERE id = :id FOR UPDATE", new MapSqlParameterSource("id", areaId),
                (rs, i) -> rs.getString(1));
    }

    /** Area other plans of the area take over a period that overlaps [start, end]; cancelled plans do not count. */
    public BigDecimal plannedHa(UUID areaId, LocalDate start, LocalDate end, UUID excludePlanId) {
        BigDecimal value = jdbc.queryForObject("""
                SELECT COALESCE(SUM(cultivation_area_ha), 0) FROM production_plan
                WHERE production_area_id = :area AND status <> 'CANCELLED'
                  AND period_from <= :end AND :start <= period_to
                  AND (CAST(:exclude AS uuid) IS NULL OR id <> CAST(:exclude AS uuid))
                """, new MapSqlParameterSource("area", areaId).addValue("start", Date.valueOf(start))
                .addValue("end", Date.valueOf(end)).addValue("exclude", excludePlanId == null ? null : excludePlanId.toString(), Types.VARCHAR),
                BigDecimal.class);
        return value == null ? BigDecimal.ZERO : value;
    }

    public LotStats lotStats(UUID planId) {
        return jdbc.queryForObject("""
                SELECT COUNT(*) FILTER (WHERE l.status <> 'CANCELLED') AS lots,
                       MIN(COALESCE(l.harvest_date, l.expected_harvest_date)) FILTER (WHERE l.status <> 'CANCELLED') AS harvest_from,
                       MAX(COALESCE(l.harvest_date, l.expected_harvest_date)) FILTER (WHERE l.status <> 'CANCELLED') AS harvest_to,
                       COALESCE(SUM(l.total_quantity * u.conversion_factor) FILTER (WHERE l.status NOT IN ('CANCELLED', 'EXPIRED')), 0) AS declared_kg
                FROM supply_lot l JOIN measurement_unit u ON u.id = l.quantity_unit_id
                WHERE l.production_plan_id = :plan
                """, new MapSqlParameterSource("plan", planId), (rs, i) -> new LotStats(rs.getInt("lots"), date(rs, "harvest_from"),
                date(rs, "harvest_to"), rs.getBigDecimal("declared_kg")));
    }

    /** Lot statuses of a plan, to decide whether it may be cancelled (SRD02-FR-13). */
    public List<String> lotStatuses(UUID planId) {
        return jdbc.queryForList("SELECT status FROM supply_lot WHERE production_plan_id = :plan",
                new MapSqlParameterSource("plan", planId), String.class);
    }

    public List<PlanLotSummary> lots(UUID planId) {
        return jdbc.query("""
                SELECT l.id, l.code, l.name, l.status, l.total_quantity, u.code AS unit_code, l.harvest_date, l.expected_harvest_date
                FROM supply_lot l JOIN measurement_unit u ON u.id = l.quantity_unit_id
                WHERE l.production_plan_id = :plan ORDER BY l.created_at
                """, new MapSqlParameterSource("plan", planId), (rs, i) -> new PlanLotSummary(rs.getObject("id", UUID.class),
                rs.getString("code"), rs.getString("name"), rs.getString("status"), rs.getBigDecimal("total_quantity"),
                rs.getString("unit_code"), date(rs, "harvest_date"), date(rs, "expected_harvest_date")));
    }

    public void addChange(UUID planId, String changesJson, String userId) {
        jdbc.update("INSERT INTO production_plan_change (production_plan_id, changes, changed_by, created_by) VALUES (:plan, CAST(:changes AS jsonb), :by, :by)",
                new MapSqlParameterSource("plan", planId).addValue("changes", changesJson).addValue("by", userId));
    }

    public List<ChangeRow> changes(UUID planId) {
        return jdbc.query("SELECT c.id, c.changes::text, c.changed_by, " + ReviewSql.name("u") + " AS name, c.changed_at "
                        + "FROM production_plan_change c LEFT JOIN app_user u ON u.id = c.changed_by "
                        + "WHERE c.production_plan_id = :plan ORDER BY c.changed_at DESC, c.id DESC",
                new MapSqlParameterSource("plan", planId), (rs, i) -> new ChangeRow(rs.getLong(1), rs.getString(2),
                        rs.getString(3), rs.getString(4), ReviewSql.instant(rs, "changed_at")));
    }

    private static MapSqlParameterSource params(PlanRequest plan, long productId, long unitId) {
        return new MapSqlParameterSource()
                .addValue("area", plan.productionAreaId())
                .addValue("product", productId)
                .addValue("variety", plan.varietyId())
                .addValue("year", plan.productionYear())
                .addValue("season", plan.season())
                .addValue("start", Date.valueOf(plan.productionStart()))
                .addValue("end", Date.valueOf(plan.productionEnd()))
                .addValue("sowing", Date.valueOf(plan.sowingDate()))
                .addValue("growth", plan.growthDays(), Types.INTEGER)
                .addValue("harvestStart", Date.valueOf(plan.harvestStart()))
                .addValue("harvestEnd", Date.valueOf(plan.harvestEnd()))
                .addValue("ha", plan.cultivationAreaHa())
                .addValue("method", plan.cultivationMethod())
                .addValue("type", plan.productionType())
                .addValue("quantity", plan.expectedQuantity())
                .addValue("unit", unitId)
                .addValue("technical", plan.technicalInfo(), Types.VARCHAR)
                .addValue("notes", plan.notes(), Types.VARCHAR)
                .addValue("factors", plan.yieldFactors(), Types.VARCHAR);
    }

    static LocalDate date(ResultSet rs, String column) throws SQLException {
        Date value = rs.getDate(column);
        return value == null ? null : value.toLocalDate();
    }

    private static PlanRow row(ResultSet rs, int i) throws SQLException {
        return new PlanRow(rs.getObject("id", UUID.class), rs.getString("code"), rs.getString("supplier_id"),
                rs.getObject("production_area_id", UUID.class), rs.getLong("product_id"), rs.getLong("variety_id"),
                rs.getInt("year"), rs.getString("season"), date(rs, "period_from"), date(rs, "period_to"),
                date(rs, "sowing_date"), (Integer) rs.getObject("growth_days"), date(rs, "harvest_from"), date(rs, "harvest_to"),
                rs.getBigDecimal("cultivation_area_ha"), rs.getString("cultivation_method"), rs.getString("type"),
                rs.getBigDecimal("expected_quantity"), rs.getString("unit_code"), rs.getBigDecimal("conversion_factor"),
                rs.getString("technical_info"), rs.getString("note"), rs.getString("yield_factors"), rs.getString("status"),
                ReviewSql.instant(rs, "closed_at"), ReviewSql.instant(rs, "cancelled_at"), ReviewSql.instant(rs, "created_at"),
                ReviewSql.instant(rs, "updated_at"), rs.getString("product_name"), rs.getString("product_name_vi"),
                rs.getString("variety_name"), rs.getString("area_code"), rs.getString("area_name"), rs.getString("province"),
                rs.getString("ward"), rs.getString("detail_address"), rs.getBigDecimal("total_area_ha"),
                rs.getString("area_status"), rs.getString("supplier_status"));
    }
}

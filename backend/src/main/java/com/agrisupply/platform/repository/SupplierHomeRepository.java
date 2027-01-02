package com.agrisupply.platform.repository;

import java.sql.Date;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import com.agrisupply.platform.dto.SupplierHomeDtos.ClosingDemand;
import com.agrisupply.platform.dto.SupplierHomeDtos.HarvestWindow;
import com.agrisupply.platform.dto.SupplierHomeDtos.LotVolume;

/** Reads for the supplier's home page (SUP-01). Quantities are converted to kg by the unit's factor. */
@Repository
public class SupplierHomeRepository {

    /** A demand still taking proposals. */
    private static final String OPEN_DEMAND = "d.status = 'PUBLISHED' AND d.submission_due_at > now()";

    private final NamedParameterJdbcTemplate jdbc;

    public SupplierHomeRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<String> transactionCodes(String supplierId) {
        return jdbc.queryForList("SELECT code FROM trade_transaction WHERE supplier_id = :me ORDER BY code",
                me(supplierId), String.class);
    }

    /** Demands with an award to confirm or a buyer's negotiation offer to answer; each demand counts once. */
    public int proposalsToAnswer(String supplierId) {
        return count("""
                SELECT count(DISTINCT sp.demand_id)
                FROM supplier_proposal sp
                WHERE sp.supplier_id = :me
                  AND (EXISTS (SELECT 1 FROM award_allocation aa
                               WHERE aa.supplier_proposal_id = sp.id AND aa.status = 'PENDING_SUPPLIER_CONFIRMATION')
                    OR EXISTS (SELECT 1 FROM proposal_negotiation pn
                               WHERE pn.supplier_proposal_id = sp.id AND pn.status = 'PENDING' AND pn.initiator_role = 'BUYER'))
                """, me(supplierId));
    }

    public int auctionsToAllocate(String supplierId) {
        return count("SELECT count(*) FROM auction WHERE supplier_id = :me AND status = 'ENDED'", me(supplierId));
    }

    /** Transactions with terms to fill in or a contract to sign; each transaction counts once. */
    public int contractsToAct(String supplierId) {
        return count("""
                SELECT count(DISTINCT t.id)
                FROM trade_transaction t
                WHERE t.supplier_id = :me
                  AND (EXISTS (SELECT 1 FROM term_sheet ts
                               WHERE ts.trade_transaction_id = t.id AND ts.status IN ('PENDING_SUPPLIER_INPUT', 'REVISION_REQUESTED'))
                    OR EXISTS (SELECT 1 FROM contract c JOIN contract_signing cs ON cs.contract_id = c.id
                               WHERE c.trade_transaction_id = t.id AND cs.party_role = 'SUPPLIER' AND cs.status = 'PENDING'))
                """, me(supplierId));
    }

    /** The three largest lots on offer. */
    public List<LotVolume> lots(String supplierId, LocalDate today) {
        return jdbc.query("""
                SELECT l.id, p.name, p.name_vi, v.name AS variety_name, g.code AS grade_code,
                       l.available_quantity * u.conversion_factor AS available_kg,
                       l.reserved_quantity * u.conversion_factor AS reserved_kg,
                       l.in_transaction_quantity * u.conversion_factor AS in_transaction_kg
                FROM supply_lot l
                JOIN product p ON p.id = l.product_id
                JOIN variety v ON v.id = l.variety_id
                JOIN measurement_unit u ON u.id = l.quantity_unit_id
                LEFT JOIN quality_grade g ON g.id = l.quality_grade_id
                WHERE l.supplier_id = :me AND l.status IN ('PUBLISHED', 'PARTIALLY_RESERVED')
                  AND l.available_to >= :today AND l.available_quantity > 0
                ORDER BY l.total_quantity * u.conversion_factor DESC, l.code
                LIMIT 3
                """, me(supplierId).addValue("today", Date.valueOf(today)),
                (rs, i) -> new LotVolume(rs.getObject("id", UUID.class), rs.getString("name"), rs.getString("name_vi"),
                        rs.getString("variety_name"), rs.getString("grade_code"), rs.getBigDecimal("available_kg"),
                        rs.getBigDecimal("reserved_kg"), rs.getBigDecimal("in_transaction_kg")));
    }

    /** The three earliest harvests that overlap the period [from, to). */
    public List<HarvestWindow> harvests(String supplierId, LocalDate from, LocalDate to) {
        return jdbc.query("""
                SELECT pp.id, p.name, p.name_vi, v.name AS variety_name, pp.harvest_from, pp.harvest_to,
                       pp.expected_quantity * u.conversion_factor AS expected_kg
                FROM production_plan pp
                JOIN product p ON p.id = pp.product_id
                JOIN variety v ON v.id = pp.variety_id
                JOIN measurement_unit u ON u.id = pp.quantity_unit_id
                WHERE pp.supplier_id = :me AND pp.status = 'ACTIVE' AND pp.harvest_to >= :from AND pp.harvest_from < :to
                ORDER BY pp.harvest_from, pp.code
                LIMIT 3
                """, me(supplierId).addValue("from", Date.valueOf(from)).addValue("to", Date.valueOf(to)),
                (rs, i) -> new HarvestWindow(rs.getObject("id", UUID.class), rs.getString("name"), rs.getString("name_vi"),
                        rs.getString("variety_name"), rs.getDate("harvest_from").toLocalDate(),
                        rs.getDate("harvest_to").toLocalDate(), rs.getBigDecimal("expected_kg")));
    }

    /** The four open demands closest to their deadline, each described by its first line. */
    public List<ClosingDemand> closingDemands() {
        return jdbc.query("""
                SELECT d.code, p.name, p.name_vi, v.name AS variety_name,
                       i.required_quantity * u.conversion_factor AS required_kg, d.delivery_location, d.submission_due_at
                FROM demand d
                JOIN demand_item i ON i.demand_id = d.id AND i.no = 1
                JOIN product p ON p.id = i.product_id
                LEFT JOIN variety v ON v.id = i.variety_id
                JOIN measurement_unit u ON u.id = i.quantity_unit_id
                WHERE\s""" + OPEN_DEMAND + " ORDER BY d.submission_due_at, d.code LIMIT 4", new MapSqlParameterSource(),
                (rs, i) -> new ClosingDemand(rs.getString("code"), rs.getString("name"), rs.getString("name_vi"),
                        rs.getString("variety_name"), rs.getBigDecimal("required_kg"), rs.getString("delivery_location"),
                        rs.getTimestamp("submission_due_at").toInstant()));
    }

    public int openDemands() {
        return count("SELECT count(*) FROM demand d WHERE " + OPEN_DEMAND, new MapSqlParameterSource());
    }

    private int count(String sql, MapSqlParameterSource params) {
        Integer value = jdbc.queryForObject(sql, params, Integer.class);
        return value == null ? 0 : value;
    }

    private static MapSqlParameterSource me(String supplierId) {
        return new MapSqlParameterSource("me", supplierId);
    }
}

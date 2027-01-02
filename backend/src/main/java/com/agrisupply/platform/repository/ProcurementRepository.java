package com.agrisupply.platform.repository;

import static com.agrisupply.platform.repository.ProductionPlanRepository.date;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Buyer-led procurement (SRD03 B3.1): demand with its product line (demand_item no. 1) and evaluation criteria,
 * supplier_proposal with its negotiation rounds and evidence, award and award_allocation, and the trade_transaction a
 * confirmed allocation forms.
 */
@Repository
public class ProcurementRepository {

    public record DemandRow(UUID id, String code, String buyerId, String buyerName, String title, String description,
                            LocalDate deliveryFrom, LocalDate deliveryTo, String deliveryLocation, BigDecimal budget,
                            String commercialTerms, String additionalRequirements, String supplierScope,
                            Instant submissionDueAt, String status, Instant publishedAt, Instant closedAt,
                            String closeReason, String cancelReason, Instant createdAt, long productId, String productName,
                            String productNameVi, Long varietyId, String varietyName, String productDescription,
                            BigDecimal quantity, long unitId, String unitCode, String qualityRequirements, int proposalCount) {
    }

    public record CriterionRow(String type, BigDecimal weight, String description) {
    }

    public record ProposalRow(UUID id, String code, UUID demandId, String demandCode, String supplierId, String supplierName,
                              UUID lotId, String lotCode, String lotGrade, BigDecimal quantity, BigDecimal unitPrice,
                              String qualityDescription, LocalDate deliveryDate, String deliveryLocation,
                              String deliveryMethod, String additionalTerms, String status, Instant submittedAt,
                              Instant withdrawnAt, String invalidReason, boolean originChecked) {
    }

    public record RoundRow(UUID id, UUID proposalId, int round, String by, BigDecimal price, BigDecimal quantity,
                           String terms, String note, String status, Instant at, Instant respondedAt) {
    }

    public record EvidenceRow(UUID proposalId, String type, String fileName) {
    }

    public record AllocationRow(UUID id, UUID awardId, UUID proposalId, String proposalCode, UUID demandId,
                                String demandCode, String buyerId, String supplierId, String supplierName, UUID lotId,
                                String lotCode, BigDecimal quantity, BigDecimal price, String terms, boolean negotiated,
                                String status, Instant createdAt, Instant due, Instant respondedAt, String declineReason,
                                String transactionCode) {
    }

    private static final String DEMAND = """
            SELECT d.*, COALESCE(b.business_name, %s) AS buyer_name,
                   i.product_id, p.name AS product_name, p.name_vi AS product_name_vi, i.variety_id, v.name AS variety_name,
                   i.product_description, i.required_quantity, i.quantity_unit_id, u.code AS unit_code, i.quality_requirements,
                   (SELECT COUNT(*) FROM supplier_proposal sp WHERE sp.demand_id = d.id AND sp.status <> 'WITHDRAWN') AS proposal_count
            FROM demand d
            JOIN buyer b ON b.id = d.buyer_id
            JOIN app_user bu ON bu.id = d.buyer_id
            JOIN demand_item i ON i.demand_id = d.id AND i.no = 1
            JOIN product p ON p.id = i.product_id
            LEFT JOIN variety v ON v.id = i.variety_id
            JOIN measurement_unit u ON u.id = i.quantity_unit_id
            """.formatted(ReviewSql.name("bu"));

    private static final String PROPOSAL = """
            SELECT sp.*, d.code AS demand_code, s.legal_name AS supplier_name, l.code AS lot_code, g.code AS lot_grade,
                   pa.status = 'VERIFIED' AS origin_checked
            FROM supplier_proposal sp
            JOIN demand d ON d.id = sp.demand_id
            JOIN supplier s ON s.id = sp.supplier_id
            JOIN supply_lot l ON l.id = sp.supply_lot_id
            JOIN production_area pa ON pa.id = l.production_area_id
            LEFT JOIN quality_grade g ON g.id = l.quality_grade_id
            """;

    private static final String ALLOCATION = """
            SELECT aa.*, sp.code AS proposal_code, sp.supplier_id, s.legal_name AS supplier_name, sp.supply_lot_id,
                   l.code AS lot_code, a.demand_id, d.code AS demand_code, d.buyer_id, t.code AS transaction_code
            FROM award_allocation aa
            JOIN award a ON a.id = aa.award_id
            JOIN demand d ON d.id = a.demand_id
            JOIN supplier_proposal sp ON sp.id = aa.supplier_proposal_id
            JOIN supplier s ON s.id = sp.supplier_id
            JOIN supply_lot l ON l.id = sp.supply_lot_id
            LEFT JOIN trade_transaction t ON t.award_allocation_id = aa.id
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public ProcurementRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // ── Catalog ────────────────────────────────────────────────────────────

    public Optional<Long> unitId(String code) {
        return jdbc.queryForList("SELECT id FROM measurement_unit WHERE code = :code", new MapSqlParameterSource("code", code), Long.class)
                .stream().findFirst();
    }

    /** True when the product is active and, if given, the variety is one of its active varieties. */
    public boolean productOk(long productId, Long varietyId) {
        if (varietyId == null) {
            return Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM product WHERE id = :p AND is_active)",
                    new MapSqlParameterSource("p", productId), Boolean.class));
        }
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM variety v JOIN product p ON p.id = v.product_id
                               WHERE v.id = :v AND v.product_id = :p AND v.is_active AND p.is_active)
                """, new MapSqlParameterSource("p", productId).addValue("v", varietyId), Boolean.class));
    }

    /** Provinces of the supplier's verified production areas (for a demand restricted to regions). */
    public List<String> verifiedProvinces(String supplierId) {
        return jdbc.queryForList("SELECT DISTINCT province FROM production_area WHERE supplier_id = :s AND status = 'VERIFIED' AND province IS NOT NULL",
                new MapSqlParameterSource("s", supplierId), String.class);
    }

    // ── Demands ────────────────────────────────────────────────────────────

    public List<DemandRow> demandsOfBuyer(String buyerId) {
        return jdbc.query(DEMAND + "WHERE d.buyer_id = :b ORDER BY d.created_at DESC", new MapSqlParameterSource("b", buyerId), ProcurementRepository::demand);
    }

    /** Published demands, and any demand the supplier has proposed to. */
    public List<DemandRow> demandsForSupplier(String supplierId) {
        return jdbc.query(DEMAND + """
                WHERE d.status = 'PUBLISHED'
                   OR EXISTS (SELECT 1 FROM supplier_proposal sp WHERE sp.demand_id = d.id AND sp.supplier_id = :s)
                ORDER BY d.published_at DESC NULLS LAST
                """, new MapSqlParameterSource("s", supplierId), ProcurementRepository::demand);
    }

    public Optional<DemandRow> demand(String code) {
        return jdbc.query(DEMAND + "WHERE d.code = :c", new MapSqlParameterSource("c", code), ProcurementRepository::demand).stream().findFirst();
    }

    public Optional<DemandRow> demandForUpdate(String code) {
        return jdbc.query(DEMAND + "WHERE d.code = :c FOR UPDATE OF d", new MapSqlParameterSource("c", code), ProcurementRepository::demand)
                .stream().findFirst();
    }

    public String insertDemand(String buyerId, DemandFields f) {
        MapSqlParameterSource p = demandParams(f).addValue("buyer", buyerId);
        UUID id = jdbc.queryForObject("""
                INSERT INTO demand (code, buyer_id, delivery_from, delivery_to, delivery_location, budget, currency_unit_id,
                    commercial_terms, additional_requirements, status, created_by, updated_by)
                VALUES (farmora_code('DM', 'demand_code_seq'), :buyer, :from, :to, :location, :budget, :currency, :commercial,
                    :additional, 'DRAFT', :buyer, :buyer)
                RETURNING id
                """, p, UUID.class);
        jdbc.update("""
                INSERT INTO demand_item (demand_id, no, product_id, variety_id, product_description, required_quantity,
                    quantity_unit_id, quality_requirements, created_by, updated_by)
                VALUES (:id, 1, :product, :variety, :productDescription, :quantity, :unit, :quality, :buyer, :buyer)
                """, p.addValue("id", id));
        return jdbc.queryForObject("SELECT code FROM demand WHERE id = :id", new MapSqlParameterSource("id", id), String.class);
    }

    public void updateDemand(UUID id, String buyerId, DemandFields f) {
        MapSqlParameterSource p = demandParams(f).addValue("id", id).addValue("buyer", buyerId);
        jdbc.update("""
                UPDATE demand SET delivery_from = :from, delivery_to = :to, delivery_location = :location, budget = :budget,
                    currency_unit_id = :currency, commercial_terms = :commercial, additional_requirements = :additional,
                    updated_at = now(), updated_by = :buyer
                WHERE id = :id
                """, p);
        jdbc.update("""
                UPDATE demand_item SET product_id = :product, variety_id = :variety, product_description = :productDescription,
                    required_quantity = :quantity, quantity_unit_id = :unit, quality_requirements = :quality,
                    updated_at = now(), updated_by = :buyer
                WHERE demand_id = :id AND no = 1
                """, p);
    }

    /** The columns of a draft, already composed (requirements text, units). */
    public record DemandFields(long productId, Long varietyId, String productDescription, BigDecimal quantity, long unitId,
                               String qualityRequirements, LocalDate deliveryFrom, LocalDate deliveryTo,
                               String deliveryLocation, BigDecimal budget, Long currencyId, String commercialTerms,
                               String additionalRequirements) {
    }

    private static MapSqlParameterSource demandParams(DemandFields f) {
        return new MapSqlParameterSource()
                .addValue("product", f.productId())
                .addValue("variety", f.varietyId(), Types.BIGINT)
                .addValue("productDescription", f.productDescription())
                .addValue("quantity", f.quantity())
                .addValue("unit", f.unitId())
                .addValue("quality", f.qualityRequirements(), Types.VARCHAR)
                .addValue("from", Date.valueOf(f.deliveryFrom()))
                .addValue("to", Date.valueOf(f.deliveryTo()))
                .addValue("location", f.deliveryLocation())
                .addValue("budget", f.budget(), Types.NUMERIC)
                .addValue("currency", f.currencyId(), Types.BIGINT)
                .addValue("commercial", f.commercialTerms(), Types.VARCHAR)
                .addValue("additional", f.additionalRequirements(), Types.VARCHAR);
    }

    public void publish(UUID id, String buyerId, String title, String description, String scope, String additionalRequirements,
                        Instant deadline, List<CriterionRow> criteria) {
        jdbc.update("""
                UPDATE demand SET title = :title, description = :description, supplier_scope = :scope,
                    additional_requirements = :additional, submission_due_at = :deadline, status = 'PUBLISHED',
                    published_at = now(), updated_at = now(), updated_by = :buyer
                WHERE id = :id
                """, new MapSqlParameterSource("id", id).addValue("buyer", buyerId).addValue("title", title)
                .addValue("description", description).addValue("scope", scope).addValue("additional", additionalRequirements, Types.VARCHAR)
                .addValue("deadline", Timestamp.from(deadline)));
        jdbc.update("DELETE FROM demand_evaluation_criteria WHERE demand_id = :id", new MapSqlParameterSource("id", id));
        for (CriterionRow c : criteria) {
            jdbc.update("""
                    INSERT INTO demand_evaluation_criteria (demand_id, type, weight, description, created_by, updated_by)
                    VALUES (:id, :type, :weight, :description, :buyer, :buyer)
                    """, new MapSqlParameterSource("id", id).addValue("type", c.type()).addValue("weight", c.weight())
                    .addValue("description", c.description(), Types.VARCHAR).addValue("buyer", buyerId));
        }
    }

    public List<CriterionRow> criteria(UUID demandId) {
        return jdbc.query("SELECT type, weight, description FROM demand_evaluation_criteria WHERE demand_id = :id ORDER BY weight DESC, type",
                new MapSqlParameterSource("id", demandId), (rs, i) -> new CriterionRow(rs.getString(1), rs.getBigDecimal(2), rs.getString(3)));
    }

    /** CLOSED or NO_PROPOSAL; by is null when the system closes it at the deadline. */
    public void close(UUID id, String status, String reason, String by) {
        jdbc.update("UPDATE demand SET status = :status, closed_at = now(), close_reason = :reason, updated_at = now(), updated_by = :by WHERE id = :id",
                new MapSqlParameterSource("id", id).addValue("status", status).addValue("reason", reason, Types.VARCHAR).addValue("by", by, Types.VARCHAR));
    }

    public void reopen(UUID id, Instant deadline, String by) {
        jdbc.update("""
                UPDATE demand SET status = 'PUBLISHED', submission_due_at = :deadline, closed_at = NULL, close_reason = NULL,
                    updated_at = now(), updated_by = :by
                WHERE id = :id
                """, new MapSqlParameterSource("id", id).addValue("deadline", Timestamp.from(deadline)).addValue("by", by));
    }

    public void cancel(UUID id, String reason, String by) {
        jdbc.update("UPDATE demand SET status = 'CANCELLED', cancel_reason = :reason, updated_at = now(), updated_by = :by WHERE id = :id",
                new MapSqlParameterSource("id", id).addValue("reason", reason).addValue("by", by));
    }

    public void setDemandStatus(UUID id, String status, String by) {
        jdbc.update("UPDATE demand SET status = :status, updated_at = now(), updated_by = :by WHERE id = :id",
                new MapSqlParameterSource("id", id).addValue("status", status).addValue("by", by, Types.VARCHAR));
    }

    /** Published demands whose submission deadline has passed. */
    public List<String> dueDemands(Instant now) {
        return jdbc.queryForList("SELECT code FROM demand WHERE status = 'PUBLISHED' AND submission_due_at <= :now",
                new MapSqlParameterSource("now", Timestamp.from(now)), String.class);
    }

    // ── Proposals ──────────────────────────────────────────────────────────

    public List<ProposalRow> proposalsOfDemand(UUID demandId) {
        return jdbc.query(PROPOSAL + "WHERE sp.demand_id = :d ORDER BY sp.submitted_at", new MapSqlParameterSource("d", demandId), ProcurementRepository::proposal);
    }

    public List<ProposalRow> proposalsOfBuyer(String buyerId) {
        return jdbc.query(PROPOSAL + "WHERE d.buyer_id = :b ORDER BY sp.submitted_at", new MapSqlParameterSource("b", buyerId), ProcurementRepository::proposal);
    }

    public List<AllocationRow> allocationsOfBuyer(String buyerId) {
        return jdbc.query(ALLOCATION + "WHERE d.buyer_id = :b ORDER BY aa.created_at", new MapSqlParameterSource("b", buyerId), ProcurementRepository::allocation);
    }

    public List<ProposalRow> proposalsOfSupplier(String supplierId) {
        return jdbc.query(PROPOSAL + "WHERE sp.supplier_id = :s ORDER BY sp.submitted_at DESC", new MapSqlParameterSource("s", supplierId), ProcurementRepository::proposal);
    }

    public Optional<ProposalRow> proposal(String code) {
        return jdbc.query(PROPOSAL + "WHERE sp.code = :c", new MapSqlParameterSource("c", code), ProcurementRepository::proposal).stream().findFirst();
    }

    public Optional<ProposalRow> proposalForUpdate(String code) {
        return jdbc.query(PROPOSAL + "WHERE sp.code = :c FOR UPDATE OF sp", new MapSqlParameterSource("c", code), ProcurementRepository::proposal)
                .stream().findFirst();
    }

    public record ProposalFields(UUID lotId, BigDecimal quantity, long unitId, BigDecimal price, long priceUnitId, long currencyId,
                                 String qualityDescription, LocalDate deliveryDate, String deliveryLocation,
                                 String deliveryMethod, String terms) {
    }

    private static MapSqlParameterSource proposalParams(ProposalFields f) {
        return new MapSqlParameterSource()
                .addValue("lot", f.lotId())
                .addValue("quantity", f.quantity())
                .addValue("unit", f.unitId())
                .addValue("price", f.price())
                .addValue("priceUnit", f.priceUnitId())
                .addValue("currency", f.currencyId())
                .addValue("quality", f.qualityDescription(), Types.VARCHAR)
                .addValue("date", Date.valueOf(f.deliveryDate()))
                .addValue("location", f.deliveryLocation())
                .addValue("method", f.deliveryMethod())
                .addValue("terms", f.terms(), Types.VARCHAR);
    }

    public String insertProposal(UUID demandId, String supplierId, ProposalFields f) {
        return jdbc.queryForObject("""
                INSERT INTO supplier_proposal (code, demand_id, supplier_id, supply_lot_id, offered_quantity, quantity_unit_id,
                    unit_price, price_unit_id, currency_unit_id, quality_description, delivery_date, delivery_location,
                    delivery_method, additional_terms, status, submitted_at, created_by, updated_by)
                VALUES (farmora_code('PR', 'supplier_proposal_code_seq'), :demand, :supplier, :lot, :quantity, :unit, :price,
                    :priceUnit, :currency, :quality, :date, :location, :method, :terms, 'SUBMITTED', now(), :supplier, :supplier)
                RETURNING code
                """, proposalParams(f).addValue("demand", demandId).addValue("supplier", supplierId), String.class);
    }

    public void updateProposal(UUID id, String supplierId, ProposalFields f) {
        jdbc.update("""
                UPDATE supplier_proposal SET supply_lot_id = :lot, offered_quantity = :quantity, quantity_unit_id = :unit,
                    unit_price = :price, price_unit_id = :priceUnit, currency_unit_id = :currency,
                    quality_description = :quality, delivery_date = :date, delivery_location = :location,
                    delivery_method = :method, additional_terms = :terms, updated_at = now(), updated_by = :supplier
                WHERE id = :id
                """, proposalParams(f).addValue("id", id).addValue("supplier", supplierId));
    }

    public void setProposalStatus(UUID id, String status, String invalidReason, String by) {
        jdbc.update("""
                UPDATE supplier_proposal SET status = :status, invalid_reason = :reason,
                    withdrawn_at = CASE WHEN :status = 'WITHDRAWN' THEN now() ELSE withdrawn_at END,
                    updated_at = now(), updated_by = :by
                WHERE id = :id
                """, new MapSqlParameterSource("id", id).addValue("status", status).addValue("reason", invalidReason, Types.VARCHAR)
                .addValue("by", by, Types.VARCHAR));
    }

    /** Every open proposal of a demand to status (cancellation: NOT_SELECTED). */
    public void setOpenProposals(UUID demandId, String status, String by) {
        jdbc.update("""
                UPDATE supplier_proposal SET status = :status, updated_at = now(), updated_by = :by
                WHERE demand_id = :d AND status IN ('SUBMITTED', 'UNDER_REVIEW')
                """, new MapSqlParameterSource("d", demandId).addValue("status", status).addValue("by", by, Types.VARCHAR));
    }

    public List<EvidenceRow> evidence(List<UUID> proposalIds) {
        if (proposalIds.isEmpty()) {
            return List.of();
        }
        return jdbc.query("SELECT supplier_proposal_id, type, file_name FROM proposal_evidence WHERE supplier_proposal_id IN (:ids) ORDER BY uploaded_at",
                new MapSqlParameterSource("ids", proposalIds), (rs, i) -> new EvidenceRow(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3)));
    }

    // ── Negotiation ────────────────────────────────────────────────────────

    public List<RoundRow> rounds(List<UUID> proposalIds) {
        if (proposalIds.isEmpty()) {
            return List.of();
        }
        return jdbc.query("SELECT * FROM proposal_negotiation WHERE supplier_proposal_id IN (:ids) ORDER BY round_no",
                new MapSqlParameterSource("ids", proposalIds), (rs, i) -> new RoundRow(rs.getObject("id", UUID.class),
                        rs.getObject("supplier_proposal_id", UUID.class), rs.getInt("round_no"), rs.getString("initiator_role"),
                        rs.getBigDecimal("proposed_unit_price"), rs.getBigDecimal("proposed_quantity"), rs.getString("proposed_terms"),
                        rs.getString("note"), rs.getString("status"), ReviewSql.instant(rs, "created_at"), ReviewSql.instant(rs, "responded_at")));
    }

    public void insertRound(UUID proposalId, int round, String by, BigDecimal price, BigDecimal quantity, String terms, String note, String userId) {
        jdbc.update("""
                INSERT INTO proposal_negotiation (supplier_proposal_id, round_no, initiator_role, proposed_unit_price,
                    proposed_quantity, proposed_terms, note, status, created_by, updated_by)
                VALUES (:p, :round, :by, :price, :quantity, :terms, :note, 'PENDING', :user, :user)
                """, new MapSqlParameterSource("p", proposalId).addValue("round", round).addValue("by", by)
                .addValue("price", price, Types.NUMERIC).addValue("quantity", quantity, Types.NUMERIC)
                .addValue("terms", terms, Types.VARCHAR).addValue("note", note, Types.VARCHAR).addValue("user", userId));
    }

    public void setRoundStatus(UUID roundId, String status, String userId) {
        jdbc.update("UPDATE proposal_negotiation SET status = :status, responded_at = now(), updated_at = now(), updated_by = :user WHERE id = :id",
                new MapSqlParameterSource("id", roundId).addValue("status", status).addValue("user", userId, Types.VARCHAR));
    }

    // ── Award ──────────────────────────────────────────────────────────────

    /** The demand's award, created on the first confirmation. */
    public UUID awardOf(UUID demandId, String buyerId) {
        List<UUID> found = jdbc.queryForList("SELECT id FROM award WHERE demand_id = :d", new MapSqlParameterSource("d", demandId), UUID.class);
        if (!found.isEmpty()) {
            return found.get(0);
        }
        return jdbc.queryForObject("""
                INSERT INTO award (demand_id, confirmed_at, total_selected_quantity, status, created_by, updated_by)
                VALUES (:d, now(), 0, 'PENDING_CONFIRMATION', :b, :b) RETURNING id
                """, new MapSqlParameterSource("d", demandId).addValue("b", buyerId), UUID.class);
    }

    public void insertAllocation(UUID awardId, UUID proposalId, BigDecimal quantity, long unitId, BigDecimal price, long priceUnitId,
                                 long currencyId, String terms, boolean negotiated, Instant due, String buyerId) {
        jdbc.update("""
                INSERT INTO award_allocation (award_id, supplier_proposal_id, agreed_quantity, quantity_unit_id, agreed_unit_price,
                    price_unit_id, currency_unit_id, agreed_terms, is_negotiated, status, confirmation_due_at, created_by, updated_by)
                VALUES (:award, :proposal, :quantity, :unit, :price, :priceUnit, :currency, :terms, :negotiated,
                    'PENDING_SUPPLIER_CONFIRMATION', :due, :buyer, :buyer)
                """, new MapSqlParameterSource("award", awardId).addValue("proposal", proposalId).addValue("quantity", quantity)
                .addValue("unit", unitId).addValue("price", price).addValue("priceUnit", priceUnitId).addValue("currency", currencyId)
                .addValue("terms", terms, Types.VARCHAR).addValue("negotiated", negotiated).addValue("due", Timestamp.from(due))
                .addValue("buyer", buyerId));
    }

    /** Total selected and status from the allocations (every one answered, or some still waiting). */
    public void refreshAward(UUID awardId, String by) {
        jdbc.update("""
                UPDATE award a SET
                    total_selected_quantity = COALESCE((SELECT SUM(agreed_quantity) FROM award_allocation x WHERE x.award_id = a.id AND x.status <> 'DECLINED'), 0),
                    status = CASE
                        WHEN NOT EXISTS (SELECT 1 FROM award_allocation x WHERE x.award_id = a.id AND x.status = 'PENDING_SUPPLIER_CONFIRMATION') THEN 'CONFIRMED'
                        WHEN EXISTS (SELECT 1 FROM award_allocation x WHERE x.award_id = a.id AND x.status = 'CONFIRMED') THEN 'PARTIALLY_CONFIRMED'
                        ELSE 'PENDING_CONFIRMATION' END,
                    updated_at = now(), updated_by = :by
                WHERE id = :id
                """, new MapSqlParameterSource("id", awardId).addValue("by", by, Types.VARCHAR));
    }

    public List<AllocationRow> allocationsOfDemand(UUID demandId) {
        return jdbc.query(ALLOCATION + "WHERE a.demand_id = :d ORDER BY aa.created_at", new MapSqlParameterSource("d", demandId), ProcurementRepository::allocation);
    }

    public List<AllocationRow> allocationsOfSupplier(String supplierId) {
        return jdbc.query(ALLOCATION + "WHERE sp.supplier_id = :s ORDER BY aa.created_at DESC", new MapSqlParameterSource("s", supplierId), ProcurementRepository::allocation);
    }

    public Optional<AllocationRow> allocationOfProposalForUpdate(UUID proposalId) {
        return jdbc.query(ALLOCATION + "WHERE aa.supplier_proposal_id = :p FOR UPDATE OF aa", new MapSqlParameterSource("p", proposalId),
                ProcurementRepository::allocation).stream().findFirst();
    }

    public void answerAllocation(UUID id, String status, String reason, String by) {
        jdbc.update("""
                UPDATE award_allocation SET status = :status, decline_reason = :reason, supplier_responded_at = now(),
                    updated_at = now(), updated_by = :by
                WHERE id = :id
                """, new MapSqlParameterSource("id", id).addValue("status", status).addValue("reason", reason, Types.VARCHAR)
                .addValue("by", by, Types.VARCHAR));
    }

    /** Allocations still waiting after their confirmation deadline. */
    public List<UUID> lapsedAllocations(Instant now) {
        return jdbc.queryForList("SELECT supplier_proposal_id FROM award_allocation WHERE status = 'PENDING_SUPPLIER_CONFIRMATION' AND confirmation_due_at < :now",
                new MapSqlParameterSource("now", Timestamp.from(now)), UUID.class);
    }

    // ── Transaction ────────────────────────────────────────────────────────

    public record TransactionFields(UUID allocationId, String buyerId, String supplierId, UUID lotId, BigDecimal quantity, long unitId,
                                    BigDecimal price, long priceUnitId, long currencyId, String qualityTerms, String deliveryTerms,
                                    String additionalTerms, Instant buyerConfirmedAt) {
    }

    /** The trade a confirmed allocation forms (B3.1 → B4). */
    public String insertTransaction(TransactionFields f, String by) {
        return jdbc.queryForObject("""
                INSERT INTO trade_transaction (code, source_mechanism, award_allocation_id, buyer_id, supplier_id, supply_lot_id,
                    quantity, quantity_unit_id, agreed_price, price_unit_id, currency_unit_id, total_amount, quality_terms,
                    delivery_terms, additional_terms, buyer_confirmed_at, supplier_confirmed_at, status, confirmed_at,
                    created_by, updated_by)
                VALUES (farmora_code('TX', 'trade_transaction_code_seq'), 'BUYER_LED_PROCUREMENT', :allocation, :buyer, :supplier,
                    :lot, :quantity, :unit, :price, :priceUnit, :currency, :total, :quality, :delivery, :additional, :buyerAt,
                    now(), 'CONFIRMED', now(), :by, :by)
                RETURNING code
                """, new MapSqlParameterSource("allocation", f.allocationId()).addValue("buyer", f.buyerId())
                .addValue("supplier", f.supplierId()).addValue("lot", f.lotId()).addValue("quantity", f.quantity())
                .addValue("unit", f.unitId()).addValue("price", f.price()).addValue("priceUnit", f.priceUnitId())
                .addValue("currency", f.currencyId()).addValue("total", f.quantity().multiply(f.price()))
                .addValue("quality", f.qualityTerms(), Types.VARCHAR).addValue("delivery", f.deliveryTerms())
                .addValue("additional", f.additionalTerms(), Types.VARCHAR)
                .addValue("buyerAt", f.buyerConfirmedAt() == null ? null : Timestamp.from(f.buyerConfirmedAt()), Types.TIMESTAMP)
                .addValue("by", by), String.class);
    }

    // ── Mapping ────────────────────────────────────────────────────────────

    private static DemandRow demand(ResultSet rs, int i) throws SQLException {
        return new DemandRow(rs.getObject("id", UUID.class), rs.getString("code"), rs.getString("buyer_id"), rs.getString("buyer_name"),
                rs.getString("title"), rs.getString("description"), date(rs, "delivery_from"), date(rs, "delivery_to"),
                rs.getString("delivery_location"), rs.getBigDecimal("budget"), rs.getString("commercial_terms"),
                rs.getString("additional_requirements"), rs.getString("supplier_scope"), ReviewSql.instant(rs, "submission_due_at"),
                rs.getString("status"), ReviewSql.instant(rs, "published_at"), ReviewSql.instant(rs, "closed_at"),
                rs.getString("close_reason"), rs.getString("cancel_reason"), ReviewSql.instant(rs, "created_at"),
                rs.getLong("product_id"), rs.getString("product_name"), rs.getString("product_name_vi"),
                (Long) rs.getObject("variety_id"), rs.getString("variety_name"), rs.getString("product_description"),
                rs.getBigDecimal("required_quantity"), rs.getLong("quantity_unit_id"), rs.getString("unit_code"),
                rs.getString("quality_requirements"), rs.getInt("proposal_count"));
    }

    private static ProposalRow proposal(ResultSet rs, int i) throws SQLException {
        return new ProposalRow(rs.getObject("id", UUID.class), rs.getString("code"), rs.getObject("demand_id", UUID.class),
                rs.getString("demand_code"), rs.getString("supplier_id"), rs.getString("supplier_name"),
                rs.getObject("supply_lot_id", UUID.class), rs.getString("lot_code"), rs.getString("lot_grade"),
                rs.getBigDecimal("offered_quantity"), rs.getBigDecimal("unit_price"), rs.getString("quality_description"),
                date(rs, "delivery_date"), rs.getString("delivery_location"), rs.getString("delivery_method"),
                rs.getString("additional_terms"), rs.getString("status"), ReviewSql.instant(rs, "submitted_at"),
                ReviewSql.instant(rs, "withdrawn_at"), rs.getString("invalid_reason"), rs.getBoolean("origin_checked"));
    }

    private static AllocationRow allocation(ResultSet rs, int i) throws SQLException {
        return new AllocationRow(rs.getObject("id", UUID.class), rs.getObject("award_id", UUID.class),
                rs.getObject("supplier_proposal_id", UUID.class), rs.getString("proposal_code"), rs.getObject("demand_id", UUID.class),
                rs.getString("demand_code"), rs.getString("buyer_id"), rs.getString("supplier_id"), rs.getString("supplier_name"),
                rs.getObject("supply_lot_id", UUID.class), rs.getString("lot_code"), rs.getBigDecimal("agreed_quantity"),
                rs.getBigDecimal("agreed_unit_price"), rs.getString("agreed_terms"), rs.getBoolean("is_negotiated"),
                rs.getString("status"), ReviewSql.instant(rs, "created_at"), ReviewSql.instant(rs, "confirmation_due_at"),
                ReviewSql.instant(rs, "supplier_responded_at"), rs.getString("decline_reason"), rs.getString("transaction_code"));
    }
}

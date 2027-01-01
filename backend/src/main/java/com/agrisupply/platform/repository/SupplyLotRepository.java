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
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import com.agrisupply.platform.dto.SupplyDtos.LotBasics;
import com.agrisupply.platform.dto.SupplyDtos.LotTerms;

/** M06 supply lots with their quality, standards, evidence, terms, versions and quantity events. */
@Repository
public class SupplyLotRepository {

    /** A lot with its origin (plan, area, supplier) and the names it is shown with. */
    public record LotRow(UUID id, String lotCode, UUID planId, String supplierId, UUID areaId, long productId,
                         long varietyId, String lotName, String description, String additionalInfo,
                         String additionalSupply, LocalDate harvestDate, LocalDate expectedHarvestDate,
                         LocalDate availableFrom, LocalDate availableUntil, BigDecimal total, BigDecimal available,
                         BigDecimal reserved, BigDecimal inTransaction, String unitCode, BigDecimal unitFactor,
                         BigDecimal moq, Long gradeId, String gradeCode, String gradeName, Integer gradeRank,
                         String packagingType, String packagingSpec, String storageCondition, String storageTemperature,
                         Instant accuracyConfirmedAt, String overPlanReason, String status, boolean transactionsCompleted,
                         int currentVersion, Instant publishedAt, Instant cancelledAt, String cancelReason,
                         Instant createdAt, Instant updatedAt, String productName, String productNameVi,
                         String varietyName, String planCode, String planStatus, String season, int productionYear,
                         LocalDate productionStart, LocalDate productionEnd, String cultivationMethod,
                         BigDecimal planExpected, String planUnitCode, BigDecimal planUnitFactor, String areaCode,
                         String areaName, String province, String ward, String detailAddress, BigDecimal areaLatitude,
                         BigDecimal areaLongitude, String areaStatus, String puc, boolean pucVerified,
                         String identityStatus, String supplierName) {
    }

    public record QualityRow(long attributeId, String name, String valueType, String unit, boolean required,
                             String value, String declarationType) {
    }

    public record StandardRow(UUID id, Long standardId, String standardCode, String standardName, String otherName,
                              UUID certificateEvidenceId) {
    }

    public record EvidenceRow(UUID id, UUID lotId, String type, String fileName, String fileUrl, String contentType,
                              long sizeBytes, String description, Instant uploadedAt, Integer firstVersion) {
    }

    public record TermsRow(BigDecimal askingPrice, String currency, String priceUnit, String priceNote, String province,
                           String ward, String address, String locationSource, String placeRef, BigDecimal latitude,
                           BigDecimal longitude, Long zoneId, String zoneCode, String zoneName, String deliveryMethod,
                           String transportConditions, String transitStorageConditions, boolean partialSupplyAllowed,
                           LocalDate offerValidUntil, String termsDescription) {
    }

    public record VersionRow(int number, String snapshot, String reason, String createdBy, String createdByName,
                             Instant createdAt) {
    }

    public record QuantityEventRow(long id, String operation, BigDecimal quantity, String sourceType, String sourceRef,
                                   BigDecimal availableAfter, BigDecimal reservedAfter, BigDecimal inTransactionAfter,
                                   String statusAfter, Instant createdAt) {
    }

    static final String SELECT = """
            SELECT l.*, u.code AS unit_code, u.conversion_factor, g.code AS grade_code, g.name AS grade_name,
                   g.rank AS grade_rank, p.name AS product_name, p.name_vi AS product_name_vi, v.name AS variety_name,
                   pp.code AS plan_code, pp.status AS plan_status, pp.season, pp.year, pp.period_from, pp.period_to,
                   pp.cultivation_method, pp.expected_quantity AS plan_expected, pu.code AS plan_unit_code,
                   pu.conversion_factor AS plan_unit_factor,
                   a.code AS area_code, a.name AS area_name, a.province, a.ward, a.detail_address,
                   a.latitude AS area_latitude, a.longitude AS area_longitude, a.status AS area_status, a.puc,
                   a.is_puc_verified, s.status AS supplier_status, s.legal_name AS supplier_name
            FROM supply_lot l
            JOIN measurement_unit u ON u.id = l.quantity_unit_id
            LEFT JOIN quality_grade g ON g.id = l.quality_grade_id
            JOIN product p ON p.id = l.product_id
            JOIN variety v ON v.id = l.variety_id
            JOIN production_plan pp ON pp.id = l.production_plan_id
            JOIN measurement_unit pu ON pu.id = pp.quantity_unit_id
            JOIN production_area a ON a.id = l.production_area_id
            JOIN supplier s ON s.id = l.supplier_id
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public SupplyLotRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // ── Lot ───────────────────────────────────────────────────────────────

    public Optional<LotRow> find(UUID id) {
        return jdbc.query(SELECT + "WHERE l.id = :id", new MapSqlParameterSource("id", id), SupplyLotRepository::row).stream().findFirst();
    }

    /** Locks the lot row until the end of the transaction: every counter change goes through here (SRD02-NFR-02). */
    public Optional<LotRow> findForUpdate(UUID id) {
        return jdbc.query(SELECT + "WHERE l.id = :id FOR UPDATE OF l", new MapSqlParameterSource("id", id), SupplyLotRepository::row)
                .stream().findFirst();
    }

    public Optional<LotRow> findByCode(String code) {
        return jdbc.query(SELECT + "WHERE l.code = :code", new MapSqlParameterSource("code", code), SupplyLotRepository::row)
                .stream().findFirst();
    }

    public List<LotRow> bySupplier(String supplierId, String status, UUID planId) {
        StringBuilder sql = new StringBuilder(SELECT).append("WHERE l.supplier_id = :supplier ");
        MapSqlParameterSource params = new MapSqlParameterSource("supplier", supplierId);
        if (status != null) {
            sql.append("AND l.status = :status ");
            params.addValue("status", status);
        }
        if (planId != null) {
            sql.append("AND l.production_plan_id = :plan ");
            params.addValue("plan", planId);
        }
        sql.append("ORDER BY l.updated_at DESC");
        return jdbc.query(sql.toString(), params, SupplyLotRepository::row);
    }

    /** Lots still live whose supply deadline has passed (SRD02-FR-44). */
    public List<UUID> liveAndPastDeadline(LocalDate today) {
        return jdbc.queryForList("""
                SELECT id FROM supply_lot
                WHERE status IN ('PUBLISHED', 'PARTIALLY_RESERVED', 'FULLY_RESERVED', 'IN_TRANSACTION')
                  AND available_to < :today
                """, new MapSqlParameterSource("today", Date.valueOf(today)), UUID.class);
    }

    /** Ids of a supplier's lots on an area that are on offer, for the "hidden for now" notice (SRD02-D08). */
    public List<String> offeringCodesOnArea(UUID areaId) {
        return jdbc.queryForList("SELECT code FROM supply_lot WHERE production_area_id = :area "
                        + "AND status IN ('PUBLISHED', 'PARTIALLY_RESERVED')",
                new MapSqlParameterSource("area", areaId), String.class);
    }

    public List<String> offeringCodesOfSupplier(String supplierId) {
        return jdbc.queryForList("SELECT code FROM supply_lot WHERE supplier_id = :supplier "
                        + "AND status IN ('PUBLISHED', 'PARTIALLY_RESERVED')",
                new MapSqlParameterSource("supplier", supplierId), String.class);
    }

    /** What is held for trades in progress, over all the supplier's lots. */
    public BigDecimal reservedOfSupplier(String supplierId) {
        return jdbc.queryForObject("SELECT COALESCE(SUM(reserved_quantity), 0) FROM supply_lot WHERE supplier_id = :supplierId",
                new MapSqlParameterSource("supplierId", supplierId), BigDecimal.class);
    }

    public UUID insert(UUID planId, String supplierId, UUID areaId, long productId, long varietyId, LotBasics basics, long unitId) {
        return jdbc.queryForObject("""
                INSERT INTO supply_lot (production_plan_id, supplier_id, production_area_id, product_id, variety_id,
                    name, description, additional_info, additional_supply, harvest_date, expected_harvest_date,
                    available_from, available_to, total_quantity, available_quantity, quantity_unit_id,
                    created_by, updated_by)
                VALUES (:plan, :supplier, :area, :product, :variety, :name, :description, :info, :supply, :harvest,
                    :expected, :from, :until, :total, :total, :unit, :supplier, :supplier)
                RETURNING id
                """, basics(basics, unitId).addValue("plan", planId).addValue("supplier", supplierId)
                .addValue("area", areaId).addValue("product", productId).addValue("variety", varietyId), UUID.class);
    }

    /** The basics; the counters move with the total (available absorbs the difference, SRD02-FR-41). */
    public void updateBasics(UUID id, LotBasics basics, long unitId, BigDecimal available) {
        jdbc.update("""
                UPDATE supply_lot SET name = :name, description = :description, additional_info = :info,
                    additional_supply = :supply, harvest_date = :harvest, expected_harvest_date = :expected,
                    available_from = :from, available_to = :until, total_quantity = :total,
                    available_quantity = :available, quantity_unit_id = :unit, updated_at = now(),
                    updated_by = supplier_id
                WHERE id = :id
                """, basics(basics, unitId).addValue("id", id).addValue("available", available));
    }

    public void updateQualityColumns(UUID id, Long gradeId, String packagingType, String packagingSpec, String storageCondition,
                                     String storageTemperature) {
        jdbc.update("""
                UPDATE supply_lot SET quality_grade_id = :grade, packaging_type = :type, packaging_spec = :spec,
                    storage_condition = :storage, storage_temperature = :temperature, updated_at = now(),
                    updated_by = supplier_id
                WHERE id = :id
                """, new MapSqlParameterSource("id", id).addValue("grade", gradeId, Types.BIGINT)
                .addValue("type", packagingType, Types.VARCHAR).addValue("spec", packagingSpec, Types.VARCHAR)
                .addValue("storage", storageCondition, Types.VARCHAR).addValue("temperature", storageTemperature, Types.VARCHAR));
    }

    public void setMinimumOrder(UUID id, BigDecimal moq) {
        jdbc.update("UPDATE supply_lot SET minimum_order_quantity = :moq, updated_at = now(), updated_by = supplier_id WHERE id = :id",
                new MapSqlParameterSource("id", id).addValue("moq", moq, Types.NUMERIC));
    }

    public void setAccuracy(UUID id, String userId) {
        jdbc.update("UPDATE supply_lot SET accuracy_confirmed_at = CASE WHEN CAST(:by AS varchar) IS NULL THEN NULL ELSE now() END, "
                        + "accuracy_confirmed_by = :by, updated_at = now() WHERE id = :id",
                new MapSqlParameterSource("id", id).addValue("by", userId, Types.VARCHAR));
    }

    public void setOverPlanReason(UUID id, String reason) {
        jdbc.update("UPDATE supply_lot SET over_plan_reason = :reason, updated_at = now(), updated_by = supplier_id WHERE id = :id",
                new MapSqlParameterSource("id", id).addValue("reason", reason, Types.VARCHAR));
    }

    /** Counters, total and status together, so they never disagree (SRD02-NFR-03). */
    public void saveCounters(UUID id, BigDecimal available, BigDecimal reserved, BigDecimal inTransaction, String status,
                             boolean transactionsCompleted) {
        jdbc.update("""
                UPDATE supply_lot SET total_quantity = :available + :reserved + :inTransaction,
                    available_quantity = :available, reserved_quantity = :reserved,
                    in_transaction_quantity = :inTransaction, status = :status,
                    is_transactions_completed = :completed, updated_at = now()
                WHERE id = :id
                """, new MapSqlParameterSource("id", id).addValue("available", available).addValue("reserved", reserved)
                .addValue("inTransaction", inTransaction).addValue("status", status).addValue("completed", transactionsCompleted));
    }

    public void setStatus(UUID id, String status) {
        jdbc.update("UPDATE supply_lot SET status = :status, updated_at = now() WHERE id = :id",
                new MapSqlParameterSource("id", id).addValue("status", status));
    }

    public void markPublished(UUID id, String status, int version) {
        jdbc.update("UPDATE supply_lot SET status = :status, published_at = now(), current_version = :version, "
                        + "updated_at = now() WHERE id = :id",
                new MapSqlParameterSource("id", id).addValue("status", status).addValue("version", version));
    }

    public void setVersion(UUID id, int version) {
        jdbc.update("UPDATE supply_lot SET current_version = :version, updated_at = now() WHERE id = :id",
                new MapSqlParameterSource("id", id).addValue("version", version));
    }

    public void cancel(UUID id, String reason) {
        jdbc.update("UPDATE supply_lot SET status = 'CANCELLED', cancelled_at = now(), cancel_reason = :reason, "
                + "updated_at = now() WHERE id = :id", new MapSqlParameterSource("id", id).addValue("reason", reason, Types.VARCHAR));
    }

    /** Cancels the plan's draft lots with it (SRD02-FR-13). */
    public int cancelDrafts(UUID planId, String reason) {
        return jdbc.update("UPDATE supply_lot SET status = 'CANCELLED', cancelled_at = now(), cancel_reason = :reason, "
                        + "updated_at = now() WHERE production_plan_id = :plan AND status = 'DRAFT'",
                new MapSqlParameterSource("plan", planId).addValue("reason", reason));
    }

    /** Total in kg of a plan's lots that count against its expected quantity (D12): not cancelled or expired. */
    public BigDecimal declaredKg(UUID planId, UUID excludeLotId) {
        BigDecimal value = jdbc.queryForObject("""
                SELECT COALESCE(SUM(l.total_quantity * u.conversion_factor), 0)
                FROM supply_lot l JOIN measurement_unit u ON u.id = l.quantity_unit_id
                WHERE l.production_plan_id = :plan AND l.status NOT IN ('CANCELLED', 'EXPIRED')
                  AND (CAST(:exclude AS uuid) IS NULL OR l.id <> CAST(:exclude AS uuid))
                """, new MapSqlParameterSource("plan", planId)
                .addValue("exclude", excludeLotId == null ? null : excludeLotId.toString(), Types.VARCHAR), BigDecimal.class);
        return value == null ? BigDecimal.ZERO : value;
    }

    // ── Quality and standards ─────────────────────────────────────────────

    /** Every attribute of the lot's crop with the declared value, if any. */
    public List<QualityRow> quality(UUID lotId, long productId) {
        return jdbc.query("""
                SELECT a.id, a.name, a.value_type, mu.symbol, a.is_required, q.value, q.declaration_type
                FROM quality_attribute a
                LEFT JOIN measurement_unit mu ON mu.id = a.unit_id
                LEFT JOIN supply_lot_quality q ON q.quality_attribute_id = a.id AND q.supply_lot_id = :lot
                WHERE a.product_id = :product ORDER BY a.id
                """, new MapSqlParameterSource("lot", lotId).addValue("product", productId),
                (rs, i) -> new QualityRow(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getBoolean(5),
                        rs.getString(6), rs.getString(7)));
    }

    public void replaceQuality(UUID lotId, Map<Long, String> values) {
        MapSqlParameterSource lot = new MapSqlParameterSource("lot", lotId);
        jdbc.update("DELETE FROM supply_lot_quality WHERE supply_lot_id = :lot", lot);
        values.forEach((attributeId, value) -> jdbc.update(
                "INSERT INTO supply_lot_quality (supply_lot_id, quality_attribute_id, value, created_by, updated_by) "
                        + "SELECT :lot, :attribute, :value, l.supplier_id, l.supplier_id FROM supply_lot l WHERE l.id = :lot",
                new MapSqlParameterSource("lot", lotId).addValue("attribute", attributeId).addValue("value", value)));
    }

    public List<StandardRow> standards(UUID lotId) {
        return jdbc.query("""
                SELECT ls.id, ls.quality_standard_id, qs.code, qs.name, ls.other_name, ls.certificate_evidence_id
                FROM supply_lot_standard ls LEFT JOIN quality_standard qs ON qs.id = ls.quality_standard_id
                WHERE ls.supply_lot_id = :lot ORDER BY qs.id NULLS LAST, ls.other_name
                """, new MapSqlParameterSource("lot", lotId), (rs, i) -> new StandardRow(rs.getObject(1, UUID.class),
                (Long) rs.getObject(2), rs.getString(3), rs.getString(4), rs.getString(5), rs.getObject(6, UUID.class)));
    }

    public record StandardInsert(Long standardId, String otherName, UUID certificateEvidenceId) {
    }

    public void replaceStandards(UUID lotId, List<StandardInsert> standards) {
        jdbc.update("DELETE FROM supply_lot_standard WHERE supply_lot_id = :lot", new MapSqlParameterSource("lot", lotId));
        for (StandardInsert s : standards) {
            jdbc.update("INSERT INTO supply_lot_standard (supply_lot_id, quality_standard_id, other_name, certificate_evidence_id, "
                            + "created_by, updated_by) SELECT :lot, :standard, :other, :certificate, l.supplier_id, l.supplier_id "
                            + "FROM supply_lot l WHERE l.id = :lot",
                    new MapSqlParameterSource("lot", lotId).addValue("standard", s.standardId(), Types.BIGINT)
                            .addValue("other", s.otherName(), Types.VARCHAR).addValue("certificate", s.certificateEvidenceId()));
        }
    }

    // ── Evidence ──────────────────────────────────────────────────────────

    public List<EvidenceRow> evidence(UUID lotId) {
        return jdbc.query("SELECT * FROM supply_lot_evidence WHERE supply_lot_id = :lot ORDER BY uploaded_at, id",
                new MapSqlParameterSource("lot", lotId), SupplyLotRepository::evidenceRow);
    }

    public Optional<EvidenceRow> evidence(UUID lotId, UUID evidenceId) {
        return jdbc.query("SELECT * FROM supply_lot_evidence WHERE supply_lot_id = :lot AND id = :id",
                new MapSqlParameterSource("lot", lotId).addValue("id", evidenceId), SupplyLotRepository::evidenceRow).stream().findFirst();
    }

    public UUID insertEvidence(UUID lotId, String type, String fileName, String fileKey, String contentType, long size,
                               String description, String userId) {
        return jdbc.queryForObject("""
                INSERT INTO supply_lot_evidence (supply_lot_id, type, file_name, file_url, content_type, size_bytes,
                    description, uploaded_by, created_by, updated_by)
                VALUES (:lot, :type, :name, :url, :contentType, :size, :description, :by, :by, :by) RETURNING id
                """, new MapSqlParameterSource("lot", lotId).addValue("type", type).addValue("name", fileName)
                .addValue("url", fileKey).addValue("contentType", contentType).addValue("size", size)
                .addValue("description", description, Types.VARCHAR).addValue("by", userId), UUID.class);
    }

    public void deleteEvidence(UUID lotId, UUID evidenceId) {
        MapSqlParameterSource params = new MapSqlParameterSource("lot", lotId).addValue("id", evidenceId);
        jdbc.update("UPDATE supply_lot_standard SET certificate_evidence_id = NULL, updated_at = now() WHERE supply_lot_id = :lot AND certificate_evidence_id = :id", params);
        jdbc.update("DELETE FROM supply_lot_evidence WHERE supply_lot_id = :lot AND id = :id AND first_version IS NULL", params);
    }

    /** Files from now on belong to a published version and stay (SRD02-NFR-05). */
    public void sealEvidence(UUID lotId, int version) {
        jdbc.update("UPDATE supply_lot_evidence SET first_version = :version, updated_at = now() WHERE supply_lot_id = :lot AND first_version IS NULL",
                new MapSqlParameterSource("lot", lotId).addValue("version", version));
    }

    // ── Terms ─────────────────────────────────────────────────────────────

    public Optional<TermsRow> terms(UUID lotId) {
        return jdbc.query("""
                SELECT t.*, c.code AS currency_code, pu.code AS price_unit_code, z.code AS zone_code, z.name AS zone_name
                FROM supply_lot_terms t
                LEFT JOIN measurement_unit c ON c.id = t.currency_unit_id
                LEFT JOIN measurement_unit pu ON pu.id = t.price_unit_id
                LEFT JOIN delivery_zone z ON z.id = t.delivery_zone_id
                WHERE t.supply_lot_id = :lot
                """, new MapSqlParameterSource("lot", lotId), (rs, i) -> new TermsRow(rs.getBigDecimal("asking_price"),
                rs.getString("currency_code"), rs.getString("price_unit_code"), rs.getString("price_note"),
                rs.getString("delivery_province"), rs.getString("delivery_ward"), rs.getString("delivery_address"),
                rs.getString("delivery_location_source"), rs.getString("delivery_place_ref"), rs.getBigDecimal("delivery_latitude"),
                rs.getBigDecimal("delivery_longitude"), (Long) rs.getObject("delivery_zone_id"), rs.getString("zone_code"),
                rs.getString("zone_name"), rs.getString("delivery_method"), rs.getString("transport_conditions"),
                rs.getString("transit_storage_conditions"), rs.getBoolean("is_partial_supply_allowed"), date(rs, "offer_expiry_date"),
                rs.getString("description"))).stream().findFirst();
    }

    public void saveTerms(UUID lotId, LotTerms t, Long currencyId, Long priceUnitId, Long zoneId) {
        jdbc.update("""
                INSERT INTO supply_lot_terms (supply_lot_id, asking_price, currency_unit_id, price_unit_id, price_note,
                    delivery_province, delivery_ward, delivery_address, delivery_location_source, delivery_place_ref,
                    delivery_latitude, delivery_longitude, delivery_zone_id, delivery_method, transport_conditions,
                    transit_storage_conditions, is_partial_supply_allowed, offer_expiry_date, description,
                    created_by, updated_by)
                SELECT :lot, :price, :currency, :priceUnit, :priceNote, :province, :ward, :address, :source, :placeRef,
                    :lat, :lng, :zone, :method, :transport, :transit, :partial, :validUntil, :description,
                    l.supplier_id, l.supplier_id
                FROM supply_lot l WHERE l.id = :lot
                ON CONFLICT (supply_lot_id) DO UPDATE SET asking_price = EXCLUDED.asking_price,
                    currency_unit_id = EXCLUDED.currency_unit_id, price_unit_id = EXCLUDED.price_unit_id,
                    price_note = EXCLUDED.price_note, delivery_province = EXCLUDED.delivery_province,
                    delivery_ward = EXCLUDED.delivery_ward, delivery_address = EXCLUDED.delivery_address,
                    delivery_location_source = EXCLUDED.delivery_location_source,
                    delivery_place_ref = EXCLUDED.delivery_place_ref, delivery_latitude = EXCLUDED.delivery_latitude,
                    delivery_longitude = EXCLUDED.delivery_longitude, delivery_zone_id = EXCLUDED.delivery_zone_id,
                    delivery_method = EXCLUDED.delivery_method, transport_conditions = EXCLUDED.transport_conditions,
                    transit_storage_conditions = EXCLUDED.transit_storage_conditions,
                    is_partial_supply_allowed = EXCLUDED.is_partial_supply_allowed,
                    offer_expiry_date = EXCLUDED.offer_expiry_date, description = EXCLUDED.description,
                    updated_at = now(), updated_by = EXCLUDED.updated_by
                """, new MapSqlParameterSource("lot", lotId)
                .addValue("price", t.askingPrice(), Types.NUMERIC)
                .addValue("currency", currencyId, Types.BIGINT)
                .addValue("priceUnit", priceUnitId, Types.BIGINT)
                .addValue("priceNote", t.priceNote(), Types.VARCHAR)
                .addValue("province", t.deliveryProvince(), Types.VARCHAR)
                .addValue("ward", t.deliveryWard(), Types.VARCHAR)
                .addValue("address", t.deliveryAddress(), Types.VARCHAR)
                .addValue("source", t.deliveryLocationSource(), Types.VARCHAR)
                .addValue("placeRef", t.deliveryPlaceRef(), Types.VARCHAR)
                .addValue("lat", t.deliveryLatitude(), Types.NUMERIC)
                .addValue("lng", t.deliveryLongitude(), Types.NUMERIC)
                .addValue("zone", zoneId, Types.BIGINT)
                .addValue("method", t.deliveryMethod(), Types.VARCHAR)
                .addValue("transport", t.transportConditions(), Types.VARCHAR)
                .addValue("transit", t.transitStorageConditions(), Types.VARCHAR)
                .addValue("partial", t.partialSupplyAllowed() == null || t.partialSupplyAllowed())
                .addValue("validUntil", t.offerValidUntil() == null ? null : Date.valueOf(t.offerValidUntil()), Types.DATE)
                .addValue("description", t.termsDescription(), Types.VARCHAR));
    }

    // ── Versions and quantity events ──────────────────────────────────────

    public void insertVersion(UUID lotId, int number, String snapshotJson, String reason, String userId) {
        jdbc.update("INSERT INTO supply_lot_version (supply_lot_id, version_no, snapshot, change_reason, created_by) "
                        + "VALUES (:lot, :number, CAST(:snapshot AS jsonb), :reason, :by)",
                new MapSqlParameterSource("lot", lotId).addValue("number", number).addValue("snapshot", snapshotJson)
                        .addValue("reason", reason, Types.VARCHAR).addValue("by", userId));
    }

    public List<VersionRow> versions(UUID lotId) {
        return jdbc.query("SELECT v.version_no, v.snapshot::text, v.change_reason, v.created_by, " + ReviewSql.name("u")
                        + " AS name, v.created_at FROM supply_lot_version v LEFT JOIN app_user u ON u.id = v.created_by "
                        + "WHERE v.supply_lot_id = :lot ORDER BY v.version_no DESC",
                new MapSqlParameterSource("lot", lotId), (rs, i) -> new VersionRow(rs.getInt(1), rs.getString(2), rs.getString(3),
                        rs.getString(4), rs.getString(5), ReviewSql.instant(rs, "created_at")));
    }

    public void insertQuantityEvent(UUID lotId, String operation, BigDecimal quantity, String sourceType, String sourceRef,
                                    BigDecimal available, BigDecimal reserved, BigDecimal inTransaction, String status,
                                    String actor) {
        jdbc.update("""
                INSERT INTO supply_lot_quantity_event (supply_lot_id, operation, quantity, source_type, source_ref,
                    available_after, reserved_after, in_transaction_after, status_after, performed_by, created_by)
                VALUES (:lot, :operation, :quantity, :sourceType, :sourceRef, :available, :reserved, :inTransaction, :status,
                    :actor, :actor)
                """, new MapSqlParameterSource("lot", lotId).addValue("operation", operation).addValue("quantity", quantity)
                .addValue("sourceType", sourceType, Types.VARCHAR).addValue("sourceRef", sourceRef, Types.VARCHAR)
                .addValue("available", available).addValue("reserved", reserved).addValue("inTransaction", inTransaction)
                .addValue("status", status).addValue("actor", actor));
    }

    public List<QuantityEventRow> quantityEvents(UUID lotId) {
        return jdbc.query("SELECT * FROM supply_lot_quantity_event WHERE supply_lot_id = :lot ORDER BY id DESC",
                new MapSqlParameterSource("lot", lotId), (rs, i) -> new QuantityEventRow(rs.getLong("id"), rs.getString("operation"),
                        rs.getBigDecimal("quantity"), rs.getString("source_type"), rs.getString("source_ref"),
                        rs.getBigDecimal("available_after"), rs.getBigDecimal("reserved_after"),
                        rs.getBigDecimal("in_transaction_after"), rs.getString("status_after"), ReviewSql.instant(rs, "created_at")));
    }

    // ── Mapping ───────────────────────────────────────────────────────────

    private static MapSqlParameterSource basics(LotBasics b, long unitId) {
        return new MapSqlParameterSource()
                .addValue("name", b.lotName(), Types.VARCHAR)
                .addValue("description", b.description(), Types.VARCHAR)
                .addValue("info", b.additionalInfo(), Types.VARCHAR)
                .addValue("supply", b.additionalSupply(), Types.VARCHAR)
                .addValue("harvest", sqlDate(b.harvestDate()), Types.DATE)
                .addValue("expected", sqlDate(b.expectedHarvestDate()), Types.DATE)
                .addValue("from", sqlDate(b.availableFrom()), Types.DATE)
                .addValue("until", sqlDate(b.availableUntil()), Types.DATE)
                .addValue("total", b.totalQuantity())
                .addValue("unit", unitId);
    }

    private static Date sqlDate(LocalDate value) {
        return value == null ? null : Date.valueOf(value);
    }

    static LotRow row(ResultSet rs, int i) throws SQLException {
        Timestamp confirmed = rs.getTimestamp("accuracy_confirmed_at");
        return new LotRow(rs.getObject("id", UUID.class), rs.getString("code"), rs.getObject("production_plan_id", UUID.class),
                rs.getString("supplier_id"), rs.getObject("production_area_id", UUID.class), rs.getLong("product_id"),
                rs.getLong("variety_id"), rs.getString("name"), rs.getString("description"), rs.getString("additional_info"),
                rs.getString("additional_supply"), date(rs, "harvest_date"), date(rs, "expected_harvest_date"),
                date(rs, "available_from"), date(rs, "available_to"), rs.getBigDecimal("total_quantity"),
                rs.getBigDecimal("available_quantity"), rs.getBigDecimal("reserved_quantity"),
                rs.getBigDecimal("in_transaction_quantity"), rs.getString("unit_code"), rs.getBigDecimal("conversion_factor"),
                rs.getBigDecimal("minimum_order_quantity"), (Long) rs.getObject("quality_grade_id"), rs.getString("grade_code"),
                rs.getString("grade_name"), (Integer) rs.getObject("grade_rank"), rs.getString("packaging_type"),
                rs.getString("packaging_spec"), rs.getString("storage_condition"), rs.getString("storage_temperature"),
                confirmed == null ? null : confirmed.toInstant(), rs.getString("over_plan_reason"), rs.getString("status"),
                rs.getBoolean("is_transactions_completed"), rs.getInt("current_version"), ReviewSql.instant(rs, "published_at"),
                ReviewSql.instant(rs, "cancelled_at"), rs.getString("cancel_reason"), ReviewSql.instant(rs, "created_at"),
                ReviewSql.instant(rs, "updated_at"), rs.getString("product_name"), rs.getString("product_name_vi"),
                rs.getString("variety_name"), rs.getString("plan_code"), rs.getString("plan_status"), rs.getString("season"),
                rs.getInt("year"), date(rs, "period_from"), date(rs, "period_to"),
                rs.getString("cultivation_method"), rs.getBigDecimal("plan_expected"), rs.getString("plan_unit_code"),
                rs.getBigDecimal("plan_unit_factor"), rs.getString("area_code"), rs.getString("area_name"),
                rs.getString("province"), rs.getString("ward"), rs.getString("detail_address"),
                rs.getBigDecimal("area_latitude"), rs.getBigDecimal("area_longitude"), rs.getString("area_status"),
                rs.getString("puc"), rs.getBoolean("is_puc_verified"), rs.getString("supplier_status"), rs.getString("supplier_name"));
    }

    private static EvidenceRow evidenceRow(ResultSet rs, int i) throws SQLException {
        return new EvidenceRow(rs.getObject("id", UUID.class), rs.getObject("supply_lot_id", UUID.class), rs.getString("type"),
                rs.getString("file_name"), rs.getString("file_url"), rs.getString("content_type"), rs.getLong("size_bytes"),
                rs.getString("description"), ReviewSql.instant(rs, "uploaded_at"), (Integer) rs.getObject("first_version"));
    }
}

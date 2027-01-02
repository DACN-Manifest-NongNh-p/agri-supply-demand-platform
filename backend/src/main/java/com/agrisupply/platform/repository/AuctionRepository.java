package com.agrisupply.platform.repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** Supplier-led auctions (SRD03 B3.2): auction, bid, bid_history and auction_allocation. */
@Repository
public class AuctionRepository {

    public record AuctionRow(UUID id, String code, UUID lotId, String supplierId, String supplierName, String name,
                             String description, BigDecimal startingPrice, BigDecimal quantity, BigDecimal minimumBidQuantity,
                             Instant startAt, Instant endAt, Instant endedAt, String endReason, String deliveryLocation,
                             String deliveryTerms, String additionalConditions, String status, String cancelReason,
                             Instant publishedAt, Instant createdAt, String lotCode, String productName, String varietyName,
                             String grade, String province, int bidders, BigDecimal confirmed, BigDecimal highestPrice, boolean originChecked) {
    }

    public record AuctionFields(UUID lotId, String name, String description, BigDecimal startingPrice, long currencyId,
                                long priceUnitId, BigDecimal quantity, BigDecimal minimumBidQuantity, Instant startAt,
                                Instant endAt, String deliveryLocation, String deliveryTerms, String additionalConditions) {
    }

    public record BidRow(UUID id, UUID auctionId, String auctionCode, String buyerId, String buyerName, BigDecimal price,
                         BigDecimal quantity, String deliveryPreference, String conditions, String status, Instant submittedAt,
                         Instant updatedAt) {
    }

    public record BidChangeRow(UUID bidId, int no, BigDecimal oldPrice, BigDecimal oldQuantity, Instant changedAt) {
    }

    public record AllocationRow(UUID id, UUID bidId, UUID auctionId, String auctionCode, String buyerId, String buyerName,
                                BigDecimal quantity, BigDecimal price, String status, Instant due, Instant confirmedAt,
                                Instant createdAt, Instant updatedAt, String transactionCode, String supplierId, UUID lotId) {
    }

    public record TransactionFields(UUID allocationId, String buyerId, String supplierId, UUID lotId, BigDecimal quantity,
                                    long unitId, BigDecimal price, long priceUnitId, long currencyId, String qualityTerms,
                                    String deliveryTerms, String additionalTerms, Instant supplierConfirmedAt) {
    }

    private static final String AUCTION = """
            SELECT a.*, s.legal_name AS supplier_name, l.code AS lot_code, p.name AS product_name, v.name AS variety_name,
                   g.code AS grade_code, ar.province,
                   (SELECT COUNT(DISTINCT b.buyer_id) FROM bid b WHERE b.auction_id = a.id AND b.status <> 'WITHDRAWN') AS bidders,
                   (SELECT COALESCE(SUM(x.allocated_quantity), 0) FROM auction_allocation x
                     WHERE x.auction_id = a.id AND x.status = 'CONFIRMED') AS confirmed,
                   (SELECT MAX(b.price) FROM bid b WHERE b.auction_id = a.id AND b.status <> 'WITHDRAWN') AS highest_price,
                   ar.status = 'VERIFIED' AS origin_checked
            FROM auction a
            JOIN supplier s ON s.id = a.supplier_id
            JOIN supply_lot l ON l.id = a.supply_lot_id
            JOIN product p ON p.id = l.product_id
            JOIN variety v ON v.id = l.variety_id
            LEFT JOIN quality_grade g ON g.id = l.quality_grade_id
            JOIN production_area ar ON ar.id = l.production_area_id
            """;

    private static final String BID = """
            SELECT b.*, a.code AS auction_code, COALESCE(bb.business_name, %s) AS buyer_name
            FROM bid b
            JOIN auction a ON a.id = b.auction_id
            JOIN buyer bb ON bb.id = b.buyer_id
            JOIN app_user bu ON bu.id = b.buyer_id
            """.formatted(ReviewSql.name("bu"));

    private static final String ALLOCATION = """
            SELECT x.*, a.code AS auction_code, a.supplier_id, a.supply_lot_id, b.price AS bid_price,
                   COALESCE(bb.business_name, %s) AS buyer_name, t.code AS transaction_code
            FROM auction_allocation x
            JOIN auction a ON a.id = x.auction_id
            JOIN bid b ON b.id = x.bid_id
            JOIN buyer bb ON bb.id = x.buyer_id
            JOIN app_user bu ON bu.id = x.buyer_id
            LEFT JOIN trade_transaction t ON t.auction_allocation_id = x.id
            """.formatted(ReviewSql.name("bu"));

    private final NamedParameterJdbcTemplate jdbc;

    public AuctionRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Long> unitId(String code) {
        return jdbc.queryForList("SELECT id FROM measurement_unit WHERE code = :code", new MapSqlParameterSource("code", code), Long.class)
                .stream().findFirst();
    }

    // ── Auctions ───────────────────────────────────────────────────────────

    public List<AuctionRow> auctionsOfSupplier(String supplierId) {
        return jdbc.query(AUCTION + "WHERE a.supplier_id = :supplier ORDER BY a.created_at DESC",
                new MapSqlParameterSource("supplier", supplierId), AuctionRepository::auction);
    }

    /** Open and upcoming auctions, and every auction the buyer has bid on. */
    public List<AuctionRow> auctionsForBuyer(String buyerId) {
        return jdbc.query(AUCTION + """
                WHERE a.status IN ('SCHEDULED', 'ACTIVE')
                   OR EXISTS (SELECT 1 FROM bid b WHERE b.auction_id = a.id AND b.buyer_id = :buyer)
                ORDER BY a.end_at
                """, new MapSqlParameterSource("buyer", buyerId), AuctionRepository::auction);
    }

    public Optional<AuctionRow> auction(String code) {
        return jdbc.query(AUCTION + "WHERE a.code = :code", new MapSqlParameterSource("code", code), AuctionRepository::auction)
                .stream().findFirst();
    }

    public Optional<AuctionRow> auctionForUpdate(String code) {
        return jdbc.query(AUCTION + "WHERE a.code = :code FOR UPDATE OF a", new MapSqlParameterSource("code", code),
                AuctionRepository::auction).stream().findFirst();
    }

    public String insertAuction(String supplierId, AuctionFields f) {
        return jdbc.queryForObject("""
                INSERT INTO auction (code, supply_lot_id, supplier_id, name, description, starting_price, currency_unit_id,
                    price_unit_id, quantity, minimum_bid_quantity, start_at, end_at, delivery_location, delivery_terms,
                    additional_conditions, status, created_by, updated_by)
                VALUES (farmora_code('AU', 'auction_code_seq'), :lot, :supplier, :name, :description, :price, :currency,
                    :priceUnit, :quantity, :minimum, :start, :end, :location, :terms, :conditions, 'DRAFT', :supplier, :supplier)
                RETURNING code
                """, fields(f).addValue("supplier", supplierId), String.class);
    }

    public void updateAuction(UUID id, AuctionFields f, String by) {
        jdbc.update("""
                UPDATE auction SET supply_lot_id = :lot, name = :name, description = :description, starting_price = :price,
                    currency_unit_id = :currency, price_unit_id = :priceUnit, quantity = :quantity,
                    minimum_bid_quantity = :minimum, start_at = :start, end_at = :end, delivery_location = :location,
                    delivery_terms = :terms, additional_conditions = :conditions, updated_at = now(), updated_by = :by
                WHERE id = :id
                """, fields(f).addValue("id", id).addValue("by", by));
    }

    public void deleteDraft(UUID id) {
        jdbc.update("DELETE FROM auction WHERE id = :id AND status = 'DRAFT'", new MapSqlParameterSource("id", id));
    }

    public void publish(UUID id, String status, String by) {
        jdbc.update("UPDATE auction SET status = :status, published_at = now(), updated_at = now(), updated_by = :by WHERE id = :id",
                new MapSqlParameterSource("id", id).addValue("status", status).addValue("by", by));
    }

    public void setStatus(UUID id, String status, String by) {
        jdbc.update("UPDATE auction SET status = :status, updated_at = now(), updated_by = :by WHERE id = :id",
                new MapSqlParameterSource("id", id).addValue("status", status).addValue("by", by));
    }

    public void end(UUID id, String reason, String by) {
        jdbc.update("""
                UPDATE auction SET status = 'ENDED', ended_at = now(), end_reason = :reason, ended_by = :by, updated_at = now(),
                    updated_by = :by
                WHERE id = :id
                """, new MapSqlParameterSource("id", id).addValue("reason", reason).addValue("by", by, Types.VARCHAR));
    }

    public void cancel(UUID id, String reason, String by) {
        jdbc.update("""
                UPDATE auction SET status = 'CANCELLED', cancel_reason = :reason, updated_at = now(), updated_by = :by
                WHERE id = :id
                """, new MapSqlParameterSource("id", id).addValue("reason", reason).addValue("by", by));
    }

    public List<String> dueToOpen(Instant now) {
        return jdbc.queryForList("SELECT code FROM auction WHERE status = 'SCHEDULED' AND start_at <= :now ORDER BY start_at",
                new MapSqlParameterSource("now", Timestamp.from(now)), String.class);
    }

    public List<String> dueToEnd(Instant now) {
        return jdbc.queryForList("SELECT code FROM auction WHERE status = 'ACTIVE' AND end_at <= :now ORDER BY end_at",
                new MapSqlParameterSource("now", Timestamp.from(now)), String.class);
    }

    /** Live (SCHEDULED or ACTIVE) auctions on a lot, whose quantity and dates are then locked. */
    public int openOnLot(UUID lotId) {
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM auction WHERE supply_lot_id = :lot AND status IN ('SCHEDULED', 'ACTIVE')",
                new MapSqlParameterSource("lot", lotId), Integer.class);
        return count == null ? 0 : count;
    }

    // ── Bids ───────────────────────────────────────────────────────────────

    public List<BidRow> bidsOfAuction(UUID auctionId) {
        return jdbc.query(BID + "WHERE b.auction_id = :auction ORDER BY b.price DESC, b.submitted_at",
                new MapSqlParameterSource("auction", auctionId), AuctionRepository::bid);
    }

    public List<BidRow> bidsOfSupplier(String supplierId) {
        return jdbc.query(BID + "WHERE a.supplier_id = :supplier ORDER BY b.submitted_at DESC",
                new MapSqlParameterSource("supplier", supplierId), AuctionRepository::bid);
    }

    public List<BidRow> bidsOfBuyer(String buyerId) {
        return jdbc.query(BID + "WHERE b.buyer_id = :buyer ORDER BY b.submitted_at DESC",
                new MapSqlParameterSource("buyer", buyerId), AuctionRepository::bid);
    }

    public Optional<BidRow> bidForUpdate(UUID id) {
        return jdbc.query(BID + "WHERE b.id = :id FOR UPDATE OF b", new MapSqlParameterSource("id", id), AuctionRepository::bid)
                .stream().findFirst();
    }

    /** The buyer's bid that is not withdrawn (one per buyer and auction, B3.2.3-E3). */
    public Optional<BidRow> liveBidForUpdate(UUID auctionId, String buyerId) {
        return jdbc.query(BID + """
                WHERE b.auction_id = :auction AND b.buyer_id = :buyer AND b.status <> 'WITHDRAWN'
                ORDER BY b.created_at DESC LIMIT 1 FOR UPDATE OF b
                """, new MapSqlParameterSource("auction", auctionId).addValue("buyer", buyerId), AuctionRepository::bid)
                .stream().findFirst();
    }

    public void insertBid(UUID auctionId, String buyerId, BigDecimal price, BigDecimal quantity, String preference, String conditions) {
        jdbc.update("""
                INSERT INTO bid (auction_id, buyer_id, price, quantity, delivery_preference, additional_conditions, status,
                    submitted_at, created_by, updated_by)
                VALUES (:auction, :buyer, :price, :quantity, :preference, :conditions, 'SUBMITTED', now(), :buyer, :buyer)
                """, new MapSqlParameterSource("auction", auctionId).addValue("buyer", buyerId).addValue("price", price)
                .addValue("quantity", quantity).addValue("preference", preference, Types.VARCHAR)
                .addValue("conditions", conditions, Types.VARCHAR));
    }

    /** Keeps the previous price and quantity in bid_history, then updates the bid. */
    public void updateBid(BidRow old, BigDecimal price, BigDecimal quantity, String preference, String conditions, String by) {
        MapSqlParameterSource params = new MapSqlParameterSource("bid", old.id()).addValue("price", old.price())
                .addValue("quantity", old.quantity()).addValue("by", by);
        jdbc.update("""
                INSERT INTO bid_history (bid_id, no, old_price, old_quantity, changed_at, created_by)
                VALUES (:bid, (SELECT COALESCE(MAX(no), 0) + 1 FROM bid_history WHERE bid_id = :bid), :price, :quantity, now(), :by)
                """, params);
        jdbc.update("""
                UPDATE bid SET price = :price, quantity = :quantity, delivery_preference = :preference,
                    additional_conditions = :conditions, updated_at = now(), updated_by = :by
                WHERE id = :bid
                """, new MapSqlParameterSource("bid", old.id()).addValue("price", price).addValue("quantity", quantity)
                .addValue("preference", preference, Types.VARCHAR).addValue("conditions", conditions, Types.VARCHAR)
                .addValue("by", by));
    }

    public void setBidStatus(UUID id, String status, String by) {
        jdbc.update("UPDATE bid SET status = :status, updated_at = now(), updated_by = :by WHERE id = :id",
                new MapSqlParameterSource("id", id).addValue("status", status).addValue("by", by, Types.VARCHAR));
    }

    /** Turns every SUBMITTED bid of the auction into REJECTED; returns the buyers concerned. */
    public List<String> rejectSubmitted(UUID auctionId, String by) {
        return jdbc.queryForList("""
                UPDATE bid SET status = 'REJECTED', updated_at = now(), updated_by = :by
                WHERE auction_id = :auction AND status = 'SUBMITTED'
                RETURNING buyer_id
                """, new MapSqlParameterSource("auction", auctionId).addValue("by", by, Types.VARCHAR), String.class);
    }

    public List<BidChangeRow> bidChanges(List<UUID> bidIds) {
        if (bidIds.isEmpty()) {
            return List.of();
        }
        return jdbc.query("SELECT * FROM bid_history WHERE bid_id IN (:ids) ORDER BY no", new MapSqlParameterSource("ids", bidIds),
                (rs, i) -> new BidChangeRow(rs.getObject("bid_id", UUID.class), rs.getInt("no"), rs.getBigDecimal("old_price"),
                        rs.getBigDecimal("old_quantity"), ReviewSql.instant(rs, "changed_at")));
    }

    // ── Allocations ────────────────────────────────────────────────────────

    public List<AllocationRow> allocationsOfAuction(UUID auctionId) {
        return jdbc.query(ALLOCATION + "WHERE x.auction_id = :auction ORDER BY x.created_at",
                new MapSqlParameterSource("auction", auctionId), AuctionRepository::allocation);
    }

    public List<AllocationRow> allocationsOfSupplier(String supplierId) {
        return jdbc.query(ALLOCATION + "WHERE a.supplier_id = :supplier ORDER BY x.created_at DESC",
                new MapSqlParameterSource("supplier", supplierId), AuctionRepository::allocation);
    }

    public List<AllocationRow> allocationsOfBuyer(String buyerId) {
        return jdbc.query(ALLOCATION + "WHERE x.buyer_id = :buyer ORDER BY x.created_at DESC",
                new MapSqlParameterSource("buyer", buyerId), AuctionRepository::allocation);
    }

    public Optional<AllocationRow> allocationForUpdate(UUID id) {
        return jdbc.query(ALLOCATION + "WHERE x.id = :id FOR UPDATE OF x", new MapSqlParameterSource("id", id),
                AuctionRepository::allocation).stream().findFirst();
    }

    public void insertAllocation(UUID bidId, UUID auctionId, String buyerId, BigDecimal quantity, BigDecimal price, Instant due,
                                 String by) {
        jdbc.update("""
                INSERT INTO auction_allocation (bid_id, auction_id, buyer_id, allocated_quantity, accepted_price, status,
                    confirmation_due_at, created_by, updated_by)
                VALUES (:bid, :auction, :buyer, :quantity, :price, 'PENDING_CONFIRMATION', :due, :by, :by)
                """, new MapSqlParameterSource("bid", bidId).addValue("auction", auctionId).addValue("buyer", buyerId)
                .addValue("quantity", quantity).addValue("price", price).addValue("due", Timestamp.from(due)).addValue("by", by));
    }

    public void answerAllocation(UUID id, String status, String by) {
        jdbc.update("""
                UPDATE auction_allocation SET status = :status,
                    confirmed_at = CASE WHEN :status = 'CONFIRMED' THEN now() ELSE confirmed_at END,
                    updated_at = now(), updated_by = :by
                WHERE id = :id
                """, new MapSqlParameterSource("id", id).addValue("status", status).addValue("by", by, Types.VARCHAR));
    }

    public List<UUID> lapsedAllocations(Instant now) {
        return jdbc.queryForList("""
                SELECT id FROM auction_allocation WHERE status = 'PENDING_CONFIRMATION' AND confirmation_due_at < :now
                """, new MapSqlParameterSource("now", Timestamp.from(now)), UUID.class);
    }

    public String insertTransaction(TransactionFields f, String by) {
        return jdbc.queryForObject("""
                INSERT INTO trade_transaction (code, source_mechanism, auction_allocation_id, buyer_id, supplier_id, supply_lot_id,
                    quantity, quantity_unit_id, agreed_price, price_unit_id, currency_unit_id, total_amount, quality_terms,
                    delivery_terms, additional_terms, buyer_confirmed_at, supplier_confirmed_at, status, confirmed_at,
                    created_by, updated_by)
                VALUES (farmora_code('TX', 'trade_transaction_code_seq'), 'SUPPLIER_LED_AUCTION', :allocation, :buyer, :supplier,
                    :lot, :quantity, :unit, :price, :priceUnit, :currency, :total, :quality, :delivery, :additional, now(),
                    :supplierAt, 'CONFIRMED', now(), :by, :by)
                RETURNING code
                """, new MapSqlParameterSource("allocation", f.allocationId()).addValue("buyer", f.buyerId())
                .addValue("supplier", f.supplierId()).addValue("lot", f.lotId()).addValue("quantity", f.quantity())
                .addValue("unit", f.unitId()).addValue("price", f.price()).addValue("priceUnit", f.priceUnitId())
                .addValue("currency", f.currencyId()).addValue("total", f.quantity().multiply(f.price()))
                .addValue("quality", f.qualityTerms(), Types.VARCHAR).addValue("delivery", f.deliveryTerms())
                .addValue("additional", f.additionalTerms(), Types.VARCHAR)
                .addValue("supplierAt", f.supplierConfirmedAt() == null ? null : Timestamp.from(f.supplierConfirmedAt()), Types.TIMESTAMP)
                .addValue("by", by), String.class);
    }

    // ── Mapping ────────────────────────────────────────────────────────────

    private static MapSqlParameterSource fields(AuctionFields f) {
        return new MapSqlParameterSource("lot", f.lotId()).addValue("name", f.name()).addValue("description", f.description(), Types.VARCHAR)
                .addValue("price", f.startingPrice()).addValue("currency", f.currencyId()).addValue("priceUnit", f.priceUnitId())
                .addValue("quantity", f.quantity()).addValue("minimum", f.minimumBidQuantity())
                .addValue("start", Timestamp.from(f.startAt())).addValue("end", Timestamp.from(f.endAt()))
                .addValue("location", f.deliveryLocation()).addValue("terms", f.deliveryTerms(), Types.VARCHAR)
                .addValue("conditions", f.additionalConditions(), Types.VARCHAR);
    }

    private static AuctionRow auction(ResultSet rs, int i) throws SQLException {
        return new AuctionRow(rs.getObject("id", UUID.class), rs.getString("code"), rs.getObject("supply_lot_id", UUID.class),
                rs.getString("supplier_id"), rs.getString("supplier_name"), rs.getString("name"), rs.getString("description"),
                rs.getBigDecimal("starting_price"), rs.getBigDecimal("quantity"), rs.getBigDecimal("minimum_bid_quantity"),
                ReviewSql.instant(rs, "start_at"), ReviewSql.instant(rs, "end_at"), ReviewSql.instant(rs, "ended_at"),
                rs.getString("end_reason"), rs.getString("delivery_location"), rs.getString("delivery_terms"),
                rs.getString("additional_conditions"), rs.getString("status"), rs.getString("cancel_reason"),
                ReviewSql.instant(rs, "published_at"), ReviewSql.instant(rs, "created_at"), rs.getString("lot_code"),
                rs.getString("product_name"), rs.getString("variety_name"), rs.getString("grade_code"), rs.getString("province"),
                rs.getInt("bidders"), rs.getBigDecimal("confirmed"), rs.getBigDecimal("highest_price"), rs.getBoolean("origin_checked"));
    }

    private static BidRow bid(ResultSet rs, int i) throws SQLException {
        return new BidRow(rs.getObject("id", UUID.class), rs.getObject("auction_id", UUID.class), rs.getString("auction_code"),
                rs.getString("buyer_id"), rs.getString("buyer_name"), rs.getBigDecimal("price"), rs.getBigDecimal("quantity"),
                rs.getString("delivery_preference"), rs.getString("additional_conditions"), rs.getString("status"),
                ReviewSql.instant(rs, "submitted_at"), ReviewSql.instant(rs, "updated_at"));
    }

    private static AllocationRow allocation(ResultSet rs, int i) throws SQLException {
        BigDecimal price = rs.getBigDecimal("accepted_price");
        return new AllocationRow(rs.getObject("id", UUID.class), rs.getObject("bid_id", UUID.class), rs.getObject("auction_id", UUID.class),
                rs.getString("auction_code"), rs.getString("buyer_id"), rs.getString("buyer_name"),
                rs.getBigDecimal("allocated_quantity"), price != null ? price : rs.getBigDecimal("bid_price"), rs.getString("status"),
                ReviewSql.instant(rs, "confirmation_due_at"), ReviewSql.instant(rs, "confirmed_at"),
                ReviewSql.instant(rs, "created_at"), ReviewSql.instant(rs, "updated_at"), rs.getString("transaction_code"),
                rs.getString("supplier_id"), rs.getObject("supply_lot_id", UUID.class));
    }
}

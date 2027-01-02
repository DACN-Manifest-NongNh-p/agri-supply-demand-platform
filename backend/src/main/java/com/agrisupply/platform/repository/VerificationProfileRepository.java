package com.agrisupply.platform.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import com.agrisupply.platform.dto.VerificationDtos.ProfileData;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

/** Verification profiles: one row per submission, named by its owner, with the version and the data as submitted. */
@Repository
public class VerificationProfileRepository {

    /** ownerName is the name on the profile, or the account's when it has none. */
    public record ProfileRow(UUID id, String ownerId, String ownerName, String role, String name, int major, int minor,
                             String version, String status, Instant submittedAt, UUID areaId, ProfileData data,
                             String reviewerName, Instant decidedAt, String note) {
    }

    private static final String SELECT = "SELECT p.*, COALESCE(p.data->'supplier'->>'legalName', p.data->'buyer'->>'businessName', "
            + ReviewSql.name("u") + ") AS owner_name, " + ReviewSql.name("c") + " AS reviewer_name "
            + "FROM verification_profile p JOIN app_user u ON u.id = p.owner_id LEFT JOIN app_user c ON c.id = p.decided_by ";

    private final NamedParameterJdbcTemplate jdbc;
    private final ObjectMapper json;

    public VerificationProfileRepository(NamedParameterJdbcTemplate jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    public UUID insert(String ownerId, String role, String name, int major, int minor, UUID areaId, ProfileData data) {
        MapSqlParameterSource params = new MapSqlParameterSource("owner", ownerId).addValue("role", role).addValue("name", name)
                .addValue("major", major).addValue("minor", minor).addValue("area", areaId, Types.OTHER);
        try {
            params.addValue("data", json.writeValueAsString(data));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
        return jdbc.queryForObject("""
                INSERT INTO verification_profile (owner_id, owner_role, name, version_major, version_minor, production_area_id, data,
                    created_by, updated_by)
                VALUES (:owner, :role, :name, :major, :minor, :area, CAST(:data AS jsonb), :owner, :owner)
                RETURNING id
                """, params, UUID.class);
    }

    public Optional<ProfileRow> find(UUID id) {
        return jdbc.query(SELECT + "WHERE p.id = :id", new MapSqlParameterSource("id", id), this::row).stream().findFirst();
    }

    /** Locks the row, so two coordinators cannot both decide on it. */
    public Optional<ProfileRow> findForUpdate(UUID id) {
        return jdbc.query(SELECT + "WHERE p.id = :id FOR UPDATE OF p", new MapSqlParameterSource("id", id), this::row)
                .stream().findFirst();
    }

    /** Every submission of one account, newest version first. */
    public List<ProfileRow> byOwner(String ownerId) {
        return jdbc.query(SELECT + "WHERE p.owner_id = :owner ORDER BY p.version_major DESC, p.version_minor DESC",
                new MapSqlParameterSource("owner", ownerId), this::row);
    }

    /** The latest edit of every profile, oldest submission first. */
    public List<ProfileRow> latest() {
        return jdbc.query(SELECT + """
                WHERE NOT EXISTS (SELECT 1 FROM verification_profile n WHERE n.owner_id = p.owner_id
                    AND n.version_major = p.version_major AND n.version_minor > p.version_minor)
                ORDER BY p.submitted_at, p.id
                """, this::row);
    }

    public void decide(UUID id, String status, String note, String coordinatorId) {
        jdbc.update("UPDATE verification_profile SET status = :status, decision_note = :note, decided_by = :coordinator, "
                        + "decided_at = now(), updated_at = now(), updated_by = :coordinator WHERE id = :id",
                new MapSqlParameterSource("id", id).addValue("status", status).addValue("note", note, Types.VARCHAR)
                        .addValue("coordinator", coordinatorId));
    }

    private ProfileRow row(ResultSet rs, int i) throws SQLException {
        try {
            return new ProfileRow(rs.getObject("id", UUID.class), rs.getString("owner_id"), rs.getString("owner_name"),
                    rs.getString("owner_role"), rs.getString("name"), rs.getInt("version_major"), rs.getInt("version_minor"),
                    rs.getString("version"), rs.getString("status"), ReviewSql.instant(rs, "submitted_at"),
                    rs.getObject("production_area_id", UUID.class), json.readValue(rs.getString("data"), ProfileData.class),
                    rs.getString("reviewer_name"), ReviewSql.instant(rs, "decided_at"), rs.getString("decision_note"));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }
}

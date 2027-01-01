package com.agrisupply.platform.repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import com.agrisupply.platform.dto.AdminHomeDtos.CategoryGrades;
import com.agrisupply.platform.dto.AdminHomeDtos.MonthRegistrations;

/** Counts for the administrator's home page (ADM-01). */
@Repository
public class AdminHomeRepository {

    private final NamedParameterJdbcTemplate jdbc;

    public AdminHomeRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Accounts registered since a moment, by month in Vietnam time. Months without any are left out. */
    public List<MonthRegistrations> registrations(Instant from) {
        return jdbc.query("""
                SELECT to_char(registered_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM') AS month,
                       count(*) FILTER (WHERE 'SUPPLIER' = ANY (string_to_array(roles, ','))) AS suppliers,
                       count(*) FILTER (WHERE 'BUYER' = ANY (string_to_array(roles, ',')))    AS buyers
                FROM app_user
                WHERE registered_at >= :from
                  AND string_to_array(roles, ',') && ARRAY['SUPPLIER', 'BUYER']
                GROUP BY 1
                ORDER BY 1
                """, new MapSqlParameterSource("from", Timestamp.from(from)),
                (rs, i) -> new MonthRegistrations(rs.getString("month"), rs.getInt("suppliers"), rs.getInt("buyers")));
    }

    /** The four active crop categories with the most active products that have no active grade yet. */
    public List<CategoryGrades> categories() {
        return jdbc.query("""
                SELECT c.code, c.name, count(p.id) AS products,
                       count(p.id) FILTER (WHERE g.product_id IS NULL) AS without_grades
                FROM crop_category c
                JOIN product p ON p.crop_category_id = c.id AND p.is_active
                LEFT JOIN (SELECT DISTINCT product_id FROM quality_grade WHERE is_active) g ON g.product_id = p.id
                WHERE c.is_active
                GROUP BY c.id, c.code, c.name
                ORDER BY without_grades DESC, products DESC, c.id
                LIMIT 4
                """, new MapSqlParameterSource(),
                (rs, i) -> new CategoryGrades(rs.getString("code"), rs.getString("name"), rs.getInt("products"),
                        rs.getInt("without_grades")));
    }
}

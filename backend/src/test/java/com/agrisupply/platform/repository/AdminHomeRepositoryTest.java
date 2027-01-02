package com.agrisupply.platform.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.dto.AdminHomeDtos.CategoryGrades;
import com.agrisupply.platform.dto.AdminHomeDtos.MonthRegistrations;

class AdminHomeRepositoryTest extends RepositoryTestDatabase {

    private void account(String id, String roles, String registeredAt) {
        sql("INSERT INTO app_user (id, username, roles, registered_at) VALUES ('%s', '%s', '%s', %s)"
                .formatted(id, id, roles, registeredAt == null ? "NULL" : "'" + registeredAt + "'"));
    }

    @Test
    void monthsFollowVietnamTimeAndOnlySuppliersAndBuyersCount() {
        account("s1", "SUPPLIER", "2026-12-31T18:00:00Z");
        account("s2", "SUPPLIER", "2026-12-31T16:00:00Z");
        account("b1", "BUYER", "2027-01-05T00:00:00Z");
        account("c1", "COORDINATOR", "2027-01-05T00:00:00Z");
        account("s3", "SUPPLIER", null);
        account("s4", "SUPPLIER", "2026-01-05T00:00:00Z");

        assertThat(new AdminHomeRepository(jdbc).registrations(Instant.parse("2026-07-31T17:00:00Z"))).containsExactly(
                new MonthRegistrations("2026-12", 1, 0), new MonthRegistrations("2027-01", 1, 1));
    }

    @Test
    void productsAndGradesNoLongerInUseDoNotCount() {
        sql("INSERT INTO crop_category (id, code, name, is_active) VALUES (1, 'FRUIT', 'Fruit', true), (2, 'OLD', 'Old', false), (3, 'EMPTY', 'Empty', true)");
        sql("""
                INSERT INTO product (id, name, crop_category_id, is_active) VALUES
                (1, 'Mango', 1, true), (2, 'Pomelo', 1, true), (3, 'Lychee', 1, true), (4, 'Gone', 1, false), (5, 'Old', 2, true)""");
        sql("""
                INSERT INTO quality_grade (product_id, code, name, rank, is_active) VALUES
                (1, 'A', 'Grade A', 1, true), (1, 'B', 'Grade B', 2, true), (2, 'A', 'Grade A', 1, false)""");

        // Mango has grades; Pomelo only a grade no longer in use; Lychee none.
        assertThat(new AdminHomeRepository(jdbc).categories()).containsExactly(new CategoryGrades("FRUIT", "Fruit", 3, 2));
    }
}

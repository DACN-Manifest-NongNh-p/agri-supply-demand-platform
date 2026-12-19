package com.agrisupply.platform.domain;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;

import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * A crop type of the M02 catalog (table {@code product}): what suppliers declare and buyers ask for.
 * Inactive products are kept for history. Each belongs to a {@code crop_category}.
 */
@Entity
@Table(name = "product")
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 80)
    private String name;

    @Column(name = "name_vi", length = 80)
    private String nameVi;

    @Column(name = "crop_category_id", nullable = false)
    private Long cropCategoryId;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    /** Keycloak id of the admin who added the product (null for the seeded catalog). */
    @Column(name = "created_by", length = 36, updatable = false)
    private String createdBy;

    /** Keycloak id of the admin who last changed it. */
    @Column(name = "updated_by", length = 36)
    private String updatedBy;

    public void update(String name, String nameVi, Long cropCategoryId, boolean active, int sortOrder, String updatedBy) {
        if (id == null) {
            this.createdBy = updatedBy;
        }
        this.name = name;
        this.nameVi = nameVi;
        this.cropCategoryId = cropCategoryId;
        this.active = active;
        this.sortOrder = sortOrder;
        this.updatedBy = updatedBy;
        this.updatedAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getNameVi() {
        return nameVi;
    }

    public Long getCropCategoryId() {
        return cropCategoryId;
    }

    public boolean isActive() {
        return active;
    }

    public int getSortOrder() {
        return sortOrder;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}

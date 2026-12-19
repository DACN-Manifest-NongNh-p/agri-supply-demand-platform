package com.agrisupply.platform.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.agrisupply.platform.domain.Product;

public interface ProductRepository extends JpaRepository<Product, Long> {

    List<Product> findAllByOrderBySortOrderAscNameAsc();

    Optional<Product> findByNameIgnoreCase(String name);

    @Query(nativeQuery = true, value = "SELECT EXISTS (SELECT 1 FROM crop_category WHERE id = :id AND is_active)")
    boolean cropCategoryIsActive(@Param("id") long id);
}

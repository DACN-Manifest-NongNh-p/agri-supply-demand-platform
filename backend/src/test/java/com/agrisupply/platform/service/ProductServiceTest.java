package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.domain.Product;
import com.agrisupply.platform.domain.ProductCategory;
import com.agrisupply.platform.dto.SiteDtos.ProductRequest;
import com.agrisupply.platform.dto.SiteDtos.ProductView;
import com.agrisupply.platform.repository.ProductRepository;

class ProductServiceTest {

    private ProductRepository repository;
    private ProductService service;

    @BeforeEach
    void setUp() {
        repository = mock(ProductRepository.class);
        when(repository.findByNameIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(repository.save(any(Product.class))).thenAnswer(call -> call.getArgument(0));
        service = new ProductService(repository);
    }

    private static Product stored(long id, String name) {
        Product product = new Product();
        product.update(name, null, ProductCategory.FRUIT, false, true, 10, "farmora.admin");
        ReflectionTestUtils.setField(product, "id", id);
        return product;
    }

    private static ProductRequest request(String name, String nameVi, boolean active) {
        return new ProductRequest(name, nameVi, ProductCategory.FRUIT, true, active, 5);
    }

    @Test
    void createTrimsTheNameAndTreatsABlankVietnameseNameAsMissing() {
        ProductView view = service.create(request("  Mango  ", "   ", true), "farmora.admin");

        assertThat(view.name()).isEqualTo("Mango");
        assertThat(view.nameVi()).isNull();
        assertThat(view.coldChain()).isTrue();
    }

    @Test
    void rejectsANameAlreadyInTheCatalogWhateverItsCase() {
        when(repository.findByNameIgnoreCase("mango")).thenReturn(Optional.of(stored(1L, "Mango")));

        assertThatThrownBy(() -> service.create(request("mango", "Xoài", true), "farmora.admin"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
        verify(repository, never()).save(any());
    }

    @Test
    void aProductMayKeepItsOwnNameWhenItIsEdited() {
        Product mango = stored(1L, "Mango");
        when(repository.findById(1L)).thenReturn(Optional.of(mango));
        when(repository.findByNameIgnoreCase("Mango")).thenReturn(Optional.of(mango));

        ProductView view = service.update(1L, request("Mango", "Xoài", false), "farmora.admin");

        assertThat(view.nameVi()).isEqualTo("Xoài");
        assertThat(view.active()).as("switched off, not deleted").isFalse();
    }

    @Test
    void updatingAMissingProductIsNotFound() {
        when(repository.findById(9L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.update(9L, request("Durian", null, true), "farmora.admin"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }
}

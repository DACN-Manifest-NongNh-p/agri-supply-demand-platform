package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.domain.SiteContentEntry;
import com.agrisupply.platform.repository.SiteContentRepository;

class SiteContentServiceTest {

    private SiteContentRepository repository;
    private SiteContentService service;

    @BeforeEach
    void setUp() {
        repository = mock(SiteContentRepository.class);
        when(repository.findAll()).thenReturn(List.of());
        when(repository.findById(any())).thenReturn(Optional.empty());
        service = new SiteContentService(repository);
    }

    private static SiteContentEntry entry(String key, String value) {
        SiteContentEntry entry = new SiteContentEntry(key);
        entry.update(value, "farmora.admin");
        return entry;
    }

    @Test
    void storesTheTrimmedTextOfAChangedKey() {
        service.update(Map.of("hero.title", "  Nông sản tươi mỗi ngày  "), "farmora.admin");

        ArgumentCaptor<SiteContentEntry> saved = ArgumentCaptor.forClass(SiteContentEntry.class);
        verify(repository).save(saved.capture());
        assertThat(saved.getValue().getKey()).isEqualTo("hero.title");
        assertThat(saved.getValue().getValue()).isEqualTo("Nông sản tươi mỗi ngày");
    }

    @Test
    void anEmptyValueRemovesTheOverrideSoTheDefaultTextComesBack() {
        Map<String, String> values = new HashMap<>();
        values.put("hero.title", "   ");
        values.put("hero.subtitle", null);

        service.update(values, "farmora.admin");

        verify(repository).deleteById("hero.title");
        verify(repository).deleteById("hero.subtitle");
        verify(repository, never()).save(any());
    }

    @Test
    void rejectsAnInvalidKeyBeforeChangingAnything() {
        assertThatThrownBy(() -> service.update(Map.of("Hero Title", "x"), "farmora.admin"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
        verify(repository, never()).save(any());
        verify(repository, never()).deleteById(any());
    }

    @Test
    void rejectsTextLongerThanTheLimit() {
        assertThatThrownBy(() -> service.update(Map.of("hero.title", "a".repeat(2001)), "farmora.admin"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
        verify(repository, never()).save(any());
    }

    @Test
    void overridesAndLastUpdatedReflectTheStoredEntries() {
        when(repository.findAll()).thenReturn(List.of(entry("hero.title", "A"), entry("footer.note", "B")));

        assertThat(service.overrides()).containsExactly(Map.entry("hero.title", "A"), Map.entry("footer.note", "B"));
        assertThat(service.lastUpdated()).isPresent();
    }

    @Test
    void noOverridesMeansNoLastUpdate() {
        assertThat(service.overrides()).isEmpty();
        assertThat(service.lastUpdated()).isEmpty();
    }
}

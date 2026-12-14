package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.domain.Announcement;
import com.agrisupply.platform.domain.AnnouncementTone;
import com.agrisupply.platform.domain.Audience;
import com.agrisupply.platform.dto.SiteDtos.AnnouncementRequest;
import com.agrisupply.platform.dto.SiteDtos.AnnouncementView;
import com.agrisupply.platform.repository.AnnouncementRepository;

class AnnouncementServiceTest {

    private static final Instant NOW = Instant.now();
    private static final Duration DAY = Duration.ofDays(1);

    private AnnouncementRepository repository;
    private AnnouncementService service;

    @BeforeEach
    void setUp() {
        repository = mock(AnnouncementRepository.class);
        when(repository.save(any(Announcement.class))).thenAnswer(call -> call.getArgument(0));
        service = new AnnouncementService(repository);
    }

    private static Announcement announcement(String message, Instant startsAt, Instant endsAt, boolean active) {
        Announcement announcement = new Announcement();
        announcement.update(message, AnnouncementTone.INFO, Set.of(Audience.BUYER), startsAt, endsAt, active, "farmora.admin");
        return announcement;
    }

    private static AnnouncementRequest request(String message, Instant startsAt, Instant endsAt) {
        return new AnnouncementRequest(message, AnnouncementTone.WARNING, Set.of(Audience.PRODUCER, Audience.BUYER), startsAt, endsAt, true);
    }

    @Test
    void liveShowsOnlyAnnouncementsInsideTheirTimeWindow() {
        when(repository.findByActiveTrue()).thenReturn(List.of(
                announcement("no window", null, null, true),
                announcement("running", NOW.minus(DAY), NOW.plus(DAY), true),
                announcement("scheduled", NOW.plus(DAY), null, true),
                announcement("ended", null, NOW.minus(DAY), true)));

        assertThat(service.live()).extracting(AnnouncementView::message).containsExactly("no window", "running");
    }

    @Test
    void anAnnouncementThatIsSwitchedOffIsNeverLive() {
        assertThat(announcement("off", null, null, false).isLive(NOW)).isFalse();
    }

    @Test
    void createStoresTheTrimmedMessageAndTheEditor() {
        AnnouncementView view = service.create(request("  Chợ mở cửa sớm  ", null, null), "farmora.admin");

        assertThat(view.message()).isEqualTo("Chợ mở cửa sớm");
        assertThat(view.updatedBy()).isEqualTo("farmora.admin");
        assertThat(view.audiences()).containsExactlyInAnyOrder(Audience.PRODUCER, Audience.BUYER);
        assertThat(view.live()).isTrue();
    }

    @Test
    void rejectsAnEndThatIsNotAfterTheStart() {
        assertThatThrownBy(() -> service.create(request("Bảo trì", NOW, NOW), "farmora.admin"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
        verify(repository, never()).save(any());
    }

    @Test
    void updatingOrDeletingAMissingAnnouncementIsNotFound() {
        when(repository.findById(7L)).thenReturn(Optional.empty());
        when(repository.existsById(7L)).thenReturn(false);

        assertThatThrownBy(() -> service.update(7L, request("x", null, null), "farmora.admin"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
        assertThatThrownBy(() -> service.delete(7L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
        verify(repository, never()).deleteById(any());
    }

    @Test
    void deletesAnExistingAnnouncement() {
        when(repository.existsById(3L)).thenReturn(true);

        service.delete(3L);

        verify(repository).deleteById(3L);
    }
}

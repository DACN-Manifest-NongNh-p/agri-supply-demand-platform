package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.dto.AssistantDtos.ChatRequest;
import com.agrisupply.platform.dto.AssistantDtos.StepRequest;

class AssistantServiceTest {

    @Test
    void roleIsTheHighestAppRoleOrPublic() {
        assertThat(AssistantService.role(List.of(new SimpleGrantedAuthority("ROLE_BUYER")))).isEqualTo("buyer");
        assertThat(AssistantService.role(List.of(new SimpleGrantedAuthority("ROLE_BUYER"), new SimpleGrantedAuthority("ROLE_ADMIN"))))
                .isEqualTo("admin");
        assertThat(AssistantService.role(List.of(new SimpleGrantedAuthority("SCOPE_profile")))).isEqualTo("public");
    }

    @Test
    void unreachableServiceIsReportedAndMessagesAreRateLimited() {
        // Port 1 refuses connections at once, so the first message fails fast with 503.
        var service = new AssistantService("http://localhost:1", 1);
        var buyer = List.of(new SimpleGrantedAuthority("ROLE_BUYER"));
        var request = new ChatRequest("Xin chào", List.of());

        assertThatThrownBy(() -> service.chat("u-1", buyer, request))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
        assertThatThrownBy(() -> service.chat("u-1", buyer, request))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS));
        // Limits are per user.
        assertThatThrownBy(() -> service.chat("u-2", buyer, request))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
    }

    @Test
    void stepNeedsAMessageOrATurnAndOnlyNewTurnsAreRateLimited() {
        var service = new AssistantService("http://localhost:1", 1);
        var buyer = List.of(new SimpleGrantedAuthority("ROLE_BUYER"));

        assertThatThrownBy(() -> service.step("u-1", buyer, new StepRequest(null, null, null, null, "")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
        // Starting uses the one message allowed this minute…
        assertThatThrownBy(() -> service.step("u-1", buyer, new StepRequest("mở đơn hàng", List.of(), null, null, "")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
        // …but continuing the turn is not counted.
        assertThatThrownBy(() -> service.step("u-1", buyer, new StepRequest(null, null, "t-1", List.of(), "")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
    }

    @Test
    void recordingsAreCheckedBeforeTheyLeaveAndAreRateLimitedSeparately() {
        var service = new AssistantService("http://localhost:1", 5, 1);
        byte[] wav = new byte[1000];

        assertThatThrownBy(() -> service.transcribe("u-1", new MockMultipartFile("audio", "a.wav", "audio/wav", new byte[0])))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
        assertThatThrownBy(() -> service.transcribe("u-1", new MockMultipartFile("audio", "a.mp4", "video/mp4", wav)))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.UNSUPPORTED_MEDIA_TYPE));
        byte[] tooLarge = new byte[(int) AssistantService.MAX_AUDIO_BYTES + 1];
        assertThatThrownBy(() -> service.transcribe("u-1", new MockMultipartFile("audio", "a.wav", "audio/wav", tooLarge)))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.PAYLOAD_TOO_LARGE));
        // Rejected recordings do not count; the first valid one reaches the (absent) AI service…
        var recording = new MockMultipartFile("audio", "a.webm", "audio/webm;codecs=opus", wav);
        assertThatThrownBy(() -> service.transcribe("u-1", recording))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
        // …the second is over the limit of one per minute…
        assertThatThrownBy(() -> service.transcribe("u-1", recording))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS));
        // …and chat messages keep their own limit.
        var buyer = List.of(new SimpleGrantedAuthority("ROLE_BUYER"));
        assertThatThrownBy(() -> service.chat("u-1", buyer, new ChatRequest("Xin chào", List.of())))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
    }
}

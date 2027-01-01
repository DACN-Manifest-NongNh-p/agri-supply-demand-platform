package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.domain.AppUser;
import com.agrisupply.platform.dto.UserDtos.SyncResult;
import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.repository.AppUserRepository;

class UserServiceTest {

    private AppUserRepository repository;
    private KeycloakUserDirectory directory;
    private UserService service;

    @BeforeEach
    void setUp() {
        repository = mock(AppUserRepository.class);
        directory = mock(KeycloakUserDirectory.class);
        when(repository.findAllForAdmin()).thenReturn(List.of());
        service = new UserService(repository, directory);
    }

    private static Jwt.Builder token() {
        return Jwt.withTokenValue("token").header("alg", "none");
    }

    private static AppUser stored(String id, String username, String roles) {
        AppUser user = mock(AppUser.class);
        when(user.getKeycloakId()).thenReturn(id);
        when(user.getUsername()).thenReturn(username);
        when(user.getRoles()).thenReturn(roles);
        return user;
    }

    @Test
    void signInRecordsTheUserWithOnlyTheirFarmoraRoles() {
        Jwt jwt = token().subject("u-1").claim("preferred_username", "buyer.greenbasket").claim("email", "buy@example.com")
                .claim("realm_access", Map.of("roles", List.of("offline_access", "default-roles-agri-platform", "BUYER", "ADMIN")))
                .build();
        AppUser user = stored("u-1", "buyer.greenbasket", "ADMIN,BUYER");
        when(repository.findById("u-1")).thenReturn(Optional.of(user));

        UserView view = service.sync(jwt);

        verify(repository).upsert(eq("u-1"), eq("buyer.greenbasket"), eq("buy@example.com"), isNull(), isNull(), isNull(),
                eq(false), isNull(), eq("ADMIN,BUYER"), any(Instant.class));
        assertThat(view.roles()).containsExactly("ADMIN", "BUYER");
    }

    @Test
    void signInKeepsTheFullNameOfTheOneFieldSignUpForm() {
        Jwt jwt = token().subject("u-2").claim("preferred_username", "minh@example.com").claim("given_name", "Nguyễn Văn Minh")
                .claim("account_type", "SUPPLIER").claim("realm_access", Map.of("roles", List.of("SUPPLIER"))).build();
        AppUser user = stored("u-2", "minh@example.com", "SUPPLIER");
        when(user.getFirstName()).thenReturn("Nguyễn Văn Minh");
        when(repository.findById("u-2")).thenReturn(Optional.of(user));

        UserView view = service.sync(jwt);

        verify(repository).upsert(eq("u-2"), eq("minh@example.com"), isNull(), isNull(), eq("Nguyễn Văn Minh"), isNull(),
                eq(false), eq("SUPPLIER"), eq("SUPPLIER"), any(Instant.class));
        assertThat(view.firstName()).isEqualTo("Nguyễn Văn Minh");
        assertThat(view.lastName()).isNull();
    }

    @Test
    void aTokenWithoutUserIdOrUsernameIsRejected() {
        Jwt noUsername = token().subject("u-2").build();

        assertThatThrownBy(() -> service.sync(noUsername))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
        verify(repository, never()).upsert(any(), any(), any(), any(), any(), any(), anyBoolean(), any(), any(), any());
    }

    @Test
    void longValuesAreClippedToTheColumnSize() {
        String longName = "n".repeat(150);
        Jwt jwt = token().subject("u-3").claim("preferred_username", longName).build();
        AppUser user = stored("u-3", "n".repeat(100), "");
        when(repository.findById("u-3")).thenReturn(Optional.of(user));

        UserView view = service.sync(jwt);

        verify(repository).upsert(eq("u-3"), eq("n".repeat(100)), isNull(), isNull(), isNull(), isNull(), eq(false), isNull(), eq(""), any());
        assertThat(view.roles()).as("no Farmora role").isEmpty();
    }

    @Test
    void syncCopiesEveryKeycloakAccount() {
        when(directory.allUsers()).thenReturn(List.of(
                new KeycloakUserDirectory.DirectoryUser("k-1", "supplier.hoaphat", "p@example.com", "0901234567", "Hoa", "Phat", true, true,
                        "SUPPLIER", List.of("SUPPLIER", "uma_authorization"), Instant.parse("2026-11-01T00:00:00Z")),
                new KeycloakUserDirectory.DirectoryUser("k-2", "buyer.locked", null, null, null, null, false, false,
                        "BUYER", List.of("BUYER"), Instant.parse("2026-11-02T00:00:00Z"))));

        SyncResult result = service.syncFromKeycloak();

        assertThat(result.fromKeycloak()).isEqualTo(2);
        verify(repository).upsertFromDirectory(eq("k-1"), eq("supplier.hoaphat"), anyString(), anyString(), anyString(), anyString(),
                eq(true), eq("SUPPLIER"), eq("SUPPLIER"), eq(true), any(), any());
        verify(repository).upsertFromDirectory(eq("k-2"), eq("buyer.locked"), isNull(), isNull(), isNull(), isNull(),
                eq(false), eq("BUYER"), eq("BUYER"), eq(false), any(), any());
    }

    @Test
    void onlyFarmoraRolesAreKeptAndSorted() {
        assertThat(UserService.appRoles(List.of("SUPPLIER", "offline_access", "BUYER", "default-roles-agri-platform")))
                .containsExactly("BUYER", "SUPPLIER");
    }
}

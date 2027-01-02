package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.exception.ValidationFailedException;

import io.minio.MinioClient;
import io.minio.RemoveObjectArgs;

class DocumentStorageTest {

    private static final String BUCKET = "farmora-evidence";
    private static final byte[] PDF = "%PDF-1.7 Farmora".getBytes(StandardCharsets.US_ASCII);

    private PlatformRuleService rules;

    @BeforeEach
    void setUp() {
        rules = mock(PlatformRuleService.class);
        when(rules.value(any())).thenReturn(BigDecimal.ONE);
    }

    @Test
    void refusesOtherTypesAndLargeFilesBeforeSendingThem() {
        MinioClient minio = mock(MinioClient.class);
        DocumentStorage storage = new DocumentStorage(minio, BUCKET, rules);

        assertThatThrownBy(() -> storage.store(upload("fake.pdf", "not a pdf".getBytes(StandardCharsets.US_ASCII))))
                .isInstanceOf(ValidationFailedException.class);
        assertThatThrownBy(() -> storage.store(upload("large.pdf", new byte[1024 * 1024 + 1])))
                .isInstanceOf(ValidationFailedException.class);
        verifyNoInteractions(minio);
    }

    @Test
    void aProfilePhotoMustBeAJpegOrPng() {
        MinioClient minio = mock(MinioClient.class);
        DocumentStorage storage = new DocumentStorage(minio, BUCKET, rules);

        assertThatThrownBy(() -> storage.storeAvatar("u1", upload("photo.png", PDF))).isInstanceOf(ValidationFailedException.class);
        assertThatThrownBy(() -> storage.storeAvatar("u1", upload("empty.png", new byte[0]))).isInstanceOf(ValidationFailedException.class);
        verifyNoInteractions(minio);
    }

    @Test
    void answers503WhenMinioIsDown() {
        DocumentStorage storage = new DocumentStorage(client("http://localhost:1"), BUCKET, rules);

        assertStatus(() -> storage.store(upload("a.pdf", PDF)), HttpStatus.SERVICE_UNAVAILABLE);
        assertStatus(() -> storage.load("2026/12/a.pdf"), HttpStatus.SERVICE_UNAVAILABLE);
    }

    /** Needs `docker compose up -d minio minio-init` with the default settings; run with MINIO_LIVE_TEST=true. */
    @Test
    @EnabledIfEnvironmentVariable(named = "MINIO_LIVE_TEST", matches = "true")
    void storesAndLoadsAFile() throws Exception {
        MinioClient minio = client("http://localhost:9000");
        DocumentStorage storage = new DocumentStorage(minio, BUCKET, rules);

        DocumentStorage.StoredFile stored = storage.store(upload("giay-to.pdf", PDF));
        try (var in = storage.load(stored.key()).getInputStream()) {
            assertThat(in.readAllBytes()).isEqualTo(PDF);
        } finally {
            minio.removeObject(RemoveObjectArgs.builder().bucket(BUCKET).object(stored.key()).build());
        }
        assertStatus(() -> storage.load(stored.key()), HttpStatus.NOT_FOUND);
    }

    private static MinioClient client(String endpoint) {
        return MinioClient.builder().endpoint(endpoint).credentials("farmora", "farmora-local-secret").build();
    }

    private static MockMultipartFile upload(String name, byte[] content) {
        return new MockMultipartFile("file", name, "application/pdf", content);
    }

    private static void assertStatus(org.assertj.core.api.ThrowableAssert.ThrowingCallable call, HttpStatus status) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                failure -> assertThat(failure.getStatusCode()).isEqualTo(status));
    }
}

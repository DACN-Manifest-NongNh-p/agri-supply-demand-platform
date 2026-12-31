package com.agrisupply.platform.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import io.minio.GetObjectArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.RemoveObjectArgs;

class MinioConfigTest {

    /** Reads the real application.yml, so a wrong property name fails here. */
    private final ApplicationContextRunner context = new ApplicationContextRunner()
            .withInitializer(new ConfigDataApplicationContextInitializer())
            .withUserConfiguration(MinioConfig.class);

    @Test
    void createsTheClientWithoutAConnection() {
        context.withPropertyValues("app.minio.endpoint=http://localhost:1")
                .run(started -> assertThat(started).hasNotFailed().hasSingleBean(MinioClient.class));
    }

    /** Needs `docker compose up -d minio minio-init`; run with MINIO_LIVE_TEST=true. */
    @Test
    @EnabledIfEnvironmentVariable(named = "MINIO_LIVE_TEST", matches = "true")
    void writesReadsAndDeletesAFile() {
        context.run(started -> {
            MinioClient minio = started.getBean(MinioClient.class);
            String bucket = started.getEnvironment().getRequiredProperty("app.minio.bucket");
            String key = "connection-test/" + UUID.randomUUID() + ".txt";
            byte[] content = "Farmora".getBytes(StandardCharsets.UTF_8);

            minio.putObject(PutObjectArgs.builder().bucket(bucket).object(key)
                    .stream(new ByteArrayInputStream(content), content.length, -1).contentType("text/plain").build());
            try (var stored = minio.getObject(GetObjectArgs.builder().bucket(bucket).object(key).build())) {
                assertThat(stored.readAllBytes()).isEqualTo(content);
            } finally {
                minio.removeObject(RemoveObjectArgs.builder().bucket(bucket).object(key).build());
            }
        });
    }
}

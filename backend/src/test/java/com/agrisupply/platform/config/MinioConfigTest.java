package com.agrisupply.platform.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import io.minio.MinioClient;

class MinioConfigTest {

    /** Reads the real application.yml, so a wrong property name fails here. */
    @Test
    void createsTheClientWithoutAConnection() {
        new ApplicationContextRunner()
                .withInitializer(new ConfigDataApplicationContextInitializer())
                .withUserConfiguration(MinioConfig.class)
                .withPropertyValues("app.minio.endpoint=http://localhost:1")
                .run(started -> assertThat(started).hasNotFailed().hasSingleBean(MinioClient.class));
    }
}

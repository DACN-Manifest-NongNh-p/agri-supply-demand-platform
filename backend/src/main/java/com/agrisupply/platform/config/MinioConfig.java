package com.agrisupply.platform.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import io.minio.MinioClient;

/**
 * Client of the object storage (MinIO). Building it opens no connection, so the API also starts while MinIO is down.
 * The bucket is private: files are read and written through this API only, after its permission checks.
 */
@Configuration
public class MinioConfig {

    @Bean
    MinioClient minioClient(@Value("${app.minio.endpoint}") String endpoint,
                            @Value("${app.minio.access-key}") String accessKey,
                            @Value("${app.minio.secret-key}") String secretKey) {
        MinioClient client = MinioClient.builder()
                .endpoint(endpoint)
                .credentials(accessKey, secretKey)
                .build();
        // Connect, write and read timeouts in ms. The default is 5 minutes each, too long for a waiting user.
        client.setTimeout(5_000, 60_000, 60_000);
        return client;
    }
}

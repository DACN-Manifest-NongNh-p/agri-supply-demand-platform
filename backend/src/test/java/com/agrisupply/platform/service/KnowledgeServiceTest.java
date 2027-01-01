package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import com.agrisupply.platform.dto.KnowledgeDtos.KnowledgeState;
import com.sun.net.httpserver.HttpServer;

class KnowledgeServiceTest {

    @ParameterizedTest
    @CsvSource({ "200, true, done, READY", "200, true, off, READY", "200, false, failed, OUTDATED", "200, false, running, RUNNING",
            "503, false, off, UNAVAILABLE" })
    void readsTheStateFromTheAiService(int status, boolean indexed, String ingest, KnowledgeState expected) throws Exception {
        byte[] body = """
                {"status": "ok", "indexed": %s, "gemini_configured": true, "auto_ingest": {"mode": "missing", "state": "%s"}}"""
                .formatted(indexed, ingest).getBytes(StandardCharsets.UTF_8);
        HttpServer server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        server.createContext("/health", exchange -> {
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
        try {
            var view = new KnowledgeService("http://localhost:" + server.getAddress().getPort()).view();
            assertThat(view.state()).isEqualTo(expected);
            assertThat(view.answersEnabled()).isEqualTo(expected != KnowledgeState.UNAVAILABLE);
        } finally {
            server.stop(0);
        }
    }
}

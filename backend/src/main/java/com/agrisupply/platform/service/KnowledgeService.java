package com.agrisupply.platform.service;

import java.time.Duration;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import com.agrisupply.platform.dto.KnowledgeDtos.KnowledgeState;
import com.agrisupply.platform.dto.KnowledgeDtos.KnowledgeView;
import com.fasterxml.jackson.annotation.JsonProperty;

/** Asks the AI service how its knowledge base is doing. Never fails: no answer in time means UNAVAILABLE. */
@Service
public class KnowledgeService {

    private static final Duration TIMEOUT = Duration.ofSeconds(3);
    /** auto_ingest states of ai/app/ingest/startup.py in which the index is still being built. */
    private static final Set<String> BUILDING = Set.of("running", "waiting for elasticsearch");

    private final RestClient http;

    public KnowledgeService(@Value("${app.assistant.url}") String url) {
        var requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(TIMEOUT);
        requests.setReadTimeout(TIMEOUT);
        this.http = RestClient.builder().baseUrl(url).requestFactory(requests).build();
    }

    /** The parts of the AI service's GET /health read here. */
    record AiHealth(boolean indexed, @JsonProperty("gemini_configured") boolean geminiConfigured,
                    @JsonProperty("auto_ingest") AiIngest autoIngest) {
    }

    record AiIngest(String state) {
    }

    public KnowledgeView view() {
        AiHealth health;
        try {
            // 503 when its search engine is down.
            health = http.get().uri("/health").retrieve().body(AiHealth.class);
        } catch (RestClientException e) {
            health = null;
        }
        if (health == null) {
            return new KnowledgeView(KnowledgeState.UNAVAILABLE, null, false);
        }
        return new KnowledgeView(state(health), null, health.geminiConfigured());
    }

    private static KnowledgeState state(AiHealth health) {
        String ingest = health.autoIngest() == null ? null : health.autoIngest().state();
        if (ingest != null && BUILDING.contains(ingest)) {
            return KnowledgeState.RUNNING;
        }
        return health.indexed() ? KnowledgeState.READY : KnowledgeState.OUTDATED;
    }
}

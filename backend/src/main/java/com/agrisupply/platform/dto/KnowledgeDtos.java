package com.agrisupply.platform.dto;

import java.time.Instant;

/** State of the assistant's knowledge base. ADM-14 adds its documents and rule drifts to KnowledgeView. */
public final class KnowledgeDtos {

    private KnowledgeDtos() {
    }

    public enum KnowledgeState { READY, OUTDATED, RUNNING, UNAVAILABLE }

    /** indexedAt is null while the AI service does not report when it last built the index. */
    public record KnowledgeView(KnowledgeState state, Instant indexedAt, boolean answersEnabled) {
    }
}

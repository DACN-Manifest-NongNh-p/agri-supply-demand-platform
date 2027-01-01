package com.agrisupply.platform.dto;

import java.time.Instant;
import java.util.List;

import com.agrisupply.platform.dto.DocumentDtos.Kind;
import com.agrisupply.platform.dto.KnowledgeDtos.KnowledgeState;

/** The administrator's home page (ADM-01). */
public final class AdminHomeDtos {

    private AdminHomeDtos() {
    }

    /** month as "2026-12", in Vietnam time. */
    public record MonthRegistrations(String month, int suppliers, int buyers) {
    }

    public record CategoryGrades(String code, String name, int products, int withoutGrades) {
    }

    /** publishedVersion null: never published. assistantCurrent null: never published, or the assistant could not be read. */
    public record DocumentState(Long id, Kind kind, String title, Integer publishedVersion, Instant publishedAt,
                                boolean hasDraft, Boolean assistantCurrent) {
    }

    /** indexedAt and outdatedDocuments are null when the assistant's state could not be read. */
    public record AdminHome(List<MonthRegistrations> registrations, List<CategoryGrades> categories,
                            List<DocumentState> documents, KnowledgeState assistant, Instant indexedAt,
                            boolean answersEnabled, Integer outdatedDocuments) {
    }
}

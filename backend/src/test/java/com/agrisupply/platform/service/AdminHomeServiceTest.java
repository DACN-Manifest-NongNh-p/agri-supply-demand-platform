package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.time.YearMonth;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.agrisupply.platform.domain.SupplyTypes;
import com.agrisupply.platform.dto.AdminHomeDtos.MonthRegistrations;
import com.agrisupply.platform.dto.KnowledgeDtos.KnowledgeState;
import com.agrisupply.platform.dto.KnowledgeDtos.KnowledgeView;
import com.agrisupply.platform.repository.AdminHomeRepository;

class AdminHomeServiceTest {

    private final AdminHomeRepository repository = mock(AdminHomeRepository.class);

    @Test
    void anAssistantThatDoesNotAnswerLeavesTheRestOfThePageUsable() {
        // Port 1 refuses connections at once.
        var view = new AdminHomeService(repository, new KnowledgeService("http://localhost:1")).view();

        assertThat(view.assistant()).isEqualTo(KnowledgeState.UNAVAILABLE);
        assertThat(view.outdatedDocuments()).isNull();
        assertThat(view.indexedAt()).isNull();
        assertThat(view.answersEnabled()).isFalse();
        assertThat(view.registrations()).hasSize(6);
    }

    @Test
    void monthsWithoutRegistrationsAreZero() {
        KnowledgeService knowledge = mock(KnowledgeService.class);
        when(knowledge.view()).thenReturn(new KnowledgeView(KnowledgeState.READY, Instant.EPOCH, true));
        YearMonth now = YearMonth.from(SupplyTypes.today());
        when(repository.registrations(any())).thenReturn(List.of(new MonthRegistrations(now.minusMonths(1).toString(), 7, 3)));

        var view = new AdminHomeService(repository, knowledge).view();

        assertThat(view.registrations()).hasSize(6)
                .startsWith(new MonthRegistrations(now.minusMonths(5).toString(), 0, 0))
                .endsWith(new MonthRegistrations(now.minusMonths(1).toString(), 7, 3), new MonthRegistrations(now.toString(), 0, 0));
        assertThat(view.outdatedDocuments()).isZero();
    }
}

package com.agrisupply.platform.service;

import java.time.Instant;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import org.springframework.stereotype.Service;

import com.agrisupply.platform.domain.SupplyTypes;
import com.agrisupply.platform.dto.AdminHomeDtos.AdminHome;
import com.agrisupply.platform.dto.AdminHomeDtos.MonthRegistrations;
import com.agrisupply.platform.dto.KnowledgeDtos.KnowledgeState;
import com.agrisupply.platform.dto.KnowledgeDtos.KnowledgeView;
import com.agrisupply.platform.repository.AdminHomeRepository;

/**
 * The administrator's home page (ADM-01). Not one transaction on purpose: the two counts need no common snapshot,
 * and a database connection must not be held while the AI service is asked.
 */
@Service
public class AdminHomeService {

    /** Months on the registrations chart, the current one included. */
    private static final int MONTHS = 6;

    private final AdminHomeRepository repository;
    private final KnowledgeService knowledge;

    public AdminHomeService(AdminHomeRepository repository, KnowledgeService knowledge) {
        this.repository = repository;
        this.knowledge = knowledge;
    }

    public AdminHome view() {
        YearMonth first = YearMonth.from(SupplyTypes.today()).minusMonths(MONTHS - 1L);
        Instant from = first.atDay(1).atStartOfDay(SupplyTypes.ZONE).toInstant();
        var registrations = everyMonth(first, repository.registrations(from));
        var categories = repository.categories();

        KnowledgeView assistant = knowledge.view();
        // Guides and terms are published from the database only with ADM-11; until then there is nothing to list.
        return new AdminHome(registrations, categories, List.of(), assistant.state(), assistant.indexedAt(),
                assistant.answersEnabled(), assistant.state() == KnowledgeState.UNAVAILABLE ? null : 0);
    }

    /** Adds the months nobody registered in, with zeros. */
    private static List<MonthRegistrations> everyMonth(YearMonth first, List<MonthRegistrations> found) {
        Map<String, MonthRegistrations> byMonth = found.stream()
                .collect(Collectors.toMap(MonthRegistrations::month, Function.identity()));
        return IntStream.range(0, MONTHS).mapToObj(i -> first.plusMonths(i).toString())
                .map(month -> byMonth.getOrDefault(month, new MonthRegistrations(month, 0, 0))).toList();
    }
}

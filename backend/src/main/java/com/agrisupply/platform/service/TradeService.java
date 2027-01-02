package com.agrisupply.platform.service;

import java.text.Normalizer;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.agrisupply.platform.domain.PlatformRule;
import com.agrisupply.platform.dto.TradeDtos.PartyView;
import com.agrisupply.platform.dto.TradeDtos.TradeDetail;
import com.agrisupply.platform.dto.TradeDtos.TradeEventView;
import com.agrisupply.platform.dto.TradeDtos.TradePage;
import com.agrisupply.platform.dto.TradeDtos.TradeSummary;
import com.agrisupply.platform.exception.FieldErrors;
import com.agrisupply.platform.repository.TradeRepository;
import com.agrisupply.platform.repository.TradeRepository.TradeRow;

/** The trades of the signed-in user; their side is taken from the trade itself, never from the request. */
@Service
public class TradeService {

    private static final Set<String> MECHANISMS = Set.of("BUYER_LED_PROCUREMENT", "SUPPLIER_LED_AUCTION", "ORDER_MATCHING");
    private static final Set<String> STEPS = Set.of(TradeSteps.TERM_SHEET, TradeSteps.CONTRACT, TradeSteps.FULFILMENT);

    private final UserService users;
    private final TradeRepository repo;
    private final PlatformRuleService rules;

    public TradeService(UserService users, TradeRepository repo, PlatformRuleService rules) {
        this.users = users;
        this.repo = repo;
        this.rules = rules;
    }

    /** Trades waiting for the caller come first, then the newest. */
    @Transactional
    public TradePage list(Jwt jwt, String sourceMechanism, String step, String q, Integer page, Integer size) {
        FieldErrors errors = new FieldErrors();
        if (sourceMechanism != null && !MECHANISMS.contains(sourceMechanism)) {
            errors.add("sourceMechanism", "Unknown mechanism");
        }
        if (step != null && !STEPS.contains(step)) {
            errors.add("step", "Unknown step");
        }
        errors.throwIfAny("This filter cannot be used");
        String me = users.sync(jwt).id();
        Durations durations = durations();
        String wanted = q == null ? "" : fold(q.strip());
        List<TradeSummary> all = repo.tradesOf(me).stream().map(row -> summary(row, me, durations))
                .filter(item -> sourceMechanism == null || sourceMechanism.equals(item.sourceMechanism()))
                .filter(item -> step == null || step.equals(item.step()))
                .filter(item -> wanted.isEmpty() || fold(String.join(" ", String.valueOf(item.productNameVi()), item.varietyName(),
                        item.productName(), item.counterpartName(), item.code())).contains(wanted))
                .sorted(Comparator.comparing((TradeSummary item) -> mine(item.turn()) ? 0 : 1))
                .toList();
        int length = size == null ? 20 : Math.clamp(size, 1, 50);
        int number = page == null ? 0 : Math.max(page, 0);
        int from = (int) Math.min((long) number * length, all.size());
        return new TradePage(all.subList(from, Math.min(from + length, all.size())), number, length, all.size());
    }

    /** One trade; a stranger gets the same answer as for a code that does not exist. */
    @Transactional
    public TradeDetail get(Jwt jwt, String code) {
        String me = users.sync(jwt).id();
        TradeRow row = repo.trade(code).filter(t -> me.equals(t.buyerId()) || me.equals(t.supplierId()))
                .orElseThrow(() -> VerificationWorkflow.notFound("Transaction " + code + " not found"));
        boolean buyer = me.equals(row.buyerId());
        boolean open = "ACTIVE".equals(row.contractStatus());
        PartyView counterpart = buyer
                ? new PartyView(row.supplierName(), row.originProvince(), row.supplierVerified(),
                        open ? row.supplierPhone() : null, open ? row.supplierEmail() : null)
                : new PartyView(row.buyerName(), row.buyerProvince(), row.buyerVerified(),
                        open ? row.buyerPhone() : null, open ? row.buyerEmail() : null);
        List<TradeEventView> events = repo.events(row.id()).stream()
                .map(event -> new TradeEventView(event.type(),
                        event.party() == null ? null : "BUYER".equals(event.party()) ? row.buyerName() : row.supplierName(),
                        event.at(), event.note()))
                .toList();
        return new TradeDetail(summary(row, me, durations()), row.qualityTerms(), row.deliveryTerms(), row.additionalTerms(),
                row.originChecked(), row.buyerName(), row.supplierName(), counterpart, row.termSheetVersion(), row.contractCode(),
                row.activatedAt(), events);
    }

    private record Durations(Duration termSheetReview, Duration contractSigning) {
    }

    private Durations durations() {
        return new Durations(Duration.ofHours(rules.value(PlatformRule.TERM_SHEET_REVIEW_HOURS).longValue()),
                Duration.ofDays(rules.value(PlatformRule.CONTRACT_SIGNING_DAYS).longValue()));
    }

    private static TradeSummary summary(TradeRow row, String me, Durations durations) {
        boolean buyer = me.equals(row.buyerId());
        TradeSteps.Step step = TradeSteps.of(row, buyer, durations.termSheetReview(), durations.contractSigning());
        return new TradeSummary(row.code(), row.sourceMechanism(), row.sourceCode(), buyer ? "BUYER" : "SUPPLIER",
                buyer ? row.supplierName() : row.buyerName(), buyer ? row.supplierId() : row.buyerId(), buyer ? row.originProvince() : row.buyerProvince(), row.lotCode(),
                row.productName(), row.productNameVi(), row.varietyName(), row.quantity(), row.quantityUnit(), row.price(),
                row.priceUnit(), row.total(), step.step(), row.termSheetStatus(), row.contractStatus(),
                buyer ? row.buyerSigning() : row.supplierSigning(), buyer ? row.supplierSigning() : row.buyerSigning(),
                step.turn(), step.dueAt(), step.dueAt() != null && step.dueAt().isBefore(Instant.now()), row.confirmedAt(),
                row.contractCreatedAt(), row.contractCode());
    }

    private static boolean mine(String turn) {
        return "ME".equals(turn) || "BOTH".equals(turn);
    }

    /** Lower case without Vietnamese marks, so "xoai" finds "Xoài". */
    private static String fold(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").replace('đ', 'd').replace('Đ', 'D')
                .toLowerCase(Locale.ROOT);
    }
}

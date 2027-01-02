package com.agrisupply.platform.service;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.agrisupply.platform.domain.PlatformRule;
import com.agrisupply.platform.dto.TradeDtos.AdditionalTerms;
import com.agrisupply.platform.dto.TradeDtos.ContractView;
import com.agrisupply.platform.dto.TradeDtos.TermSheetVersionView;
import com.agrisupply.platform.dto.TradeDtos.TermSheetView;
import com.agrisupply.platform.dto.TradeDtos.TransactionSnapshot;
import com.agrisupply.platform.exception.FieldErrors;
import com.agrisupply.platform.repository.TermSheetRepository;
import com.agrisupply.platform.repository.TermSheetRepository.SheetRow;
import com.agrisupply.platform.repository.TermSheetRepository.Source;
import com.agrisupply.platform.repository.TermSheetRepository.VersionRow;
import com.agrisupply.platform.repository.TradeRepository;
import com.agrisupply.platform.service.ContractService.Party;

/** The term sheet of a trade: the supplier writes and sends versions (SUP-11), the buyer answers them (BUY-09). */
@Service
public class TermSheetService {

    private final UserService users;
    private final TradeRepository trades;
    private final TermSheetRepository repo;
    private final ContractService contracts;
    private final PlatformRuleService rules;
    private final NotificationService notices;
    private final TermsJson json;

    public TermSheetService(UserService users, TradeRepository trades, TermSheetRepository repo, ContractService contracts,
                            PlatformRuleService rules, NotificationService notices, TermsJson json) {
        this.users = users;
        this.trades = trades;
        this.repo = repo;
        this.contracts = contracts;
        this.rules = rules;
        this.notices = notices;
        this.json = json;
    }

    /** Starts the sheet of a trade the moment it is formed, so that it waits for the supplier in its list. */
    @Transactional
    public void createFor(String transactionCode, String by) {
        create(trades.trade(transactionCode).orElseThrow().id(), by);
    }

    /** Not read only: an older order gets its term sheet the first time somebody opens it. */
    @Transactional
    public TermSheetView get(Jwt jwt, String code) {
        return view(party(jwt, code));
    }

    @Transactional
    public List<TermSheetVersionView> versions(Jwt jwt, String code) {
        Party party = party(jwt, code);
        SheetRow sheet = sheet(party);
        return repo.versions(sheet.id()).stream().map(row -> new TermSheetVersionView(row.versionNo(),
                row.versionNo() < sheet.currentVersion() ? "SUPERSEDED" : "CONFIRMED".equals(sheet.status()) ? "CONFIRMED" : "SUBMITTED",
                json.terms(row.terms()), row.changeReason(), row.createdAt(), row.reviewResult(), row.reviewComment(),
                row.reviewedAt())).toList();
    }

    /** Keeps what the supplier is writing. The buyer does not see it until it is sent. */
    @Transactional
    public TermSheetView save(Jwt jwt, String code, AdditionalTerms terms) {
        Party party = supplier(jwt, code);
        SheetRow sheet = writable(party);
        TermSheetRules.draft(terms);
        repo.saveDraft(sheet.id(), json.write(terms), party.me());
        return view(party);
    }

    /** Sends the saved draft to the buyer as a new version, which can no longer be changed. */
    @Transactional
    public TermSheetView submit(Jwt jwt, String code, String changeReason) {
        Party party = supplier(jwt, code);
        SheetRow sheet = writable(party);
        AdditionalTerms terms = json.terms(sheet.terms());
        String reason = changeReason == null || changeReason.isBlank() ? null : changeReason.strip();
        TermSheetRules.submit(terms, reason, "REVISION_REQUESTED".equals(sheet.status()));
        int version = sheet.currentVersion() + 1;
        repo.addVersion(sheet.id(), version, sheet.snapshot(), json.write(terms), reason, party.me());
        repo.markSubmitted(sheet.id(), version, party.me());
        notices.notify(party.otherId(), party.myName() + " sent the terms",
                "Order " + party.trade().code() + ": review the terms.", party.otherLink());
        return view(party);
    }

    @Transactional
    public TermSheetView requestRevision(Jwt jwt, String code, String comment) {
        Party party = buyer(jwt, code);
        String text = comment == null ? "" : comment.strip();
        if (text.isEmpty()) {
            throw new FieldErrors().add("comment", "Required").asException();
        }
        SheetRow sheet = waitingForBuyer(party);
        repo.addReview(current(sheet).id(), sheet.id(), party.me(), "REVISION_REQUESTED", text);
        repo.setStatus(sheet.id(), "REVISION_REQUESTED", party.me());
        notices.notify(party.otherId(), party.myName() + " asked to change the terms", text, party.otherLink());
        return view(party);
    }

    /** Agreeing the terms makes the contract, which both sides still have to confirm. */
    @Transactional
    public ContractView confirm(Jwt jwt, String code) {
        Party party = buyer(jwt, code);
        SheetRow sheet = waitingForBuyer(party);
        VersionRow version = current(sheet);
        repo.addReview(version.id(), sheet.id(), party.me(), "CONFIRMED", null);
        repo.setStatus(sheet.id(), "CONFIRMED", party.me());
        return contracts.create(party, sheet.id(), version.id(), json.terms(version.terms()));
    }

    private Party party(Jwt jwt, String code) {
        return ContractService.party(trades, code, users.sync(jwt).id());
    }

    private Party buyer(Jwt jwt, String code) {
        Party party = party(jwt, code);
        if (!party.buyer()) {
            throw VerificationWorkflow.notFound("Transaction " + code + " not found");
        }
        return party;
    }

    private Party supplier(Jwt jwt, String code) {
        Party party = party(jwt, code);
        if (party.buyer()) {
            throw VerificationWorkflow.notFound("Transaction " + code + " not found");
        }
        return party;
    }

    /** The term sheet held for the supplier to write, while it is their turn. */
    private SheetRow writable(Party party) {
        sheet(party);
        SheetRow sheet = repo.lock(party.trade().id()).orElseThrow();
        if (!"PENDING_SUPPLIER_INPUT".equals(sheet.status()) && !"REVISION_REQUESTED".equals(sheet.status())) {
            throw VerificationWorkflow.conflict("These terms are not yours to write now");
        }
        return sheet;
    }

    private SheetRow waitingForBuyer(Party party) {
        SheetRow sheet = repo.lock(party.trade().id())
                .orElseThrow(() -> VerificationWorkflow.conflict("These terms are not waiting for you"));
        if (!"PENDING_BUYER_REVIEW".equals(sheet.status())) {
            throw VerificationWorkflow.conflict("These terms are not waiting for you");
        }
        return sheet;
    }

    private VersionRow current(SheetRow sheet) {
        return repo.versions(sheet.id()).stream().filter(v -> v.versionNo() == sheet.currentVersion()).findFirst()
                .orElseThrow(() -> VerificationWorkflow.conflict("These terms have no version to answer"));
    }

    private SheetRow sheet(Party party) {
        return repo.find(party.trade().id()).orElseGet(() -> {
            create(party);
            return repo.find(party.trade().id()).orElseThrow();
        });
    }

    private void create(Party party) {
        create(party.trade().id(), party.me());
    }

    private void create(UUID tradeId, String by) {
        Source source = repo.source(tradeId).orElseThrow();
        repo.insert(tradeId, json.write(TermSheetDefaults.snapshot(source)), json.write(defaults(source)), source.confirmedAt(), by);
    }

    private AdditionalTerms defaults(Source source) {
        return TermSheetDefaults.terms(source, rules.value(PlatformRule.QUANTITY_TOLERANCE_PERCENT),
                rules.value(PlatformRule.ACCEPTANCE_WINDOW_HOURS).intValue());
    }

    /** What the supplier continues from: the draft, else the version sent last, else the values of the order. */
    private AdditionalTerms draftOf(Party party, SheetRow sheet, VersionRow latest) {
        if (sheet.terms() != null) {
            return json.terms(sheet.terms());
        }
        if (latest != null) {
            return json.terms(latest.terms());
        }
        return repo.source(party.trade().id()).map(this::defaults).orElse(null);
    }

    private TermSheetView view(Party party) {
        SheetRow sheet = sheet(party);
        List<VersionRow> versions = repo.versions(sheet.id());
        VersionRow latest = versions.stream().filter(v -> v.versionNo() == sheet.currentVersion()).findFirst().orElse(null);
        // The column on term_sheet holds what the supplier is writing; the buyer only ever reads a version that was sent.
        AdditionalTerms terms = party.buyer() ? latest == null ? null : json.terms(latest.terms()) : draftOf(party, sheet, latest);
        TransactionSnapshot snapshot = json.snapshot(latest == null || latest.snapshot() == null ? sheet.snapshot() : latest.snapshot());
        List<VersionRow> revisions = versions.stream().filter(v -> "REVISION_REQUESTED".equals(v.reviewResult())).toList();
        // The trade row is read again because the term sheet may have been created a moment ago.
        Instant dueAt = TradeSteps.of(trades.trade(party.trade().code()).orElse(party.trade()), party.buyer(),
                Duration.ofHours(rules.value(PlatformRule.TERM_SHEET_REVIEW_HOURS).longValue()),
                Duration.ofDays(rules.value(PlatformRule.CONTRACT_SIGNING_DAYS).longValue())).dueAt();
        Instant due = "CONFIRMED".equals(sheet.status()) ? null : dueAt;
        return new TermSheetView(sheet.code(), sheet.status(), sheet.currentVersion(), snapshot, terms,
                revisions.isEmpty() ? null : revisions.getLast().reviewComment(), revisions.size(), due,
                due != null && due.isBefore(Instant.now()), sheet.submittedAt(), sheet.confirmedAt());
    }
}

package com.agrisupply.platform.service;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.agrisupply.platform.domain.PlatformRule;
import com.agrisupply.platform.dto.TradeDtos.AdditionalTerms;
import com.agrisupply.platform.dto.TradeDtos.AmendmentView;
import com.agrisupply.platform.dto.TradeDtos.ContractPartyView;
import com.agrisupply.platform.dto.TradeDtos.ContractView;
import com.agrisupply.platform.dto.TradeDtos.Instalment;
import com.agrisupply.platform.exception.FieldErrors;
import com.agrisupply.platform.repository.ContractRepository;
import com.agrisupply.platform.repository.ContractRepository.AmendmentOwner;
import com.agrisupply.platform.repository.ContractRepository.AmendmentRow;
import com.agrisupply.platform.repository.ContractRepository.ContractRow;
import com.agrisupply.platform.repository.ContractRepository.SigningRow;
import com.agrisupply.platform.repository.TradeRepository;
import com.agrisupply.platform.repository.TradeRepository.TradeRow;

/** The contract of a trade (BUY-09, SUP-11): each side confirms it, and once active it changes only by amendment. */
@Service
public class ContractService {

    static final ZoneId HERE = ZoneId.of("Asia/Ho_Chi_Minh");
    /** PENDING_SIGNING is only found in older data and means the same as PENDING_REVIEW. */
    private static final Set<String> OPEN = Set.of("PENDING_REVIEW", "PENDING_SIGNING", "PARTIALLY_SIGNED");
    private static final int SHORTEST_TEXT = 5;

    private final UserService users;
    private final TradeRepository trades;
    private final ContractRepository repo;
    private final PlatformRuleService rules;
    private final NotificationService notices;
    private final TermsJson json;

    public ContractService(UserService users, TradeRepository trades, ContractRepository repo, PlatformRuleService rules,
                           NotificationService notices, TermsJson json) {
        this.users = users;
        this.trades = trades;
        this.repo = repo;
        this.rules = rules;
        this.notices = notices;
        this.json = json;
    }

    /** A trade and the caller's side of it. */
    record Party(TradeRow trade, String me, boolean buyer) {

        String role() {
            return buyer ? "BUYER" : "SUPPLIER";
        }

        String otherRole() {
            return buyer ? "SUPPLIER" : "BUYER";
        }

        String otherId() {
            return buyer ? trade.supplierId() : trade.buyerId();
        }

        String myName() {
            return buyer ? trade.buyerName() : trade.supplierName();
        }

        String otherLink() {
            return (buyer ? "/supplier/contracts/" : "/buyer/contracts/") + trade.code();
        }
    }

    /** A stranger gets the same answer as for a code that does not exist. */
    static Party party(TradeRepository trades, String code, String me) {
        TradeRow trade = trades.trade(code).filter(t -> me.equals(t.buyerId()) || me.equals(t.supplierId()))
                .orElseThrow(() -> VerificationWorkflow.notFound("Transaction " + code + " not found"));
        return new Party(trade, me, me.equals(trade.buyerId()));
    }

    private Party party(Jwt jwt, String code) {
        return party(trades, code, users.sync(jwt).id());
    }

    @Transactional
    public ContractView get(Jwt jwt, String code) {
        return view(party(jwt, code));
    }

    /** Makes the contract of the version the buyer has just agreed, waiting for both confirmations. */
    ContractView create(Party party, UUID sheetId, UUID versionId, AdditionalTerms terms) {
        LocalDate today = LocalDate.now(HERE);
        LocalDate delivered = terms == null || terms.transportation() == null ? null : terms.transportation().deliveryTo();
        int payDays = terms == null || terms.settlement() == null || terms.settlement().instalments() == null ? 0
                : terms.settlement().instalments().stream().map(Instalment::dueDays).filter(Objects::nonNull)
                        .mapToInt(Integer::intValue).max().orElse(0);
        LocalDate expiry = (delivered == null ? today : delivered).plusDays(payDays + 30L);
        repo.insert(party.trade().id(), sheetId, versionId, "/api/trades/" + party.trade().code() + "/contract", today,
                expiry.isBefore(today) ? today : expiry, party.me());
        String body = "Order " + party.trade().code() + ": the terms are agreed. Confirm the contract.";
        notices.notify(party.trade().buyerId(), "The contract is ready", body, "/buyer/contracts/" + party.trade().code());
        notices.notify(party.trade().supplierId(), "The contract is ready", body, "/supplier/contracts/" + party.trade().code());
        return view(party);
    }

    @Transactional
    public ContractView confirm(Jwt jwt, String code) {
        Party party = party(jwt, code);
        ContractRow contract = locked(party);
        List<SigningRow> signings = repo.signings(contract.id());
        if (!OPEN.contains(contract.status())) {
            throw VerificationWorkflow.conflict("This contract is not waiting for confirmation");
        }
        if ("SIGNED".equals(status(signings, party.role()))) {
            throw VerificationWorkflow.conflict("You have already confirmed this contract");
        }
        repo.answer(contract.id(), party.role(), "SIGNED", party.me());
        boolean both = "SIGNED".equals(status(signings, party.otherRole()));
        repo.setStatus(contract.id(), both ? "ACTIVE" : "PARTIALLY_SIGNED", LocalDate.now(HERE), party.me());
        String body = contract.code() + " for order " + party.trade().code();
        notices.notify(party.otherId(), both ? "The contract is in force" : party.myName() + " confirmed the contract", body,
                party.otherLink());
        if (both) {
            notices.notify(party.me(), "The contract is in force", body,
                    (party.buyer() ? "/buyer/contracts/" : "/supplier/contracts/") + party.trade().code());
        }
        return view(party);
    }

    /** Turning a contract down keeps it open: both sides can agree again and confirm later. */
    @Transactional
    public ContractView reject(Jwt jwt, String code, String reason) {
        Party party = party(jwt, code);
        String why = required("reason", reason);
        ContractRow contract = locked(party);
        if (!OPEN.contains(contract.status())) {
            throw VerificationWorkflow.conflict("This contract is not waiting for confirmation");
        }
        boolean theirs = "SIGNED".equals(status(repo.signings(contract.id()), party.otherRole()));
        repo.answer(contract.id(), party.role(), "REJECTED", party.me());
        repo.setStatus(contract.id(), theirs ? "PARTIALLY_SIGNED" : "PENDING_REVIEW", LocalDate.now(HERE), party.me());
        String title = party.myName() + " turned down " + contract.code();
        notices.notify(party.otherId(), title, why, party.otherLink());
        repo.coordinators().forEach(coordinator -> notices.notify(coordinator, title, why, "/coordinator"));
        return view(party);
    }

    @Transactional
    public List<AmendmentView> amendments(Jwt jwt, String code) {
        Party party = party(jwt, code);
        return amendments(party, contract(party));
    }

    @Transactional
    public List<AmendmentView> propose(Jwt jwt, String code, String description) {
        Party party = party(jwt, code);
        String text = required("description", description);
        ContractRow contract = locked(party);
        if (!"ACTIVE".equals(contract.status())) {
            throw VerificationWorkflow.conflict("Only a contract in force can be amended");
        }
        if (repo.amendments(contract.id()).stream().anyMatch(item -> "PENDING_APPROVAL".equals(item.status()))) {
            throw VerificationWorkflow.conflict("An amendment is already waiting for an answer");
        }
        repo.addAmendment(contract.id(), text, party.me());
        notices.notify(party.otherId(), party.myName() + " proposed an amendment", contract.code(), party.otherLink());
        return amendments(party, contract);
    }

    public enum Decision { APPROVED, REJECTED, CANCELLED }

    /** The other side approves or rejects an amendment; the side that proposed it can only take it back. */
    @Transactional
    public List<AmendmentView> decide(Jwt jwt, UUID id, Decision decision, String reason) {
        String me = users.sync(jwt).id();
        AmendmentOwner owner = repo.owner(id)
                .orElseThrow(() -> VerificationWorkflow.notFound("Amendment not found"));
        Party party = party(trades, owner.tradeCode(), me);
        String why = decision == Decision.REJECTED ? required("reason", reason) : null;
        ContractRow contract = locked(party);
        AmendmentRow amendment = repo.amendments(contract.id()).stream().filter(item -> item.id().equals(id)).findFirst()
                .orElseThrow(() -> VerificationWorkflow.notFound("Amendment not found"));
        if (!"PENDING_APPROVAL".equals(amendment.status())) {
            throw VerificationWorkflow.conflict("This amendment has already been answered");
        }
        boolean mine = me.equals(amendment.createdBy());
        if (decision == Decision.CANCELLED ? !mine : mine) {
            throw VerificationWorkflow.conflict(mine ? "You cannot answer your own amendment"
                    : "Only the side that proposed it can take it back");
        }
        repo.decideAmendment(id, decision.name(), me);
        String title = switch (decision) {
            case APPROVED -> party.myName() + " approved the amendment";
            case REJECTED -> party.myName() + " rejected the amendment";
            case CANCELLED -> party.myName() + " withdrew the amendment";
        };
        notices.notify(party.otherId(), title, why == null ? amendment.code() : why, party.otherLink());
        return amendments(party, contract);
    }

    private List<AmendmentView> amendments(Party party, ContractRow contract) {
        return repo.amendments(contract.id()).stream()
                .map(item -> new AmendmentView(item.id(), item.code(), item.description(), item.status(),
                        party.trade().buyerId().equals(item.createdBy()) ? "BUYER" : "SUPPLIER", item.createdAt(),
                        item.approvedAt()))
                .toList();
    }

    private static String required(String field, String text) {
        String value = text == null ? "" : text.strip();
        if (value.length() < SHORTEST_TEXT) {
            throw new FieldErrors().add(field, value.isEmpty() ? "Required" : "At least " + SHORTEST_TEXT + " characters")
                    .asException();
        }
        return value;
    }

    private ContractRow contract(Party party) {
        return repo.find(party.trade().id()).orElseThrow(() -> VerificationWorkflow.notFound("This order has no contract yet"));
    }

    private ContractRow locked(Party party) {
        return repo.lock(party.trade().id()).orElseThrow(() -> VerificationWorkflow.notFound("This order has no contract yet"));
    }

    private static String status(List<SigningRow> signings, String role) {
        return signings.stream().filter(s -> s.role().equals(role)).map(SigningRow::status).findFirst().orElse("PENDING");
    }

    private ContractView view(Party party) {
        ContractRow contract = contract(party);
        boolean active = "ACTIVE".equals(contract.status());
        List<SigningRow> signings = repo.signings(contract.id());
        List<ContractPartyView> parties = repo.parties(party.trade().id()).stream().map(side -> {
            SigningRow signing = signings.stream().filter(s -> s.role().equals(side.role())).findFirst().orElse(null);
            return new ContractPartyView(side.role(), side.name(), side.representative(), side.position(), side.taxCode(),
                    side.address(), active ? side.phone() : null, active ? side.email() : null,
                    signing == null ? "PENDING" : signing.status(), signing == null ? null : signing.signedAt());
        }).toList();
        Instant dueAt = OPEN.contains(contract.status())
                ? contract.createdAt().plus(Duration.ofDays(rules.value(PlatformRule.CONTRACT_SIGNING_DAYS).longValue()))
                : null;
        return new ContractView(contract.code(), contract.status(), contract.effectiveDate(), contract.expiryDate(),
                contract.createdAt(), contract.activatedAt(), json.snapshot(contract.snapshot()), json.terms(contract.terms()),
                contract.termSheetVersion(), parties, dueAt, dueAt != null && dueAt.isBefore(Instant.now()));
    }
}

package com.agrisupply.platform.service;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import java.util.stream.Collectors;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.agrisupply.platform.domain.PlatformRule;
import com.agrisupply.platform.domain.ProcurementTypes.AllocationStatus;
import com.agrisupply.platform.domain.ProcurementTypes.CriteriaType;
import com.agrisupply.platform.domain.ProcurementTypes.DeliveryMethod;
import com.agrisupply.platform.domain.ProcurementTypes.DemandStatus;
import com.agrisupply.platform.domain.ProcurementTypes.NegotiationStatus;
import com.agrisupply.platform.domain.ProcurementTypes.ProposalStatus;
import com.agrisupply.platform.domain.ProcurementTypes.Side;
import com.agrisupply.platform.domain.ProcurementTypes.SupplierScope;
import com.agrisupply.platform.domain.SupplyTypes;
import com.agrisupply.platform.domain.SupplyTypes.LotStatus;
import com.agrisupply.platform.dto.ProcurementDtos.AllocationView;
import com.agrisupply.platform.dto.ProcurementDtos.AnswerRequest;
import com.agrisupply.platform.dto.ProcurementDtos.AwardRequest;
import com.agrisupply.platform.dto.ProcurementDtos.CriterionInput;
import com.agrisupply.platform.dto.ProcurementDtos.CriterionView;
import com.agrisupply.platform.dto.ProcurementDtos.DemandDetail;
import com.agrisupply.platform.dto.ProcurementDtos.DemandRequest;
import com.agrisupply.platform.dto.ProcurementDtos.DemandView;
import com.agrisupply.platform.dto.ProcurementDtos.EvidenceView;
import com.agrisupply.platform.dto.ProcurementDtos.ProcurementBundle;
import com.agrisupply.platform.dto.ProcurementDtos.ProposalRequest;
import com.agrisupply.platform.dto.ProcurementDtos.ProposalView;
import com.agrisupply.platform.dto.ProcurementDtos.PublishRequest;
import com.agrisupply.platform.dto.ProcurementDtos.ReopenRequest;
import com.agrisupply.platform.dto.ProcurementDtos.RoundView;
import com.agrisupply.platform.dto.ProcurementDtos.TermsRequest;
import com.agrisupply.platform.exception.FieldErrors;
import com.agrisupply.platform.repository.BuyerRepository;
import com.agrisupply.platform.repository.ProcurementRepository;
import com.agrisupply.platform.repository.ProcurementRepository.AllocationRow;
import com.agrisupply.platform.repository.ProcurementRepository.CriterionRow;
import com.agrisupply.platform.repository.ProcurementRepository.DemandFields;
import com.agrisupply.platform.repository.ProcurementRepository.DemandRow;
import com.agrisupply.platform.repository.ProcurementRepository.ProposalFields;
import com.agrisupply.platform.repository.ProcurementRepository.ProposalRow;
import com.agrisupply.platform.repository.ProcurementRepository.RoundRow;
import com.agrisupply.platform.repository.ProcurementRepository.TransactionFields;
import com.agrisupply.platform.repository.SupplyLotRepository;
import com.agrisupply.platform.repository.SupplyLotRepository.LotRow;

/**
 * Buyer-led procurement (SRD03 B3.1). The buyer drafts and publishes a demand, suppliers send proposals from their own
 * lots, the buyer evaluates and negotiates, then confirms an award; each supplier confirms its allocation, which forms a
 * trade transaction. Lot quantities move only through {@link LotQuantityService}: award → reserve, decline or lapse →
 * release, confirm → commit.
 */
@Service
public class ProcurementService {

    private static final Set<String> OPEN_LOT = Set.of(LotStatus.PUBLISHED.name(), LotStatus.PARTIALLY_RESERVED.name());

    private final UserService users;
    private final ProcurementRepository repo;
    private final SupplyLotRepository lots;
    private final LotQuantityService quantities;
    private final VerificationGateService gate;
    private final PlatformRuleService rules;
    private final NotificationService notices;
    private final TermSheetService termSheets;
    private final BuyerRepository buyers;

    public ProcurementService(UserService users, ProcurementRepository repo, SupplyLotRepository lots, LotQuantityService quantities,
                              VerificationGateService gate, PlatformRuleService rules, NotificationService notices,
                              BuyerRepository buyers, TermSheetService termSheets) {
        this.users = users;
        this.repo = repo;
        this.lots = lots;
        this.quantities = quantities;
        this.gate = gate;
        this.rules = rules;
        this.notices = notices;
        this.termSheets = termSheets;
        this.buyers = buyers;
    }

    // ══ Buyer ════════════════════════════════════════════════════════════════

    @Transactional
    public ProcurementBundle buyerBundle(Jwt jwt) {
        String me = users.sync(jwt).id();
        return new ProcurementBundle(repo.demandsOfBuyer(me).stream().map(this::view).toList(), proposalViews(repo.proposalsOfBuyer(me)),
                repo.allocationsOfBuyer(me).stream().map(ProcurementService::allocationView).toList());
    }

    @Transactional
    public ProcurementBundle supplierBundle(Jwt jwt) {
        String me = users.sync(jwt).id();
        return new ProcurementBundle(supplierDemands(jwt), proposalViews(repo.proposalsOfSupplier(me)),
                repo.allocationsOfSupplier(me).stream().map(ProcurementService::allocationView).toList());
    }

    @Transactional
    public List<DemandView> buyerDemands(Jwt jwt) {
        String me = users.sync(jwt).id();
        return repo.demandsOfBuyer(me).stream().map(this::view).toList();
    }

    @Transactional
    public DemandDetail buyerDemand(Jwt jwt, String code) {
        String me = users.sync(jwt).id();
        return detail(own(me, code), null);
    }

    /** B3.1.1: a draft needs no verification (A-03). */
    @Transactional
    public DemandDetail create(Jwt jwt, DemandRequest request) {
        String me = users.sync(jwt).id();
        buyers.insertIfMissing(me); // a buyer drafts before ever opening the company profile
        String code = repo.insertDemand(me, demandFields(request));
        return detail(own(me, code), null);
    }

    @Transactional
    public DemandDetail update(Jwt jwt, String code, DemandRequest request) {
        String me = users.sync(jwt).id();
        DemandRow demand = ownForUpdate(me, code);
        require(demand, DemandStatus.DRAFT, "Only a draft can be edited");
        repo.updateDemand(demand.id(), me, demandFields(request));
        return detail(own(me, code), null);
    }

    /** B3.1.2: quantity, quality and criteria are frozen from here (FR-B3.1-07). */
    @Transactional
    public DemandDetail publish(Jwt jwt, String code, PublishRequest request) {
        String me = users.sync(jwt).id();
        gate.requireVerifiedBuyer(me);
        DemandRow demand = ownForUpdate(me, code);
        require(demand, DemandStatus.DRAFT, "Only a draft can be published");

        FieldErrors errors = new FieldErrors();
        if (RequirementsText.blank(request.title())) {
            errors.add("title", "Give the demand a title suppliers will see");
        }
        if (RequirementsText.blank(request.description())) {
            errors.add("description", "Describe the demand for suppliers");
        }
        Instant deadline = request.submissionDeadline();
        if (deadline == null) {
            errors.add("submissionDeadline", "Set the submission deadline");
        } else if (!deadline.isAfter(Instant.now())) {
            errors.add("submissionDeadline", "The deadline must be in the future");
        } else if (!deadline.isBefore(startOf(demand.deliveryFrom()))) {
            errors.add("submissionDeadline", "The deadline must be before the delivery window starts");
        }
        SupplierScope scope = request.scope() == null ? SupplierScope.ALL_VERIFIED : parse(SupplierScope.class, request.scope(), errors, "scope");
        List<String> regions = request.regions() == null ? List.of() : request.regions();
        if (scope == SupplierScope.RESTRICTED && regions.stream().allMatch(RequirementsText::blank)) {
            errors.add("scope", "Pick at least one region, or open it to all verified suppliers");
        }
        List<CriterionRow> criteria = new ArrayList<>();
        BigDecimal sum = BigDecimal.ZERO;
        for (CriterionInput c : request.criteria() == null ? List.<CriterionInput>of() : request.criteria()) {
            CriteriaType type = parse(CriteriaType.class, c.type(), errors, "criteria");
            if (c.weight() == null || c.weight().signum() <= 0) {
                errors.add("criteria", "Every criterion needs a weight above 0");
            } else {
                sum = sum.add(c.weight());
            }
            if (type != null) {
                criteria.add(new CriterionRow(type.name(), c.weight(), c.description()));
            }
        }
        if (!criteria.isEmpty() && !errors.has("criteria") && sum.compareTo(BigDecimal.valueOf(100)) != 0) {
            errors.add("criteria", "Weights must add up to 100%");
        }
        if (criteria.stream().map(CriterionRow::type).distinct().count() < criteria.size()) {
            errors.add("criteria", "Each criterion once");
        }
        errors.throwIfAny("The demand cannot be published");

        RequirementsText.Additional additional = RequirementsText.additional(demand.additionalRequirements());
        String text = RequirementsText.additional(additional.certifications(), scope == SupplierScope.RESTRICTED ? regions : List.of(), additional.notes());
        repo.publish(demand.id(), me, request.title().strip(), request.description().strip(), scope.name(), text, deadline, criteria);
        return detail(own(me, code), null);
    }

    /** B3.1.4: close early with a reason. */
    @Transactional
    public DemandDetail close(Jwt jwt, String code, String reason) {
        String me = users.sync(jwt).id();
        if (RequirementsText.blank(reason)) {
            throw new FieldErrors().add("reason", "Give a reason for closing early").asException();
        }
        DemandRow demand = ownForUpdate(me, code);
        require(demand, DemandStatus.PUBLISHED, "Only a demand receiving proposals can be closed");
        closeSubmissions(demand, reason.strip(), me);
        return detail(own(me, code), null);
    }

    /** FR-B3.1-21: reopen a closed demand that is not awarded, with a new deadline. */
    @Transactional
    public DemandDetail reopen(Jwt jwt, String code, ReopenRequest request) {
        String me = users.sync(jwt).id();
        gate.requireVerifiedBuyer(me);
        DemandRow demand = ownForUpdate(me, code);
        require(demand, DemandStatus.CLOSED, "Only a closed demand that is not awarded can be reopened");
        FieldErrors errors = new FieldErrors();
        if (RequirementsText.blank(request.reason())) {
            errors.add("reason", "Give a reason for reopening");
        }
        Instant deadline = request.submissionDeadline();
        if (deadline == null || !deadline.isAfter(Instant.now())) {
            errors.add("deadline", "The new deadline must be in the future");
        } else if (!deadline.isBefore(startOf(demand.deliveryFrom()))) {
            errors.add("deadline", "The deadline must be before the delivery window");
        }
        errors.throwIfAny("The demand cannot be reopened");
        repo.reopen(demand.id(), deadline, me);
        return detail(own(me, code), null);
    }

    /** FR-B3.1-08: cancel before AWARDED; every open proposal becomes NOT_SELECTED. */
    @Transactional
    public DemandDetail cancel(Jwt jwt, String code, String reason) {
        String me = users.sync(jwt).id();
        if (RequirementsText.blank(reason)) {
            throw new FieldErrors().add("reason", "Give a reason for cancelling").asException();
        }
        DemandRow demand = ownForUpdate(me, code);
        if (Set.of("AWARDED", "CANCELLED", "NO_PROPOSAL").contains(demand.status())) {
            throw VerificationWorkflow.conflict("This demand can no longer be cancelled");
        }
        List<ProposalRow> open = repo.proposalsOfDemand(demand.id()).stream()
                .filter(p -> Set.of("SUBMITTED", "UNDER_REVIEW").contains(p.status())).toList();
        repo.cancel(demand.id(), reason.strip(), me);
        repo.setOpenProposals(demand.id(), ProposalStatus.NOT_SELECTED.name(), me);
        open.forEach(p -> notices.notify(p.supplierId(), "Demand " + code + " was cancelled",
                "The buyer cancelled the demand: " + reason.strip(), "/supplier/demands/" + code));
        return detail(own(me, code), null);
    }

    /** B3.1.5: open the evaluation and re-check every proposal against its lot. */
    @Transactional
    public DemandDetail startEvaluation(Jwt jwt, String code) {
        String me = users.sync(jwt).id();
        DemandRow demand = ownForUpdate(me, code);
        require(demand, DemandStatus.CLOSED, "Evaluation starts on a closed demand");
        repo.setDemandStatus(demand.id(), DemandStatus.UNDER_EVALUATION.name(), me);
        Map<UUID, List<RoundRow>> rounds = roundsOf(repo.proposalsOfDemand(demand.id()));
        for (ProposalRow p : repo.proposalsOfDemand(demand.id())) {
            if (!ProposalStatus.SUBMITTED.name().equals(p.status())) {
                continue;
            }
            String invalid = invalidReason(p, agreed(p, rounds.getOrDefault(p.id(), List.of())).quantity());
            repo.setProposalStatus(p.id(), invalid == null ? ProposalStatus.UNDER_REVIEW.name() : ProposalStatus.INVALID.name(), invalid, me);
        }
        return detail(own(me, code), null);
    }

    /** B3.1.6: the buyer proposes new terms on a proposal under review. */
    @Transactional
    public DemandDetail proposeTerms(Jwt jwt, String proposalCode, TermsRequest request) {
        String me = users.sync(jwt).id();
        gate.requireVerifiedBuyer(me);
        ProposalRow p = buyersProposal(me, proposalCode);
        if (!ProposalStatus.UNDER_REVIEW.name().equals(p.status())) {
            throw VerificationWorkflow.conflict("Only a proposal under review can be negotiated");
        }
        List<RoundRow> rounds = repo.rounds(List.of(p.id()));
        if (pending(rounds) != null) {
            throw VerificationWorkflow.conflict("Wait for the answer to the open round, or withdraw it");
        }
        openRound(p, rounds, Side.BUYER, request, me);
        notices.notify(p.supplierId(), "New terms on " + p.code(), "The buyer proposed other terms on your proposal for " + p.demandCode() + ".",
                "/supplier/demands/" + p.demandCode());
        return detail(own(me, p.demandCode()), null);
    }

    /** The buyer answers a supplier's counter. */
    @Transactional
    public DemandDetail answerCounter(Jwt jwt, String proposalCode, AnswerRequest request) {
        String me = users.sync(jwt).id();
        gate.requireVerifiedBuyer(me);
        ProposalRow p = buyersProposal(me, proposalCode);
        RoundRow round = pending(repo.rounds(List.of(p.id())));
        if (round == null || !Side.SUPPLIER.name().equals(round.by())) {
            throw VerificationWorkflow.conflict("There is no counter to answer");
        }
        boolean accept = answer(request, "ACCEPT", "REJECT");
        repo.setRoundStatus(round.id(), accept ? NegotiationStatus.ACCEPTED.name() : NegotiationStatus.REJECTED.name(), me);
        notices.notify(p.supplierId(), accept ? "The buyer accepted your terms" : "The buyer rejected your terms",
                p.code() + " for " + p.demandCode(), "/supplier/demands/" + p.demandCode());
        return detail(own(me, p.demandCode()), null);
    }

    /** A counter from the buyer closes the supplier's round as COUNTERED and opens a new one. */
    @Transactional
    public DemandDetail counterSupplier(Jwt jwt, String proposalCode, TermsRequest request) {
        String me = users.sync(jwt).id();
        gate.requireVerifiedBuyer(me);
        ProposalRow p = buyersProposal(me, proposalCode);
        List<RoundRow> rounds = repo.rounds(List.of(p.id()));
        RoundRow round = pending(rounds);
        if (round == null || !Side.SUPPLIER.name().equals(round.by())) {
            throw VerificationWorkflow.conflict("There is no counter to answer");
        }
        repo.setRoundStatus(round.id(), NegotiationStatus.COUNTERED.name(), me);
        openRound(p, rounds, Side.BUYER, request, me);
        notices.notify(p.supplierId(), "The buyer countered on " + p.code(), "Answer the new terms for " + p.demandCode() + ".",
                "/supplier/demands/" + p.demandCode());
        return detail(own(me, p.demandCode()), null);
    }

    @Transactional
    public DemandDetail withdrawTerms(Jwt jwt, String proposalCode) {
        String me = users.sync(jwt).id();
        ProposalRow p = buyersProposal(me, proposalCode);
        RoundRow round = pending(repo.rounds(List.of(p.id())));
        if (round == null || !Side.BUYER.name().equals(round.by())) {
            throw VerificationWorkflow.conflict("No round of yours is waiting");
        }
        repo.setRoundStatus(round.id(), NegotiationStatus.WITHDRAWN.name(), me);
        return detail(own(me, p.demandCode()), null);
    }

    /**
     * B3.1.6 steps 5–8: confirm the award. Every chosen lot is reserved in the same transaction, or none
     * (NFR-B3.1-03). On an AWARDED demand it adds proposals after a supplier declined (FR-B3.1-35).
     */
    @Transactional
    public DemandDetail award(Jwt jwt, String code, AwardRequest request) {
        String me = users.sync(jwt).id();
        gate.requireVerifiedBuyer(me);
        DemandRow demand = ownForUpdate(me, code);
        boolean adding = DemandStatus.AWARDED.name().equals(demand.status());
        if (!adding && !DemandStatus.UNDER_EVALUATION.name().equals(demand.status())) {
            throw VerificationWorkflow.conflict("Suppliers are chosen during evaluation");
        }
        List<String> codes = request.proposalCodes() == null ? List.of() : request.proposalCodes().stream().distinct().toList();
        if (codes.isEmpty()) {
            throw new FieldErrors().add("form", "Select at least one proposal").asException();
        }
        List<ProposalRow> all = repo.proposalsOfDemand(demand.id());
        Map<UUID, List<RoundRow>> rounds = roundsOf(all);
        FieldErrors errors = new FieldErrors();
        List<ProposalRow> chosen = new ArrayList<>();
        for (String pc : codes) {
            ProposalRow p = all.stream().filter(x -> x.code().equals(pc)).findFirst().orElse(null);
            String allowed = adding ? ProposalStatus.NOT_SELECTED.name() : ProposalStatus.UNDER_REVIEW.name();
            if (p == null || !allowed.equals(p.status())) {
                errors.add(pc, "This proposal can no longer be selected");
                continue;
            }
            List<RoundRow> own = rounds.getOrDefault(p.id(), List.of());
            if (pending(own) != null) {
                errors.add(pc, "A negotiation round is still open on this proposal");
                continue;
            }
            String invalid = invalidReason(p, agreed(p, own).quantity());
            if (invalid != null) {
                errors.add(pc, invalid);
                continue;
            }
            chosen.add(p);
        }
        if (!errors.isEmpty()) {
            errors.add("form", "Some selected proposals cannot be awarded. Unselect them or renegotiate the quantity");
            errors.throwIfAny("The award cannot be confirmed");
        }

        long kg = unit("KG");
        long perKg = unit("PER_KG");
        long vnd = unit("VND");
        Instant due = Instant.now().plus(Duration.ofMinutes(rules.value(PlatformRule.CONFIRMATION_HOURS).multiply(BigDecimal.valueOf(60)).longValue()));
        UUID awardId = repo.awardOf(demand.id(), me);
        for (ProposalRow p : chosen) {
            Agreed terms = agreed(p, rounds.getOrDefault(p.id(), List.of()));
            quantities.reserve(p.lotId(), terms.quantity(), new LotQuantityService.Source("AWARD", code), me);
            boolean negotiated = rounds.getOrDefault(p.id(), List.of()).stream().anyMatch(r -> NegotiationStatus.ACCEPTED.name().equals(r.status()));
            repo.insertAllocation(awardId, p.id(), terms.quantity(), kg, terms.price(), perKg, vnd, terms.terms(), negotiated, due, me);
            repo.setProposalStatus(p.id(), ProposalStatus.SELECTED.name(), null, me);
            notices.notify(p.supplierId(), "You were awarded " + code,
                    terms.quantity().stripTrailingZeros().toPlainString() + " kg at " + terms.price().stripTrailingZeros().toPlainString()
                            + " VND/kg. Confirm it before the deadline.", "/supplier/demands/" + code);
        }
        if (!adding) {
            for (ProposalRow p : all) {
                if (ProposalStatus.UNDER_REVIEW.name().equals(p.status()) && !codes.contains(p.code())) {
                    repo.setProposalStatus(p.id(), ProposalStatus.NOT_SELECTED.name(), null, me);
                }
            }
            repo.setDemandStatus(demand.id(), DemandStatus.AWARDED.name(), me);
        }
        repo.refreshAward(awardId, me);
        return detail(own(me, code), null);
    }

    // ══ Supplier ═════════════════════════════════════════════════════════════

    /** Published demands in the supplier's scope, and the demands it has proposed to. */
    @Transactional
    public List<DemandView> supplierDemands(Jwt jwt) {
        String me = users.sync(jwt).id();
        List<String> provinces = repo.usableProvinces(me);
        Set<UUID> mine = repo.proposalsOfSupplier(me).stream().map(ProposalRow::demandId).collect(Collectors.toSet());
        return repo.demandsForSupplier(me).stream()
                .filter(d -> mine.contains(d.id()) || inScope(d, provinces))
                .map(d -> view(d).withoutBudget()).toList();
    }

    @Transactional
    public DemandDetail supplierDemand(Jwt jwt, String code) {
        String me = users.sync(jwt).id();
        DemandRow demand = repo.demand(code).orElseThrow(() -> VerificationWorkflow.notFound("Demand " + code + " not found"));
        boolean proposed = repo.proposalsOfDemand(demand.id()).stream().anyMatch(p -> p.supplierId().equals(me));
        boolean visible = proposed || (DemandStatus.PUBLISHED.name().equals(demand.status()) && inScope(demand, repo.usableProvinces(me)));
        if (!visible) {
            throw VerificationWorkflow.notFound("Demand " + code + " not found");
        }
        return detail(demand, me);
    }

    @Transactional
    public List<ProposalView> myProposals(Jwt jwt) {
        String me = users.sync(jwt).id();
        return proposalViews(repo.proposalsOfSupplier(me));
    }

    /** B3.1.3: send a proposal from one of the supplier's open lots; sending again edits the one still SUBMITTED. */
    @Transactional
    public ProposalView submit(Jwt jwt, String demandCode, ProposalRequest request) {
        String me = users.sync(jwt).id();
        gate.requireVerifiedSupplier(me);
        DemandRow demand = repo.demandForUpdate(demandCode).orElseThrow(() -> VerificationWorkflow.notFound("Demand " + demandCode + " not found"));
        if (!DemandStatus.PUBLISHED.name().equals(demand.status())
                || (demand.submissionDueAt() != null && Instant.now().isAfter(demand.submissionDueAt()))) {
            throw VerificationWorkflow.conflict("This demand no longer takes proposals");
        }
        if (!inScope(demand, repo.usableProvinces(me))) {
            throw VerificationWorkflow.conflict("The buyer limited this demand to other regions");
        }
        FieldErrors errors = new FieldErrors();
        LotRow lot = request.lotId() == null ? null : lots.find(request.lotId()).orElse(null);
        if (lot == null || !lot.supplierId().equals(me) || !tradable(lot) || lot.productId() != demand.productId()
                || (demand.varietyId() != null && !Objects.equals(lot.varietyId(), demand.varietyId()))) {
            errors.add("lotId", "Choose one of your published " + demand.productName().toLowerCase() + " lots"
                    + (demand.varietyName() != null ? " (" + demand.varietyName() + ")" : ""));
        }
        BigDecimal quantity = request.quantity();
        if (quantity == null || quantity.signum() <= 0) {
            errors.add("quantity", "Enter the quantity you commit");
        } else if (quantity.compareTo(demand.quantity()) > 0) {
            errors.add("quantity", "At most the " + plain(demand.quantity()) + " kg asked");
        } else if (lot != null && quantity.compareTo(lot.available()) > 0) {
            errors.add("quantity", "Only " + plain(lot.available()) + " kg of this lot is free");
        }
        if (request.price() == null || request.price().signum() <= 0) {
            errors.add("price", "Enter your price");
        }
        LocalDate date = request.deliveryDate();
        if (date == null || date.isBefore(demand.deliveryFrom()) || date.isAfter(demand.deliveryTo())) {
            errors.add("deliveryDate", "Between " + demand.deliveryFrom() + " and " + demand.deliveryTo());
        }
        DeliveryMethod method = parse(DeliveryMethod.class, request.deliveryMethod(), errors, "deliveryMethod");
        errors.throwIfAny("The proposal cannot be sent");

        String quality = "Lot " + lot.lotCode() + (lot.gradeCode() != null ? ", grade " + lot.gradeCode() : "")
                + (lot.packagingSpec() != null ? ", " + lot.packagingSpec() : "");
        ProposalFields fields = new ProposalFields(lot.id(), quantity, unit("KG"), request.price(), unit("PER_KG"), unit("VND"), quality,
                date, demand.deliveryLocation(), method.name(), RequirementsText.blank(request.terms()) ? null : request.terms().strip());
        ProposalRow existing = repo.proposalsOfDemand(demand.id()).stream()
                .filter(p -> p.supplierId().equals(me) && ProposalStatus.SUBMITTED.name().equals(p.status())).findFirst().orElse(null);
        String code;
        if (existing != null) {
            repo.updateProposal(existing.id(), me, fields);
            code = existing.code();
        } else {
            code = repo.insertProposal(demand.id(), me, fields);
            notices.notify(demand.buyerId(), "New proposal for " + demandCode,
                    plain(quantity) + " kg offered. You can compare proposals once submissions close.", "/buyer/demands/" + demandCode);
        }
        return proposalView(code);
    }

    @Transactional
    public ProposalView withdraw(Jwt jwt, String code) {
        String me = users.sync(jwt).id();
        ProposalRow p = suppliersProposal(me, code);
        DemandRow demand = repo.demand(p.demandCode()).orElseThrow();
        if (!ProposalStatus.SUBMITTED.name().equals(p.status()) || !DemandStatus.PUBLISHED.name().equals(demand.status())
                || (demand.submissionDueAt() != null && Instant.now().isAfter(demand.submissionDueAt()))) {
            throw VerificationWorkflow.conflict("It can only be withdrawn before the deadline");
        }
        repo.setProposalStatus(p.id(), ProposalStatus.WITHDRAWN.name(), null, me);
        return proposalView(code);
    }

    @Transactional
    public ProposalView answerRound(Jwt jwt, String code, AnswerRequest request) {
        String me = users.sync(jwt).id();
        ProposalRow p = suppliersProposal(me, code);
        RoundRow round = pending(repo.rounds(List.of(p.id())));
        if (round == null || !Side.BUYER.name().equals(round.by())) {
            throw VerificationWorkflow.conflict("Nothing waits for your answer");
        }
        boolean accept = answer(request, "ACCEPT", "REJECT");
        repo.setRoundStatus(round.id(), accept ? NegotiationStatus.ACCEPTED.name() : NegotiationStatus.REJECTED.name(), me);
        DemandRow demand = repo.demand(p.demandCode()).orElseThrow();
        notices.notify(demand.buyerId(), accept ? "Terms accepted on " + code : "Terms rejected on " + code,
                p.supplierName() + (accept ? " accepted" : " rejected") + " your terms.", "/buyer/demands/" + p.demandCode());
        return proposalView(code);
    }

    @Transactional
    public ProposalView counterRound(Jwt jwt, String code, TermsRequest request) {
        String me = users.sync(jwt).id();
        ProposalRow p = suppliersProposal(me, code);
        List<RoundRow> rounds = repo.rounds(List.of(p.id()));
        RoundRow round = pending(rounds);
        if (round == null || !Side.BUYER.name().equals(round.by())) {
            throw VerificationWorkflow.conflict("Nothing waits for your answer");
        }
        repo.setRoundStatus(round.id(), NegotiationStatus.COUNTERED.name(), me);
        openRound(p, rounds, Side.SUPPLIER, request, me);
        DemandRow demand = repo.demand(p.demandCode()).orElseThrow();
        notices.notify(demand.buyerId(), p.supplierName() + " countered on " + code, "Accept, reject or counter the new terms.",
                "/buyer/demands/" + p.demandCode());
        return proposalView(code);
    }

    /** FR-B3.1-34: confirm (commits the lot and forms the transaction) or decline (releases it) an allocation. */
    @Transactional
    public ProposalView answerAward(Jwt jwt, String code, AnswerRequest request) {
        String me = users.sync(jwt).id();
        ProposalRow p = suppliersProposal(me, code);
        AllocationRow allocation = repo.allocationOfProposalForUpdate(p.id())
                .filter(a -> AllocationStatus.PENDING_SUPPLIER_CONFIRMATION.name().equals(a.status()))
                .orElseThrow(() -> VerificationWorkflow.conflict("No award waits for you"));
        boolean confirm = answer(request, "CONFIRM", "DECLINE");
        if (!confirm && RequirementsText.blank(request.reason())) {
            throw new FieldErrors().add("reason", "Give a reason; the buyer sees it").asException();
        }
        if (confirm && allocation.due() != null && Instant.now().isAfter(allocation.due())) {
            throw VerificationWorkflow.conflict("The confirmation deadline has passed");
        }
        DemandRow demand = repo.demand(p.demandCode()).orElseThrow();
        LotQuantityService.Source source = new LotQuantityService.Source("AWARD", p.demandCode());
        if (confirm) {
            gate.requireVerifiedSupplier(me);
            quantities.commit(allocation.lotId(), allocation.quantity(), source, me);
            repo.answerAllocation(allocation.id(), AllocationStatus.CONFIRMED.name(), null, me);
            String quality = String.join("; ", List.of(p.qualityDescription() == null ? "" : p.qualityDescription(),
                    demand.qualityRequirements() == null ? "" : demand.qualityRequirements()).stream().filter(s -> !s.isBlank()).toList());
            String tx = repo.insertTransaction(new TransactionFields(allocation.id(), demand.buyerId(), me, allocation.lotId(),
                    allocation.quantity(), unit("KG"), allocation.price(), unit("PER_KG"), unit("VND"), quality.isBlank() ? null : quality,
                    "Deliver to " + p.deliveryLocation() + " on " + p.deliveryDate() + " (" + p.deliveryMethod() + ")",
                    allocation.terms(), allocation.createdAt()), me);
            termSheets.createFor(tx, me);
            notices.notify(demand.buyerId(), "Transaction " + tx + " formed", p.supplierName() + " confirmed the award on " + p.demandCode() + ".",
                    "/buyer/transactions/" + tx);
            notices.notify(me, "Transaction " + tx + " formed", "Next: complete the term sheet.", "/supplier/transactions/" + tx);
        } else {
            quantities.release(allocation.lotId(), allocation.quantity(), source, me);
            repo.answerAllocation(allocation.id(), AllocationStatus.DECLINED.name(), request.reason().strip(), me);
            notices.notify(demand.buyerId(), p.supplierName() + " declined the award on " + p.demandCode(),
                    "Reason: " + request.reason().strip() + ". You can add other proposals.", "/buyer/demands/" + p.demandCode());
        }
        repo.refreshAward(allocation.awardId(), me);
        return proposalView(code);
    }

    // ══ System (ProcurementJob) ══════════════════════════════════════════════

    /** Closes the demands whose submission deadline has passed. */
    @Transactional
    public int closeDue() {
        int closed = 0;
        for (String code : repo.dueDemands(Instant.now())) {
            DemandRow demand = repo.demandForUpdate(code).orElse(null);
            if (demand != null && DemandStatus.PUBLISHED.name().equals(demand.status())) {
                closeSubmissions(demand, null, null);
                closed++;
            }
        }
        return closed;
    }

    /** Allocations not confirmed in time lapse as DECLINED and free their quantity (FR-B3.1-36). */
    @Transactional
    public int lapseAllocations() {
        int lapsed = 0;
        for (UUID proposalId : repo.lapsedAllocations(Instant.now())) {
            AllocationRow a = repo.allocationOfProposalForUpdate(proposalId).orElse(null);
            if (a == null || !AllocationStatus.PENDING_SUPPLIER_CONFIRMATION.name().equals(a.status())) {
                continue;
            }
            // The quantity event needs a person (performed_by is NOT NULL): the hold is given back on behalf of the
            // buyer who made the award.
            quantities.release(a.lotId(), a.quantity(), new LotQuantityService.Source("AWARD", a.demandCode()), a.buyerId());
            repo.answerAllocation(a.id(), AllocationStatus.DECLINED.name(), "Not confirmed before the deadline", null);
            repo.refreshAward(a.awardId(), null);
            notices.notify(a.buyerId(), "An award on " + a.demandCode() + " lapsed",
                    a.supplierName() + " did not confirm in time. You can add other proposals.", "/buyer/demands/" + a.demandCode());
            notices.notify(a.supplierId(), "Your award on " + a.demandCode() + " lapsed", "It was not confirmed before the deadline.",
                    "/supplier/demands/" + a.demandCode());
            lapsed++;
        }
        return lapsed;
    }

    // ══ Rules shared by both sides ═══════════════════════════════════════════

    private void closeSubmissions(DemandRow demand, String reason, String by) {
        long live = repo.proposalsOfDemand(demand.id()).stream().filter(p -> ProposalStatus.SUBMITTED.name().equals(p.status())).count();
        String status = live > 0 ? DemandStatus.CLOSED.name() : DemandStatus.NO_PROPOSAL.name();
        repo.close(demand.id(), status, reason, by);
        notices.notify(demand.buyerId(), live > 0 ? demand.code() + " closed: " + live + " proposal" + (live == 1 ? "" : "s") + " to evaluate"
                        : demand.code() + " closed without proposals",
                live > 0 ? "Compare the proposals and choose suppliers." : "Publish it again as a new demand, or try order matching.",
                "/buyer/demands/" + demand.code());
    }

    private void openRound(ProposalRow p, List<RoundRow> rounds, Side by, TermsRequest request, String me) {
        FieldErrors errors = new FieldErrors();
        if (request.price() == null && request.quantity() == null && RequirementsText.blank(request.terms())) {
            errors.add("form", "Change the price, the quantity or the terms");
        }
        if (request.price() != null && request.price().signum() <= 0) {
            errors.add("price", "Price must be more than 0");
        }
        if (request.quantity() != null) {
            BigDecimal available = lots.find(p.lotId()).map(LotRow::available).orElse(BigDecimal.ZERO);
            if (request.quantity().signum() <= 0 || request.quantity().compareTo(available) > 0) {
                errors.add("quantity", "Between 1 and " + plain(available) + " kg (what the lot has available)");
            }
        }
        errors.throwIfAny("These terms cannot be proposed");
        int next = rounds.stream().mapToInt(RoundRow::round).max().orElse(0) + 1;
        repo.insertRound(p.id(), next, by.name(), request.price(), request.quantity(),
                RequirementsText.blank(request.terms()) ? null : request.terms().strip(),
                RequirementsText.blank(request.note()) ? null : request.note().strip(), me);
    }

    /** Why a proposal can no longer be chosen, if its lot changed (B3.1-VAL10, VAL12). */
    private String invalidReason(ProposalRow p, BigDecimal quantity) {
        LotRow lot = lots.find(p.lotId()).orElse(null);
        if (lot == null || !tradable(lot)) {
            return "The supply lot is no longer open for trading";
        }
        if (lot.available().compareTo(quantity) < 0) {
            return "The lot has only " + plain(lot.available()) + " kg available now";
        }
        return null;
    }

    private static boolean tradable(LotRow lot) {
        LocalDate today = SupplyTypes.today();
        LotStatus status = LotAssembler.status(lot, today);
        return OPEN_LOT.contains(status.name()) && LotAssembler.hiddenReason(lot, status, today) == null;
    }

    private static boolean inScope(DemandRow d, List<String> provinces) {
        if (!SupplierScope.RESTRICTED.name().equals(d.supplierScope())) {
            return true;
        }
        List<String> regions = RequirementsText.additional(d.additionalRequirements()).regions();
        Set<String> mine = provinces.stream().map(ProcurementService::fold).collect(Collectors.toSet());
        return regions.stream().map(ProcurementService::fold).anyMatch(r -> mine.stream().anyMatch(m -> m.contains(r) || r.contains(m)));
    }

    private static String fold(String value) {
        return Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}", "").replace('đ', 'd').replace('Đ', 'D')
                .toLowerCase().replaceFirst("^(tinh|thanh pho|tp\\.?)\\s+", "").strip();
    }

    private record Agreed(BigDecimal price, BigDecimal quantity, String terms) {
    }

    /** The terms after every accepted round, the proposal's own otherwise. */
    private static Agreed agreed(ProposalRow p, List<RoundRow> rounds) {
        BigDecimal price = p.unitPrice();
        BigDecimal quantity = p.quantity();
        String terms = p.additionalTerms();
        for (RoundRow r : rounds) {
            if (NegotiationStatus.ACCEPTED.name().equals(r.status())) {
                price = r.price() != null ? r.price() : price;
                quantity = r.quantity() != null ? r.quantity() : quantity;
                terms = r.terms() != null ? r.terms() : terms;
            }
        }
        return new Agreed(price, quantity, terms);
    }

    private static RoundRow pending(List<RoundRow> rounds) {
        return rounds.stream().filter(r -> NegotiationStatus.PENDING.name().equals(r.status())).findFirst().orElse(null);
    }

    private Map<UUID, List<RoundRow>> roundsOf(List<ProposalRow> proposals) {
        return repo.rounds(proposals.stream().map(ProposalRow::id).toList()).stream().collect(Collectors.groupingBy(RoundRow::proposalId));
    }

    private DemandRow own(String buyerId, String code) {
        return repo.demand(code).filter(d -> d.buyerId().equals(buyerId))
                .orElseThrow(() -> VerificationWorkflow.notFound("Demand " + code + " not found"));
    }

    private DemandRow ownForUpdate(String buyerId, String code) {
        return repo.demandForUpdate(code).filter(d -> d.buyerId().equals(buyerId))
                .orElseThrow(() -> VerificationWorkflow.notFound("Demand " + code + " not found"));
    }

    private ProposalRow buyersProposal(String buyerId, String code) {
        ProposalRow p = repo.proposalForUpdate(code).orElseThrow(() -> VerificationWorkflow.notFound("Proposal " + code + " not found"));
        own(buyerId, p.demandCode());
        return p;
    }

    private ProposalRow suppliersProposal(String supplierId, String code) {
        return repo.proposalForUpdate(code).filter(p -> p.supplierId().equals(supplierId))
                .orElseThrow(() -> VerificationWorkflow.notFound("Proposal " + code + " not found"));
    }

    private static void require(DemandRow demand, DemandStatus status, String message) {
        if (!status.name().equals(demand.status())) {
            throw VerificationWorkflow.conflict(message);
        }
    }

    private static boolean answer(AnswerRequest request, String yes, String no) {
        String value = request == null || request.answer() == null ? "" : request.answer().strip().toUpperCase();
        if (!value.equals(yes) && !value.equals(no)) {
            throw new FieldErrors().add("answer", "Answer " + yes + " or " + no).asException();
        }
        return value.equals(yes);
    }

    private static <E extends Enum<E>> E parse(Class<E> type, String value, FieldErrors errors, String field) {
        try {
            return Enum.valueOf(type, value == null ? "" : value.strip().toUpperCase());
        } catch (IllegalArgumentException e) {
            errors.add(field, "Not a valid value: " + value);
            return null;
        }
    }

    private long unit(String code) {
        return repo.unitId(code).orElseThrow(() -> new IllegalStateException("Unit " + code + " missing from the catalog"));
    }

    private static Instant startOf(LocalDate day) {
        return day.atStartOfDay(SupplyTypes.ZONE).toInstant();
    }

    private static String plain(BigDecimal value) {
        return value.stripTrailingZeros().toPlainString();
    }

    private DemandFields demandFields(DemandRequest r) {
        FieldErrors errors = new FieldErrors();
        if (r.productId() == null) {
            errors.add("productId", "Choose the product");
        } else if (!repo.productOk(r.productId(), r.varietyId())) {
            errors.add(r.varietyId() == null ? "productId" : "varietyId", "Not an active product or one of its varieties");
        }
        if (RequirementsText.blank(r.productDescription())) {
            errors.add("productDescription", "Describe the product you need");
        }
        errors.positive("quantity", r.quantity());
        if (RequirementsText.blank(r.deliveryLocation())) {
            errors.add("deliveryLocation", "Choose where to receive the goods");
        }
        LocalDate today = SupplyTypes.today();
        if (r.deliveryFrom() == null) {
            errors.add("deliveryFrom", "Choose the first delivery day");
        } else if (!r.deliveryFrom().isAfter(today)) {
            errors.add("deliveryFrom", "Delivery must be in the future");
        }
        if (r.deliveryTo() == null) {
            errors.add("deliveryTo", "Choose the last delivery day");
        } else if (r.deliveryFrom() != null && r.deliveryTo().isBefore(r.deliveryFrom())) {
            errors.add("deliveryTo", "The window ends before it starts");
        }
        if (r.budget() != null && r.budget().signum() <= 0) {
            errors.add("budget", "Budget must be more than 0, or leave it empty");
        }
        errors.maxLength("deliveryLocation", r.deliveryLocation(), 500);
        errors.throwIfAny("Some fields are not valid");
        return new DemandFields(r.productId(), r.varietyId(), r.productDescription().strip(), r.quantity(), unit("KG"),
                RequirementsText.quality(r.grade(), r.qualityNotes()), r.deliveryFrom(), r.deliveryTo(), r.deliveryLocation().strip(),
                r.budget(), r.budget() == null ? null : unit("VND"), RequirementsText.blank(r.commercialTerms()) ? null : r.commercialTerms().strip(),
                RequirementsText.additional(r.certifications(), List.of(), r.additionalRequirements()));
    }

    // ══ Views ════════════════════════════════════════════════════════════════

    private DemandView view(DemandRow d) {
        RequirementsText.Quality quality = RequirementsText.quality(d.qualityRequirements());
        RequirementsText.Additional additional = RequirementsText.additional(d.additionalRequirements());
        List<CriterionView> criteria = repo.criteria(d.id()).stream().map(c -> new CriterionView(c.type(), c.weight(), c.description())).toList();
        return new DemandView(d.id(), d.code(), d.buyerId(), d.buyerName(), d.title(), d.description(), d.productId(), d.productName(),
                d.productNameVi(), d.varietyId(), d.varietyName(), d.productDescription(), d.quantity(), d.unitCode(), quality.grade(),
                quality.notes(), d.deliveryFrom(), d.deliveryTo(), d.deliveryLocation(), d.budget(), d.commercialTerms(),
                additional.certifications(), additional.notes(), d.supplierScope(), additional.regions(), d.submissionDueAt(), criteria,
                d.status(), d.createdAt(), d.publishedAt(), d.closedAt(), d.closeReason(), d.cancelReason(), d.proposalCount());
    }

    /** The demand with its proposals and allocations: every one for the buyer (supplierId null), only its own for a supplier. */
    private DemandDetail detail(DemandRow d, String supplierId) {
        List<ProposalRow> proposals = repo.proposalsOfDemand(d.id()).stream()
                .filter(p -> supplierId == null || p.supplierId().equals(supplierId))
                .toList();
        List<AllocationView> allocations = repo.allocationsOfDemand(d.id()).stream()
                .filter(a -> supplierId == null || a.supplierId().equals(supplierId)).map(ProcurementService::allocationView).toList();
        return new DemandDetail(supplierId == null ? view(d) : view(d).withoutBudget(), proposalViews(proposals), allocations);
    }

    private ProposalView proposalView(String code) {
        return proposalViews(List.of(repo.proposal(code).orElseThrow())).get(0);
    }

    private List<ProposalView> proposalViews(List<ProposalRow> proposals) {
        List<UUID> ids = proposals.stream().map(ProposalRow::id).toList();
        Map<UUID, List<RoundRow>> rounds = repo.rounds(ids).stream().collect(Collectors.groupingBy(RoundRow::proposalId));
        Map<UUID, List<EvidenceView>> evidence = repo.evidence(ids).stream().collect(Collectors.groupingBy(
                ProcurementRepository.EvidenceRow::proposalId, Collectors.mapping(e -> new EvidenceView(e.type(), e.fileName()), Collectors.toList())));
        Map<UUID, AllocationView> awards = new HashMap<>();
        proposals.stream().map(ProposalRow::demandId).distinct()
                .forEach(demandId -> repo.allocationsOfDemand(demandId).forEach(a -> awards.put(a.proposalId(), allocationView(a))));
        return proposals.stream().map(p -> {
            List<RoundRow> own = rounds.getOrDefault(p.id(), List.of());
            Agreed agreed = agreed(p, own);
            List<RoundView> roundViews = own.stream().map(r -> new RoundView(r.round(), r.by(), r.price(), r.quantity(), r.terms(), r.note(),
                    r.status(), r.at(), r.respondedAt())).toList();
            String declaration = lots.find(p.lotId()).map(l -> l.accuracyConfirmedAt() != null ? "SELF_DECLARED" : null).orElse(null);
            return new ProposalView(p.code(), p.demandCode(), p.supplierId(), p.supplierName(), p.lotId(), p.lotCode(), p.lotGrade(), declaration,
                    p.quantity(), p.unitPrice(), p.qualityDescription(), p.deliveryDate(), p.deliveryLocation(), p.deliveryMethod(),
                    p.additionalTerms(), p.status(), p.submittedAt(), p.withdrawnAt(), p.invalidReason(), roundViews, agreed.price(),
                    agreed.quantity(), agreed.terms(), evidence.getOrDefault(p.id(), List.of()), awards.get(p.id()), p.originChecked());
        }).toList();
    }

    private static AllocationView allocationView(AllocationRow a) {
        return new AllocationView(a.id(), a.demandCode(), a.proposalCode(), a.supplierId(), a.supplierName(), a.lotCode(), a.quantity(),
                a.price(), a.terms(), a.negotiated(), a.status(), a.createdAt(), a.due(), a.respondedAt(), a.declineReason(), a.transactionCode());
    }

}

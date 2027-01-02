package com.agrisupply.platform.service;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.agrisupply.platform.domain.AuctionTypes.AuctionAllocationStatus;
import com.agrisupply.platform.domain.AuctionTypes.AuctionStatus;
import com.agrisupply.platform.domain.AuctionTypes.BidStatus;
import com.agrisupply.platform.domain.AuctionTypes.EndReason;
import com.agrisupply.platform.domain.PlatformRule;
import com.agrisupply.platform.domain.SupplyTypes;
import com.agrisupply.platform.domain.SupplyTypes.LotStatus;
import com.agrisupply.platform.dto.AuctionDtos.AllocateRequest;
import com.agrisupply.platform.dto.AuctionDtos.AllocationAnswer;
import com.agrisupply.platform.dto.AuctionDtos.AllocationInput;
import com.agrisupply.platform.dto.AuctionDtos.AuctionAllocationView;
import com.agrisupply.platform.dto.AuctionDtos.AuctionBundle;
import com.agrisupply.platform.dto.AuctionDtos.AuctionReasonRequest;
import com.agrisupply.platform.dto.AuctionDtos.AuctionRequest;
import com.agrisupply.platform.dto.AuctionDtos.AuctionView;
import com.agrisupply.platform.dto.AuctionDtos.BidChange;
import com.agrisupply.platform.dto.AuctionDtos.BidRequest;
import com.agrisupply.platform.dto.AuctionDtos.BidView;
import com.agrisupply.platform.exception.FieldErrors;
import com.agrisupply.platform.repository.AuctionRepository;
import com.agrisupply.platform.repository.AuctionRepository.AllocationRow;
import com.agrisupply.platform.repository.AuctionRepository.AuctionFields;
import com.agrisupply.platform.repository.AuctionRepository.AuctionRow;
import com.agrisupply.platform.repository.AuctionRepository.BidChangeRow;
import com.agrisupply.platform.repository.AuctionRepository.BidRow;
import com.agrisupply.platform.repository.AuctionRepository.TransactionFields;
import com.agrisupply.platform.repository.SupplyLotRepository;
import com.agrisupply.platform.repository.SupplyLotRepository.LotRow;

/**
 * Supplier-led auctions (SRD03 B3.2). The supplier drafts and publishes an auction on one of its lots (the quantity is
 * reserved), verified buyers send sealed bids while it is open, the supplier chooses bids and how much each gets once it
 * has ended, and each chosen buyer confirms (commit, forms a trade transaction) or declines. What is not confirmed goes
 * back to the lot when the auction closes.
 */
@Service
public class AuctionService {

    private static final Set<String> OPEN_LOT = Set.of(LotStatus.PUBLISHED.name(), LotStatus.PARTIALLY_RESERVED.name());
    private static final Duration MIN_BIDDING = Duration.ofMinutes(10);

    private final UserService users;
    private final AuctionRepository repo;
    private final SupplyLotRepository lots;
    private final LotQuantityService quantities;
    private final VerificationGateService gate;
    private final PlatformRuleService rules;
    private final NotificationService notices;
    private final TermSheetService termSheets;

    public AuctionService(UserService users, AuctionRepository repo, SupplyLotRepository lots, LotQuantityService quantities,
                          VerificationGateService gate, PlatformRuleService rules, NotificationService notices,
                          TermSheetService termSheets) {
        this.users = users;
        this.repo = repo;
        this.lots = lots;
        this.quantities = quantities;
        this.gate = gate;
        this.rules = rules;
        this.notices = notices;
        this.termSheets = termSheets;
    }

    // ══ Supplier ═════════════════════════════════════════════════════════════

    @Transactional
    public AuctionBundle supplierBundle(Jwt jwt) {
        String me = users.sync(jwt).id();
        return new AuctionBundle(repo.auctionsOfSupplier(me).stream().map(AuctionService::view).toList(),
                bidViews(repo.bidsOfSupplier(me)), repo.allocationsOfSupplier(me).stream().map(AuctionService::view).toList());
    }

    @Transactional
    public AuctionBundle supplierAuction(Jwt jwt, String code) {
        String me = users.sync(jwt).id();
        return detail(owned(me, code));
    }

    /** B3.2.1: a draft needs no verification; the lot must be the supplier's own and open for trading. */
    @Transactional
    public AuctionBundle create(Jwt jwt, AuctionRequest request) {
        String me = users.sync(jwt).id();
        String code = repo.insertAuction(me, fields(me, request, null));
        return detail(owned(me, code));
    }

    @Transactional
    public AuctionBundle update(Jwt jwt, String code, AuctionRequest request) {
        String me = users.sync(jwt).id();
        AuctionRow auction = ownedForUpdate(me, code);
        require(auction, "Only a draft can be edited", AuctionStatus.DRAFT);
        repo.updateAuction(auction.id(), fields(me, request, null), me);
        return detail(owned(me, code));
    }

    @Transactional
    public void delete(Jwt jwt, String code) {
        String me = users.sync(jwt).id();
        AuctionRow auction = ownedForUpdate(me, code);
        require(auction, "Only a draft can be deleted", AuctionStatus.DRAFT);
        repo.deleteDraft(auction.id());
    }

    /** B3.2.2: reserves the auctioned quantity on the lot; opens now or at the start time. */
    @Transactional
    public AuctionBundle publish(Jwt jwt, String code) {
        String me = users.sync(jwt).id();
        gate.requireVerifiedSupplier(me);
        AuctionRow auction = ownedForUpdate(me, code);
        require(auction, "Only a draft can be published", AuctionStatus.DRAFT);
        AuctionRequest again = new AuctionRequest(auction.lotId(), auction.name(), auction.description(), auction.quantity(),
                auction.minimumBidQuantity(), auction.startingPrice(), auction.startAt(), auction.endAt(),
                auction.deliveryLocation(), auction.deliveryTerms(), auction.additionalConditions());
        fields(me, again, Instant.now());
        quantities.reserve(auction.lotId(), auction.quantity(), source(code), me);
        boolean open = !auction.startAt().isAfter(Instant.now());
        repo.publish(auction.id(), (open ? AuctionStatus.ACTIVE : AuctionStatus.SCHEDULED).name(), me);
        return detail(owned(me, code));
    }

    /** B3.2.6: cancel a scheduled or open auction; the hold goes back to the lot and bidders are told. */
    @Transactional
    public AuctionBundle cancel(Jwt jwt, String code, AuctionReasonRequest request) {
        String me = users.sync(jwt).id();
        AuctionRow auction = ownedForUpdate(me, code);
        require(auction, "Only a scheduled or open auction can be cancelled", AuctionStatus.SCHEDULED, AuctionStatus.ACTIVE);
        String reason = reason(request, "Give a reason; bidders are told");
        giveBack(auction, auction.quantity(), me);
        repo.cancel(auction.id(), reason, me);
        for (String buyer : new HashSet<>(repo.rejectSubmitted(auction.id(), me))) {
            notices.notify(buyer, "Auction " + code + " was cancelled", "Reason: " + reason + ".", "/buyer/auctions/" + code);
        }
        return detail(owned(me, code));
    }

    /** B3.2.4-A1: the supplier ends an open auction before its end time. */
    @Transactional
    public AuctionBundle endEarly(Jwt jwt, String code, AuctionReasonRequest request) {
        String me = users.sync(jwt).id();
        AuctionRow auction = ownedForUpdate(me, code);
        require(auction, "Only an open auction can end early", AuctionStatus.ACTIVE);
        reason(request, "Give a reason");
        finishBidding(auction, EndReason.SUPPLIER_EARLY_END, me);
        return detail(owned(me, code));
    }

    /** B3.2.4 / B3.2.5: choose bids and how much each gets; also used to choose replacements after a decline. */
    @Transactional
    public AuctionBundle allocate(Jwt jwt, String code, AllocateRequest request) {
        String me = users.sync(jwt).id();
        gate.requireVerifiedSupplier(me);
        AuctionRow auction = ownedForUpdate(me, code);
        require(auction, "Bids can be chosen once the auction has ended", AuctionStatus.ENDED, AuctionStatus.PENDING_CONFIRMATION);
        List<AllocationInput> chosen = request == null || request.allocations() == null ? List.of()
                : request.allocations().stream().filter(a -> a.bidId() != null && a.quantity() != null && a.quantity().signum() > 0).toList();
        FieldErrors errors = new FieldErrors();
        if (chosen.isEmpty()) {
            errors.add("form", "Give a quantity to at least one bid");
        }
        Map<UUID, BidRow> bids = repo.bidsOfAuction(auction.id()).stream().collect(Collectors.toMap(BidRow::id, b -> b));
        BigDecimal total = BigDecimal.ZERO;
        for (AllocationInput input : chosen) {
            BidRow bid = bids.get(input.bidId());
            String key = input.bidId().toString();
            if (bid == null || !Set.of(BidStatus.SUBMITTED.name(), BidStatus.REJECTED.name()).contains(bid.status())) {
                errors.add(key, "This bid cannot be chosen");
            } else if (input.quantity().compareTo(bid.quantity()) > 0) {
                errors.add(key, "At most the " + plain(bid.quantity()) + " kg bid");
            }
            total = total.add(input.quantity());
        }
        BigDecimal live = repo.allocationsOfAuction(auction.id()).stream()
                .filter(a -> Set.of(AuctionAllocationStatus.PENDING_CONFIRMATION.name(), AuctionAllocationStatus.CONFIRMED.name()).contains(a.status()))
                .map(AllocationRow::quantity).reduce(BigDecimal.ZERO, BigDecimal::add);
        if (live.add(total).compareTo(auction.quantity()) > 0) {
            errors.add("form", "Total " + plain(live.add(total)) + " kg is more than the " + plain(auction.quantity()) + " kg auctioned");
        }
        errors.throwIfAny("These bids cannot be chosen");
        Instant due = Instant.now().plus(Duration.ofMinutes(rules.value(PlatformRule.CONFIRMATION_HOURS).multiply(BigDecimal.valueOf(60)).longValue()));
        boolean first = AuctionStatus.ENDED.name().equals(auction.status());
        Set<UUID> chosenIds = chosen.stream().map(AllocationInput::bidId).collect(Collectors.toSet());
        for (AllocationInput input : chosen) {
            BidRow bid = bids.get(input.bidId());
            repo.insertAllocation(bid.id(), auction.id(), bid.buyerId(), input.quantity(), bid.price(), due, me);
            repo.setBidStatus(bid.id(), BidStatus.ACCEPTED.name(), me);
            notices.notify(bid.buyerId(), "You won " + plain(input.quantity()) + " kg on " + code,
                    "Confirm within " + plain(rules.value(PlatformRule.CONFIRMATION_HOURS)) + " h at " + plain(bid.price()) + " VND/kg.",
                    "/buyer/auctions/" + code);
        }
        if (first) {
            bids.values().stream().filter(b -> BidStatus.SUBMITTED.name().equals(b.status()) && !chosenIds.contains(b.id()))
                    .forEach(b -> {
                        repo.setBidStatus(b.id(), BidStatus.REJECTED.name(), me);
                        notices.notify(b.buyerId(), "Your bid on " + code + " was not selected", auction.supplierName() + " chose other bids.",
                                "/buyer/auctions/" + code);
                    });
        }
        repo.setStatus(auction.id(), AuctionStatus.PENDING_CONFIRMATION.name(), me);
        return detail(owned(me, code));
    }

    /** Close with what is confirmed and give the rest back to the lot. */
    @Transactional
    public AuctionBundle finish(Jwt jwt, String code) {
        String me = users.sync(jwt).id();
        AuctionRow auction = ownedForUpdate(me, code);
        require(auction, "Nothing to finish", AuctionStatus.PENDING_CONFIRMATION);
        List<AllocationRow> allocations = repo.allocationsOfAuction(auction.id());
        if (allocations.stream().anyMatch(a -> AuctionAllocationStatus.PENDING_CONFIRMATION.name().equals(a.status()))) {
            throw VerificationWorkflow.conflict("Wait for the buyers who still have to confirm");
        }
        close(auction, allocations, me);
        return detail(owned(me, code));
    }

    // ══ Buyer ════════════════════════════════════════════════════════════════

    @Transactional
    public AuctionBundle buyerBundle(Jwt jwt) {
        String me = users.sync(jwt).id();
        return new AuctionBundle(repo.auctionsForBuyer(me).stream().map(AuctionService::view).toList(),
                bidViews(repo.bidsOfBuyer(me)), repo.allocationsOfBuyer(me).stream().map(AuctionService::view).toList());
    }

    @Transactional
    public AuctionBundle buyerAuction(Jwt jwt, String code) {
        String me = users.sync(jwt).id();
        AuctionRow auction = visible(me, code);
        return new AuctionBundle(List.of(view(auction)),
                bidViews(repo.bidsOfBuyer(me).stream().filter(b -> b.auctionId().equals(auction.id())).toList()),
                repo.allocationsOfBuyer(me).stream().filter(a -> a.auctionId().equals(auction.id())).map(AuctionService::view).toList());
    }

    /** B3.2.3: one live bid per buyer; a second submit updates it and keeps the old price and quantity. */
    @Transactional
    public AuctionBundle bid(Jwt jwt, String code, BidRequest request) {
        String me = users.sync(jwt).id();
        gate.requireVerifiedBuyer(me);
        AuctionRow auction = repo.auctionForUpdate(code).orElseThrow(() -> VerificationWorkflow.notFound("Auction " + code + " not found"));
        if (!AuctionStatus.ACTIVE.name().equals(auction.status()) || !Instant.now().isBefore(auction.endAt())) {
            throw VerificationWorkflow.conflict("This auction is not taking bids");
        }
        FieldErrors errors = new FieldErrors();
        if (request.price() == null || request.price().compareTo(auction.startingPrice()) < 0) {
            errors.add("price", "At least the starting price, " + plain(auction.startingPrice()) + " VND/kg");
        }
        if (request.quantity() == null || request.quantity().compareTo(auction.minimumBidQuantity()) < 0
                || request.quantity().compareTo(auction.quantity()) > 0) {
            errors.add("quantity", "Between " + plain(auction.minimumBidQuantity()) + " and " + plain(auction.quantity()) + " kg");
        }
        errors.throwIfAny("This bid cannot be sent");
        String preference = blank(request.deliveryPreference()) ? null : request.deliveryPreference().strip();
        String conditions = blank(request.conditions()) ? null : request.conditions().strip();
        BidRow live = repo.liveBidForUpdate(auction.id(), me).orElse(null);
        if (live != null && !BidStatus.SUBMITTED.name().equals(live.status())) {
            throw VerificationWorkflow.conflict("Your bid can no longer be changed");
        }
        if (live == null) {
            repo.insertBid(auction.id(), me, request.price(), request.quantity(), preference, conditions);
            notices.notify(auction.supplierId(), "New bid on " + code, "A buyer bid on " + auction.name() + ".", "/supplier/auctions/" + code);
        } else {
            repo.updateBid(live, request.price(), request.quantity(), preference, conditions, me);
        }
        return buyerAuction(jwt, code);
    }

    @Transactional
    public AuctionBundle withdraw(Jwt jwt, String code) {
        String me = users.sync(jwt).id();
        AuctionRow auction = repo.auctionForUpdate(code).orElseThrow(() -> VerificationWorkflow.notFound("Auction " + code + " not found"));
        BidRow live = repo.liveBidForUpdate(auction.id(), me).orElse(null);
        if (!AuctionStatus.ACTIVE.name().equals(auction.status()) || live == null || !BidStatus.SUBMITTED.name().equals(live.status())) {
            throw VerificationWorkflow.conflict("Bids can only be withdrawn while the auction is open");
        }
        repo.setBidStatus(live.id(), BidStatus.WITHDRAWN.name(), me);
        return buyerAuction(jwt, code);
    }

    /** B3.2.5: confirm (commit, forms the transaction) or decline what the supplier allocated. */
    @Transactional
    public AuctionBundle answer(Jwt jwt, UUID allocationId, AllocationAnswer request) {
        String me = users.sync(jwt).id();
        AllocationRow allocation = repo.allocationForUpdate(allocationId).filter(a -> a.buyerId().equals(me))
                .orElseThrow(() -> VerificationWorkflow.notFound("Allocation not found"));
        if (!AuctionAllocationStatus.PENDING_CONFIRMATION.name().equals(allocation.status())) {
            throw VerificationWorkflow.conflict("This result can no longer be answered");
        }
        String answer = request == null || request.answer() == null ? "" : request.answer().strip().toUpperCase();
        if (!Set.of("CONFIRM", "DECLINE").contains(answer)) {
            throw new FieldErrors().add("answer", "Answer CONFIRM or DECLINE").asException();
        }
        boolean confirm = "CONFIRM".equals(answer);
        if (!confirm && blank(request.reason())) {
            throw new FieldErrors().add("reason", "Tell the supplier why you decline").asException();
        }
        if (confirm && allocation.due() != null && Instant.now().isAfter(allocation.due())) {
            throw VerificationWorkflow.conflict("The confirmation deadline has passed");
        }
        AuctionRow auction = repo.auctionForUpdate(allocation.auctionCode()).orElseThrow();
        if (confirm) {
            gate.requireVerifiedBuyer(me);
            quantities.commit(auction.lotId(), allocation.quantity(), source(auction.code()), me);
            repo.answerAllocation(allocation.id(), AuctionAllocationStatus.CONFIRMED.name(), me);
            repo.setBidStatus(allocation.bidId(), BidStatus.CONFIRMED.name(), me);
            String tx = repo.insertTransaction(new TransactionFields(allocation.id(), me, auction.supplierId(), auction.lotId(),
                    allocation.quantity(), unit("KG"), allocation.price(), unit("PER_KG"), unit("VND"),
                    auction.grade() == null ? null : "Grade " + auction.grade(),
                    auction.deliveryLocation() + (blank(auction.deliveryTerms()) ? "" : "; " + auction.deliveryTerms()),
                    auction.additionalConditions(), allocation.createdAt()), me);
            termSheets.createFor(tx, me);
            notices.notify(auction.supplierId(), "Transaction " + tx + " formed",
                    allocation.buyerName() + " confirmed " + plain(allocation.quantity()) + " kg on " + auction.code() + ".",
                    "/supplier/transactions/" + tx);
            notices.notify(me, "Transaction " + tx + " formed", "Next: complete the term sheet.", "/buyer/transactions/" + tx);
        } else {
            repo.answerAllocation(allocation.id(), AuctionAllocationStatus.DECLINED.name(), me);
            repo.setBidStatus(allocation.bidId(), BidStatus.DECLINED.name(), me);
            notices.notify(auction.supplierId(), allocation.buyerName() + " declined on " + auction.code(),
                    "Reason: " + request.reason().strip() + ". You can choose a replacement bid.", "/supplier/auctions/" + auction.code());
        }
        maybeComplete(auction, me);
        return buyerAuction(jwt, auction.code());
    }

    // ══ System (AuctionJob) ══════════════════════════════════════════════════

    /** Opens scheduled auctions whose start time has come and ends open ones whose end time has passed. */
    @Transactional
    public int tick() {
        int changed = 0;
        Instant now = Instant.now();
        for (String code : repo.dueToOpen(now)) {
            AuctionRow auction = repo.auctionForUpdate(code).orElse(null);
            if (auction != null && AuctionStatus.SCHEDULED.name().equals(auction.status())) {
                repo.setStatus(auction.id(), AuctionStatus.ACTIVE.name(), null);
                changed++;
            }
        }
        for (String code : repo.dueToEnd(now)) {
            AuctionRow auction = repo.auctionForUpdate(code).orElse(null);
            if (auction != null && AuctionStatus.ACTIVE.name().equals(auction.status())) {
                finishBidding(auction, EndReason.SCHEDULED_END, null);
                changed++;
            }
        }
        return changed;
    }

    /** Allocations not confirmed in time expire; the supplier may choose a replacement. */
    @Transactional
    public int lapseAllocations() {
        int lapsed = 0;
        for (UUID id : repo.lapsedAllocations(Instant.now())) {
            AllocationRow allocation = repo.allocationForUpdate(id).orElse(null);
            if (allocation == null || !AuctionAllocationStatus.PENDING_CONFIRMATION.name().equals(allocation.status())) {
                continue;
            }
            repo.answerAllocation(id, AuctionAllocationStatus.EXPIRED.name(), null);
            repo.setBidStatus(allocation.bidId(), BidStatus.EXPIRED.name(), null);
            AuctionRow auction = repo.auctionForUpdate(allocation.auctionCode()).orElseThrow();
            notices.notify(allocation.buyerId(), "Your result on " + auction.code() + " expired", "It was not confirmed before the deadline.",
                    "/buyer/auctions/" + auction.code());
            notices.notify(auction.supplierId(), "A result on " + auction.code() + " expired",
                    allocation.buyerName() + " did not confirm in time. You can choose a replacement bid.", "/supplier/auctions/" + auction.code());
            maybeComplete(auction, auction.supplierId());
            lapsed++;
        }
        return lapsed;
    }

    // ══ Rules ════════════════════════════════════════════════════════════════

    private void finishBidding(AuctionRow auction, EndReason reason, String by) {
        repo.end(auction.id(), reason.name(), by);
        long live = repo.bidsOfAuction(auction.id()).stream().filter(b -> BidStatus.SUBMITTED.name().equals(b.status())).count();
        if (live == 0) {
            giveBack(auction, auction.quantity(), auction.supplierId());
            repo.setStatus(auction.id(), AuctionStatus.NO_WINNER.name(), by);
            notices.notify(auction.supplierId(), auction.code() + " ended without bids", "The held quantity is back on the lot.",
                    "/supplier/auctions/" + auction.code());
        } else {
            notices.notify(auction.supplierId(), auction.code() + " ended: " + live + " bid" + (live == 1 ? "" : "s"),
                    "Choose who gets how much.", "/supplier/auctions/" + auction.code());
        }
    }

    /** Done when nothing waits and either everything is confirmed or no bid is left to choose (FR-B3.2-34). */
    private void maybeComplete(AuctionRow auction, String by) {
        List<AllocationRow> allocations = repo.allocationsOfAuction(auction.id());
        if (allocations.stream().anyMatch(a -> AuctionAllocationStatus.PENDING_CONFIRMATION.name().equals(a.status()))) {
            return;
        }
        BigDecimal confirmed = confirmed(allocations);
        boolean spare = repo.bidsOfAuction(auction.id()).stream().anyMatch(b -> BidStatus.REJECTED.name().equals(b.status()));
        if (confirmed.compareTo(auction.quantity()) >= 0 || !spare) {
            close(auction, allocations, by);
        }
    }

    private void close(AuctionRow auction, List<AllocationRow> allocations, String by) {
        BigDecimal confirmed = confirmed(allocations);
        BigDecimal rest = auction.quantity().subtract(confirmed);
        if (rest.signum() > 0) {
            giveBack(auction, rest, by != null ? by : auction.supplierId());
        }
        repo.setStatus(auction.id(), (confirmed.signum() > 0 ? AuctionStatus.COMPLETED : AuctionStatus.NO_WINNER).name(), by);
    }

    /**
     * Gives the unsold part back to the lot, never more than the lot still holds: older data (or a lot edited since) may
     * hold less than the auction quantity, and a failed release would roll back the whole job run.
     */
    private void giveBack(AuctionRow auction, BigDecimal quantity, String actor) {
        BigDecimal held = lots.find(auction.lotId()).map(LotRow::reserved).orElse(BigDecimal.ZERO);
        BigDecimal release = quantity.min(held);
        if (release.signum() > 0) {
            quantities.release(auction.lotId(), release, source(auction.code()), actor);
        }
    }

    private static BigDecimal confirmed(List<AllocationRow> allocations) {
        return allocations.stream().filter(a -> AuctionAllocationStatus.CONFIRMED.name().equals(a.status()))
                .map(AllocationRow::quantity).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** Validates a draft; with publishAt set, also the rules that apply when it goes live. */
    private AuctionFields fields(String supplierId, AuctionRequest r, Instant publishAt) {
        FieldErrors errors = new FieldErrors();
        LotRow lot = r.lotId() == null ? null : lots.find(r.lotId()).filter(l -> l.supplierId().equals(supplierId)).orElse(null);
        if (lot == null) {
            errors.add("lotId", "Choose one of your lots");
        } else if (!tradable(lot)) {
            errors.add("lotId", "Choose a published lot with kilograms free");
        }
        if (blank(r.name())) {
            errors.add("name", "Name the auction");
        }
        if (r.quantity() == null || r.quantity().signum() <= 0) {
            errors.add("quantity", "Enter the quantity");
        } else if (lot != null && r.quantity().compareTo(lot.available()) > 0) {
            errors.add("quantity", "Only " + plain(lot.available()) + " kg of this lot is free");
        }
        if (r.minimumBidQuantity() == null || r.minimumBidQuantity().signum() <= 0
                || r.quantity() != null && r.minimumBidQuantity().compareTo(r.quantity()) > 0) {
            errors.add("minimumBidQuantity", "Between 1 kg and the auction quantity");
        }
        if (r.startingPrice() == null || r.startingPrice().signum() <= 0) {
            errors.add("startingPrice", "Enter the starting price");
        }
        if (r.startAt() == null) {
            errors.add("startAt", "When does bidding open?");
        }
        if (r.endAt() == null || r.startAt() != null && !r.endAt().isAfter(r.startAt())) {
            errors.add("endAt", "Must end after it starts");
        } else if (publishAt != null && r.endAt().isBefore(publishAt.plus(MIN_BIDDING))) {
            errors.add("endAt", "Leave at least 10 minutes for bids");
        }
        if (blank(r.deliveryLocation())) {
            errors.add("deliveryLocation", "Where is it handed over?");
        }
        errors.throwIfAny("This auction cannot be saved");
        return new AuctionFields(r.lotId(), r.name().strip(), blank(r.description()) ? null : r.description().strip(), r.startingPrice(),
                unit("VND"), unit("PER_KG"), r.quantity(), r.minimumBidQuantity(), r.startAt(), r.endAt(), r.deliveryLocation().strip(),
                blank(r.deliveryTerms()) ? null : r.deliveryTerms().strip(),
                blank(r.additionalConditions()) ? null : r.additionalConditions().strip());
    }

    private static boolean tradable(LotRow lot) {
        LocalDate today = SupplyTypes.today();
        LotStatus status = LotAssembler.status(lot, today);
        return OPEN_LOT.contains(status.name()) && LotAssembler.hiddenReason(lot, status, today) == null;
    }

    private AuctionRow owned(String supplierId, String code) {
        return repo.auction(code).filter(a -> a.supplierId().equals(supplierId))
                .orElseThrow(() -> VerificationWorkflow.notFound("Auction " + code + " not found"));
    }

    private AuctionRow ownedForUpdate(String supplierId, String code) {
        return repo.auctionForUpdate(code).filter(a -> a.supplierId().equals(supplierId))
                .orElseThrow(() -> VerificationWorkflow.notFound("Auction " + code + " not found"));
    }

    /** Buyers see published auctions; drafts stay with the supplier. */
    private AuctionRow visible(String buyerId, String code) {
        return repo.auction(code).filter(a -> !AuctionStatus.DRAFT.name().equals(a.status()))
                .orElseThrow(() -> VerificationWorkflow.notFound("Auction " + code + " not found"));
    }

    private AuctionBundle detail(AuctionRow auction) {
        return new AuctionBundle(List.of(view(auction)), bidViews(repo.bidsOfAuction(auction.id())),
                repo.allocationsOfAuction(auction.id()).stream().map(AuctionService::view).toList());
    }

    private static void require(AuctionRow auction, String message, AuctionStatus... allowed) {
        for (AuctionStatus status : allowed) {
            if (status.name().equals(auction.status())) {
                return;
            }
        }
        throw VerificationWorkflow.conflict(message);
    }

    private static String reason(AuctionReasonRequest request, String message) {
        if (request == null || blank(request.reason())) {
            throw new FieldErrors().add("reason", message).asException();
        }
        return request.reason().strip();
    }

    private static LotQuantityService.Source source(String code) {
        return new LotQuantityService.Source("AUCTION", code);
    }

    private long unit(String code) {
        return repo.unitId(code).orElseThrow(() -> new IllegalStateException("Unit " + code + " missing from the catalog"));
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }

    private static String plain(BigDecimal value) {
        return value == null ? "0" : value.stripTrailingZeros().toPlainString();
    }

    // ── Views ──────────────────────────────────────────────────────────────

    private static AuctionView view(AuctionRow a) {
        return new AuctionView(a.code(), a.name(), a.description(), a.lotId(), a.lotCode(), a.supplierName(), a.supplierId(), a.productName(),
                a.varietyName(), a.grade(), a.province(), a.quantity(), a.minimumBidQuantity(), a.startingPrice(), a.startAt(),
                a.endAt(), a.endedAt(), a.endReason(), a.deliveryLocation(), a.deliveryTerms(), a.additionalConditions(), a.status(),
                a.cancelReason(), a.publishedAt(), a.createdAt(), a.bidders(), a.confirmed(), a.highestPrice(), a.originChecked());
    }

    private static AuctionAllocationView view(AllocationRow a) {
        return new AuctionAllocationView(a.id(), a.auctionCode(), a.bidId(), bidCode(a.bidId()), a.buyerName(), a.buyerId(), a.quantity(), a.price(),
                a.status(), a.due(), a.confirmedAt(), a.createdAt(), a.updatedAt(), a.transactionCode());
    }

    private List<BidView> bidViews(List<BidRow> bids) {
        Map<UUID, List<BidChangeRow>> changes = repo.bidChanges(bids.stream().map(BidRow::id).toList()).stream()
                .collect(Collectors.groupingBy(BidChangeRow::bidId));
        return bids.stream().map(b -> new BidView(b.id(), bidCode(b.id()), b.auctionCode(), b.buyerName(), b.buyerId(), b.price(), b.quantity(),
                b.deliveryPreference(), b.conditions(), b.status(), b.submittedAt(), b.updatedAt(),
                changes.getOrDefault(b.id(), List.of()).stream()
                        .map(c -> new BidChange(c.no(), c.oldPrice(), c.oldQuantity(), c.changedAt())).toList())).toList();
    }

    /** Bids have no business code in the design; a short form of the id is shown instead. */
    private static String bidCode(UUID id) {
        return "BD-" + id.toString().substring(0, 8).toUpperCase();
    }
}

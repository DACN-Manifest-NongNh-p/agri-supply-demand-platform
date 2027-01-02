package com.agrisupply.platform.service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.dto.ProfileDtos.PublicAreaItemView;
import com.agrisupply.platform.dto.ProfileDtos.PublicDemandItemView;
import com.agrisupply.platform.dto.ProfileDtos.PublicLotItemView;
import com.agrisupply.platform.dto.ProfileDtos.SharedTradeItemView;
import com.agrisupply.platform.dto.ProfileDtos.UnlockedContactView;
import com.agrisupply.platform.dto.ProfileDtos.UserCardView;
import com.agrisupply.platform.dto.ProfileDtos.UserPublicProfileView;
import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.repository.BuyerRepository;
import com.agrisupply.platform.repository.BuyerRepository.BuyerRow;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplierRepository.SupplierRow;
import com.agrisupply.platform.repository.UserPublicProfileRepository;
import com.agrisupply.platform.repository.UserPublicProfileRepository.AccountRow;

/**
 * What one signed-in user sees of a supplier or buyer (USR-02). Private fields are left out here, not on the page:
 * no identity numbers, papers, street addresses of areas or map positions for anyone, and contact details only for
 * coordinators, admins and the partner of an active contract.
 */
@Service
public class UserPublicProfileService {

    private final UserService users;
    private final UserPublicProfileRepository repo;
    private final SupplierRepository suppliers;
    private final BuyerRepository buyers;
    private final PersonalProfileService personal;

    public UserPublicProfileService(UserService users, UserPublicProfileRepository repo, SupplierRepository suppliers,
                                    BuyerRepository buyers, PersonalProfileService personal) {
        this.users = users;
        this.repo = repo;
        this.suppliers = suppliers;
        this.buyers = buyers;
        this.personal = personal;
    }

    @Transactional
    public UserCardView card(Jwt jwt, String userId) {
        return read(users.sync(jwt), userId).card();
    }

    @Transactional
    public UserPublicProfileView publicProfile(Jwt jwt, String userId) {
        return read(users.sync(jwt), userId);
    }

    private UserPublicProfileView read(UserView viewer, String userId) {
        AccountRow target = repo.account(userId).orElseThrow(UserPublicProfileService::notFound);
        String role = tradingRole(target);
        boolean self = viewer.id().equals(userId);
        boolean staff = viewer.roles().contains("COORDINATOR") || viewer.roles().contains("ADMIN");
        // The owner previews what a stranger sees, so their own contact details stay closed.
        boolean unlocked = !self && (staff || repo.hasActiveContractBetween(viewer.id(), userId));
        return "SUPPLIER".equals(role) ? supplier(viewer, target, self, staff, unlocked) : buyer(viewer, target, self, staff, unlocked);
    }

    /** Only suppliers and buyers have a public profile. */
    private static String tradingRole(AccountRow account) {
        if (account.roles().contains("COORDINATOR") || account.roles().contains("ADMIN")) {
            throw notFound();
        }
        if (account.roles().contains("SUPPLIER")) {
            return "SUPPLIER";
        }
        if (account.roles().contains("BUYER")) {
            return "BUYER";
        }
        if (account.roles().isEmpty() && account.accountType() != null) {
            return account.accountType();
        }
        throw notFound();
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Partner profile not found");
    }

    private UserPublicProfileView supplier(UserView viewer, AccountRow target, boolean self, boolean staff, boolean unlocked) {
        String id = target.id();
        SupplierRow s = suppliers.find(id).orElse(null);
        String status = s == null ? "NOT_SUBMITTED" : s.review().status();
        boolean verified = "VERIFIED".equals(status);
        // Until verified, others see only the name (USR02 F02-A2).
        boolean open = verified || staff;
        List<PublicAreaItemView> areas = open ? repo.publicAreas(id) : List.of();
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        List<PublicLotItemView> lots = open ? repo.openLots(id, today) : List.of();
        UnlockedContactView contact = unlocked && s != null
                ? new UnlockedContactView(s.contactName(), s.contactPhone(), s.contactEmail(), s.address(), s.taxCode())
                : null;
        UserCardView card = new UserCardView(id, "SUPPLIER", name(s == null ? null : s.legalName(), target, staff),
                personal.avatarUrl(id), open && s != null ? s.supplierType() : null,
                areas.isEmpty() ? null : areas.get(0).province(), target.memberSince(), verified, staff ? status : null,
                (int) areas.stream().filter(PublicAreaItemView::originVerified).count(), areas.size(),
                open ? repo.openLotCount(id, today) : 0, 0, repo.confirmedTrades(id), unlocked,
                contact == null ? null : contact.contactPhone());
        return new UserPublicProfileView(card, self, staff ? target.enabled() : null,
                verified ? s.review().verifiedAt() : null, null, null, null, null, contact, areas, lots, List.of(),
                shared(viewer, id, staff, unlocked));
    }

    private UserPublicProfileView buyer(UserView viewer, AccountRow target, boolean self, boolean staff, boolean unlocked) {
        String id = target.id();
        BuyerRow b = buyers.find(id).orElse(null);
        String status = b == null ? "NOT_SUBMITTED" : b.review().status();
        boolean verified = "VERIFIED".equals(status);
        boolean open = (verified || staff) && b != null;
        List<PublicDemandItemView> demands = open ? repo.openDemands(id) : List.of();
        UnlockedContactView contact = unlocked && b != null
                ? new UnlockedContactView(b.repName(), b.businessPhone(), b.businessEmail(), PersonalProfileService.address(b), b.taxCode())
                : null;
        UserCardView card = new UserCardView(id, "BUYER", name(b == null ? null : b.businessName(), target, staff),
                personal.avatarUrl(id), open ? b.businessType() : null, open ? b.province() : null, target.memberSince(),
                verified, staff ? status : null, 0, 0, 0, open ? repo.openDemandCount(id) : 0, repo.confirmedTrades(id),
                unlocked, contact == null ? null : contact.contactPhone());
        return new UserPublicProfileView(card, self, staff ? target.enabled() : null,
                verified ? b.review().verifiedAt() : null, open ? b.industry() : null, open ? b.businessDescription() : null,
                open ? b.website() : null, open ? b.expectedPurchaseVolume() : null, contact, List.of(), List.of(), demands,
                shared(viewer, id, staff, unlocked));
    }

    /** Listed once an active contract links the two (USR02-FR-08); coordinators and admins have their own screens. */
    private List<SharedTradeItemView> shared(UserView viewer, String targetId, boolean staff, boolean unlocked) {
        return unlocked && !staff ? repo.sharedTrades(viewer.id(), targetId) : List.of();
    }

    /** The legal or business name, else the account's full name; only staff ever fall back to the username. */
    private static String name(String declared, AccountRow account, boolean staff) {
        String full = Stream.of(account.lastName(), account.firstName()).filter(part -> part != null && !part.isBlank())
                .collect(Collectors.joining(" "));
        return VerificationRules.firstOf(declared, full.isEmpty() ? null : full, staff ? account.username() : null);
    }
}

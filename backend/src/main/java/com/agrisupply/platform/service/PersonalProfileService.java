package com.agrisupply.platform.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.dto.ProfileDtos.AccountBlockView;
import com.agrisupply.platform.dto.ProfileDtos.AvatarView;
import com.agrisupply.platform.dto.ProfileDtos.OperatingBlockView;
import com.agrisupply.platform.dto.ProfileDtos.PersonalProfileUpdateRequest;
import com.agrisupply.platform.dto.ProfileDtos.PersonalProfileView;
import com.agrisupply.platform.dto.ProfileDtos.SupplierAreasSummaryView;
import com.agrisupply.platform.dto.ProfileDtos.VerifiedLegalBlockView;
import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.exception.FieldErrors;
import com.agrisupply.platform.repository.AppUserRepository;
import com.agrisupply.platform.repository.BuyerRepository;
import com.agrisupply.platform.repository.BuyerRepository.BuyerRow;
import com.agrisupply.platform.repository.ProductionAreaRepository;
import com.agrisupply.platform.repository.ProductionAreaRepository.AreaRow;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplierRepository.SupplierRow;
import com.agrisupply.platform.repository.UserPublicProfileRepository;
import com.agrisupply.platform.repository.UserPublicProfileRepository.AccountRow;

/**
 * The caller's own profile (USR-01): the account and the verified details are read-only; contact and operating
 * details are saved straight away and never change a verification status.
 */
@Service
public class PersonalProfileService {

    private static final Logger log = LoggerFactory.getLogger(PersonalProfileService.class);

    private final UserService users;
    private final UserPublicProfileRepository accounts;
    private final AppUserRepository appUsers;
    private final SupplierRepository suppliers;
    private final BuyerRepository buyers;
    private final ProductionAreaRepository areas;
    private final DocumentStorage storage;

    public PersonalProfileService(UserService users, UserPublicProfileRepository accounts, AppUserRepository appUsers,
                                  SupplierRepository suppliers, BuyerRepository buyers, ProductionAreaRepository areas,
                                  DocumentStorage storage) {
        this.users = users;
        this.accounts = accounts;
        this.appUsers = appUsers;
        this.suppliers = suppliers;
        this.buyers = buyers;
        this.areas = areas;
        this.storage = storage;
    }

    @Transactional
    public PersonalProfileView myProfile(Jwt jwt) {
        UserView me = users.sync(jwt);
        return view(me.id(), role(me));
    }

    @Transactional
    public PersonalProfileView update(Jwt jwt, PersonalProfileUpdateRequest request) {
        UserView me = users.sync(jwt);
        String role = role(me);
        switch (role) {
            case "SUPPLIER" -> saveSupplier(me.id(), request);
            case "BUYER" -> saveBuyer(me.id(), request);
            default -> saveStaff(me.id(), request);
        }
        return view(me.id(), role);
    }

    @Transactional
    public AvatarView uploadAvatar(Jwt jwt, MultipartFile file) {
        UserView me = users.sync(jwt);
        storage.storeAvatar(me.id(), file);
        return new AvatarView(avatarUrl(me.id()));
    }

    @Transactional
    public AvatarView removeAvatar(Jwt jwt) {
        UserView me = users.sync(jwt);
        storage.removeAvatar(me.id());
        return new AvatarView(null);
    }

    /** null without a photo, and when file storage cannot be reached: the page still opens. */
    String avatarUrl(String userId) {
        try {
            return storage.avatar(userId).map(info -> "/api/users/" + userId + "/avatar?v=" + info.version()).orElse(null);
        } catch (ResponseStatusException failure) {
            log.warn("Could not look up the profile photo of {}", userId, failure);
            return null;
        }
    }

    private static String role(UserView me) {
        return Stream.of("SUPPLIER", "BUYER", "COORDINATOR", "ADMIN").filter(me.roles()::contains).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "This account has no Farmora role"));
    }

    private PersonalProfileView view(String userId, String role) {
        AccountRow account = accounts.account(userId).orElseThrow();
        AccountBlockView accountBlock = new AccountBlockView(account.id(), account.username(), account.email(),
                account.emailVerified(), role, account.memberSince(), avatarUrl(userId));
        return switch (role) {
            case "SUPPLIER" -> supplierView(accountBlock, account);
            case "BUYER" -> buyerView(accountBlock, account);
            default -> new PersonalProfileView(accountBlock, null, new OperatingBlockView(account.firstName(), account.lastName(),
                    account.phone(), null, null, null, null, null, null, null, null, null), null);
        };
    }

    private PersonalProfileView supplierView(AccountBlockView block, AccountRow account) {
        SupplierRow s = suppliers.find(account.id()).orElse(null);
        VerifiedLegalBlockView legal = s == null
                ? new VerifiedLegalBlockView("NOT_SUBMITTED", null, null, null, null, null, null, null, "/supplier/verification")
                : new VerifiedLegalBlockView(s.review().status(), s.review().verifiedAt(), s.supplierType(), s.legalName(),
                        s.representative(), mask(s.identityDocNo()), s.taxCode(), s.address(), "/supplier/verification");
        OperatingBlockView operating = new OperatingBlockView(account.firstName(), account.lastName(), account.phone(),
                s == null ? null : s.contactName(),
                VerificationRules.firstOf(s == null ? null : s.contactPhone(), account.phone()),
                VerificationRules.firstOf(s == null ? null : s.contactEmail(), account.email()),
                null, null, null, null, null, null);
        List<AreaRow> declared = areas.bySupplier(account.id()).stream()
                .filter(area -> !"REJECTED".equals(area.review().status())).toList();
        SupplierAreasSummaryView summary = new SupplierAreasSummaryView(declared.size(),
                (int) declared.stream().filter(area -> "VERIFIED".equals(area.review().status())).count(),
                declared.stream().map(AreaRow::totalAreaHa).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add));
        return new PersonalProfileView(block, legal, operating, summary);
    }

    private PersonalProfileView buyerView(AccountBlockView block, AccountRow account) {
        BuyerRow b = buyers.find(account.id()).orElse(null);
        VerifiedLegalBlockView legal = b == null
                ? new VerifiedLegalBlockView("NOT_SUBMITTED", null, null, null, null, null, null, null, "/buyer/company")
                : new VerifiedLegalBlockView(b.review().status(), b.review().verifiedAt(), b.businessType(), b.businessName(),
                        b.repName(), null, b.taxCode(), address(b), "/buyer/company");
        OperatingBlockView operating = new OperatingBlockView(account.firstName(), account.lastName(), account.phone(),
                null, null, null,
                VerificationRules.firstOf(b == null ? null : b.businessPhone(), account.phone()),
                VerificationRules.firstOf(b == null ? null : b.businessEmail(), account.email()),
                b == null ? null : b.industry(), b == null ? null : b.website(),
                b == null ? null : b.expectedPurchaseVolume(), b == null ? null : b.businessDescription());
        return new PersonalProfileView(block, legal, operating, null);
    }

    private void saveSupplier(String me, PersonalProfileUpdateRequest r) {
        String name = text(r.contactName());
        String phone = phone(r.contactPhone());
        String email = text(r.contactEmail());
        FieldErrors errors = new FieldErrors();
        errors.required("contactName", name);
        errors.maxLength("contactName", name, 150);
        requiredPhone(errors, "contactPhone", phone);
        email(errors, "contactEmail", email);
        errors.throwIfAny("Some fields are not valid");

        suppliers.insertIfMissing(me);
        suppliers.updateOperatingContact(me, name, phone, email);
        appUsers.updatePhone(me, phone);
    }

    private void saveBuyer(String me, PersonalProfileUpdateRequest r) {
        String phone = phone(r.businessPhone());
        String email = text(r.businessEmail());
        String industry = text(r.industry());
        String website = text(r.website());
        String volume = text(r.expectedPurchaseVolume());
        String description = text(r.businessDescription());
        FieldErrors errors = new FieldErrors();
        requiredPhone(errors, "businessPhone", phone);
        email(errors, "businessEmail", email);
        errors.maxLength("industry", industry, 150);
        errors.maxLength("website", website, 255);
        errors.matches("website", website, VerificationRules.WEBSITE, "Not a valid website address");
        errors.maxLength("expectedPurchaseVolume", volume, 100);
        errors.maxLength("businessDescription", description, 1000);
        errors.throwIfAny("Some fields are not valid");

        buyers.insertIfMissing(me);
        buyers.updateOperatingDetails(me, phone, email, industry, website, volume, description);
        appUsers.updatePhone(me, phone);
    }

    private void saveStaff(String me, PersonalProfileUpdateRequest r) {
        String first = text(r.firstName());
        String last = text(r.lastName());
        String phone = phone(r.phone());
        FieldErrors errors = new FieldErrors();
        errors.required("lastName", last);
        errors.maxLength("lastName", last, 100);
        errors.required("firstName", first);
        errors.maxLength("firstName", first, 100);
        errors.matches("phone", phone, VerificationRules.PHONE, "Phone number: 0 or +84 followed by 9-10 digits");
        errors.throwIfAny("Some fields are not valid");

        appUsers.updatePersonalDetails(me, first, last, phone);
    }

    private static void requiredPhone(FieldErrors errors, String field, String phone) {
        errors.required(field, phone);
        errors.matches(field, phone, VerificationRules.PHONE, "Phone number: 0 or +84 followed by 9-10 digits");
    }

    private static void email(FieldErrors errors, String field, String email) {
        errors.maxLength(field, email, 254);
        errors.matches(field, email, VerificationRules.EMAIL, "Not a valid email address");
    }

    /** Trimmed; blank is null. */
    private static String text(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /** Typed with spaces or dots, stored without. */
    private static String phone(String value) {
        return text(value) == null ? null : value.replaceAll("[\\s.-]", "");
    }

    /** All but the last three digits hidden (USR01-BR-02). */
    private static String mask(String number) {
        if (number == null || number.isBlank()) {
            return null;
        }
        int shown = Math.min(3, number.length());
        return "•".repeat(number.length() - shown) + number.substring(number.length() - shown);
    }

    static String address(BuyerRow b) {
        String joined = Stream.of(Objects.equals(b.streetAddress(), b.ward()) ? null : b.streetAddress(), b.ward(), b.province())
                .filter(part -> part != null && !part.isBlank()).collect(Collectors.joining(", "));
        return joined.isEmpty() ? null : joined;
    }
}

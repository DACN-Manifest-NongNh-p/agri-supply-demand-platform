package com.agrisupply.platform.service;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.agrisupply.platform.domain.PlatformRule;
import com.agrisupply.platform.domain.VerificationTypes.Status;
import com.agrisupply.platform.dto.VerificationDtos.OwnProfileView;
import com.agrisupply.platform.dto.VerificationDtos.ProfileData;
import com.agrisupply.platform.exception.FieldErrors;
import com.agrisupply.platform.repository.VerificationProfileRepository;
import com.agrisupply.platform.repository.VerificationProfileRepository.ProfileRow;

/**
 * The named, versioned profiles an account sends for review. Version x.y: x counts the profiles created, y the edits
 * of that profile. The data in effect stays on the supplier, buyer and area rows until a new profile is approved.
 */
@Service
public class VerificationProfileService {

    static final int NAME_LENGTH = 150;

    private final UserService users;
    private final VerificationProfileRepository profiles;
    private final PlatformRuleService rules;

    public VerificationProfileService(UserService users, VerificationProfileRepository profiles, PlatformRuleService rules) {
        this.users = users;
        this.profiles = profiles;
        this.rules = rules;
    }

    /** The caller's profiles, newest first. */
    @Transactional
    public List<OwnProfileView> mine(Jwt jwt) {
        return profiles.byOwner(users.sync(jwt).id()).stream()
                .map(p -> new OwnProfileView(p.id(), p.name(), p.version(), p.status(), p.submittedAt(), p.decidedAt(), p.note(),
                        waitUntil(p), p.areaId(), p.data()))
                .toList();
    }

    static void checkName(String name, FieldErrors errors) {
        errors.required("profileName", VerificationRules.clean(name));
        errors.maxLength("profileName", VerificationRules.clean(name), NAME_LENGTH);
    }

    /** An account has one profile in the queue at a time, and waits after a rejection. */
    public void requireSubmittable(String ownerId) {
        requireNoneWaiting(ownerId);
        profiles.byOwner(ownerId).stream().findFirst().map(this::waitUntil).ifPresent(at -> {
            throw VerificationWorkflow.conflict("The profile can be submitted again from " + at);
        });
    }

    public void requireNoneWaiting(String ownerId) {
        if (waiting(ownerId) != null) {
            throw VerificationWorkflow.conflict("One of your profiles is waiting for review; wait for its result first");
        }
    }

    /** The profile in the queue, or null. */
    public ProfileRow waiting(String ownerId) {
        return profiles.byOwner(ownerId).stream().filter(p -> Status.PENDING_VERIFICATION.name().equals(p.status()))
                .findFirst().orElse(null);
    }

    /** The latest profile when the coordinator sent it back or rejected it, so an edit continues it; otherwise null. */
    public ProfileRow sentBack(String ownerId) {
        return profiles.byOwner(ownerId).stream().findFirst()
                .filter(p -> Status.NEEDS_ADDITIONAL_INFORMATION.name().equals(p.status()) || Status.REJECTED.name().equals(p.status()))
                .orElse(null);
    }

    /** Puts a profile in the queue: x + 1 for a new one, y + 1 for an edit of the latest. Returns its number x. */
    public int submit(String ownerId, String role, String name, boolean asNew, UUID areaId, ProfileData data) {
        ProfileRow latest = profiles.byOwner(ownerId).stream().findFirst().orElse(null);
        int major = latest == null ? 1 : asNew ? latest.major() + 1 : latest.major();
        int minor = latest == null || asNew ? 0 : latest.minor() + 1;
        String clean = VerificationRules.clean(name);
        profiles.insert(ownerId, role, clean.length() > NAME_LENGTH ? clean.substring(0, NAME_LENGTH) : clean, major, minor, areaId, data);
        return major;
    }

    private Instant waitUntil(ProfileRow p) {
        return VerificationWorkflow.waitAfterRejection(p.status(), p.decidedAt(), rules.value(PlatformRule.VERIFICATION_RESUBMIT_WAIT_HOURS));
    }
}

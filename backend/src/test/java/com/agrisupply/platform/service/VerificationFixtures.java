package com.agrisupply.platform.service;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.dto.VerificationDtos.ProfileData;
import com.agrisupply.platform.repository.ReviewSql.Review;
import com.agrisupply.platform.repository.VerificationDocumentRepository.DocumentRow;
import com.agrisupply.platform.repository.VerificationProfileRepository;
import com.agrisupply.platform.repository.VerificationProfileRepository.ProfileRow;

/** Rows shared by the tests of the verification services. */
final class VerificationFixtures {

    private VerificationFixtures() {
    }

    static UserService signedIn(String id) {
        UserService users = mock(UserService.class);
        when(users.sync(any())).thenReturn(new UserView(id, id, id + "@example.test", null, null, null, true, true, null,
                List.of(), Instant.EPOCH, Instant.EPOCH, Instant.EPOCH, null));
        return users;
    }

    /** A profile service over a mocked table; the wait after a rejection is 24 hours. */
    static VerificationProfileService profiles(UserService users, VerificationProfileRepository table) {
        PlatformRuleService rules = mock(PlatformRuleService.class);
        when(rules.value(any())).thenReturn(new BigDecimal("24"));
        return new VerificationProfileService(users, table, rules);
    }

    /** One submission; decided two days ago unless it is waiting. */
    static ProfileRow profile(String owner, String version, String status, UUID areaId, ProfileData data) {
        String[] xy = version.split("\\.");
        boolean waiting = "PENDING_VERIFICATION".equals(status);
        return new ProfileRow(UUID.randomUUID(), owner, "Nguyen Van Hoa", data.buyer() == null ? "SUPPLIER" : "BUYER", "First profile",
                Integer.parseInt(xy[0]), Integer.parseInt(xy[1]), version, status, Instant.now().minus(Duration.ofDays(3)), areaId, data,
                waiting ? null : "Coordinator", waiting ? null : Instant.now().minus(Duration.ofDays(2)), waiting ? null : "Reason");
    }

    static Review review(String status) {
        return new Review(status, "NOT_SUBMITTED".equals(status) ? 0 : 1, null, null, null, null, null, null);
    }

    static DocumentRow file(String type, String status) {
        return new DocumentRow(UUID.randomUUID(), null, type, type + ".jpg", "key", "image/jpeg", 10, null, Instant.EPOCH, null,
                status, null, null, null, null);
    }
}

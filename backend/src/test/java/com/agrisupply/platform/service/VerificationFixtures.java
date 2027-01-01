package com.agrisupply.platform.service;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.agrisupply.platform.dto.UserDtos.UserView;
import com.agrisupply.platform.repository.ReviewSql.Review;
import com.agrisupply.platform.repository.VerificationDocumentRepository.DocumentRow;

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

    static Review review(String status) {
        return new Review(status, "NOT_SUBMITTED".equals(status) ? 0 : 1, null, null, null, null, null, null);
    }

    static DocumentRow file(String type, String status) {
        return new DocumentRow(UUID.randomUUID(), null, type, type + ".jpg", "key", "image/jpeg", 10, null, Instant.EPOCH, null,
                status, null, null, null, null);
    }
}

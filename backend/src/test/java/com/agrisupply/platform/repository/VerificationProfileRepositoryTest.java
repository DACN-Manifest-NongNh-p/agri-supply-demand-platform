package com.agrisupply.platform.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.agrisupply.platform.dto.VerificationDtos.AreaRequest;
import com.agrisupply.platform.dto.VerificationDtos.CropRequest;
import com.agrisupply.platform.dto.VerificationDtos.ProfileData;
import com.agrisupply.platform.dto.VerificationDtos.SupplierProfileRequest;
import com.agrisupply.platform.repository.VerificationProfileRepository.ProfileRow;
import com.fasterxml.jackson.databind.json.JsonMapper;

class VerificationProfileRepositoryTest extends RepositoryTestDatabase {

    private final ProfileData data = new ProfileData(
            new SupplierProfileRequest("INDIVIDUAL_FARMER", "Nguyễn Văn Hòa", null, null, "0912345678", null, null, null, null, "087082004312"),
            new AreaRequest("Vườn 1", "Đồng Tháp", "Mỹ Xương", "Ấp 1", "MANUAL", null, null, null, new BigDecimal("2.5"), "OTHER", null,
                    List.of(new CropRequest(1L, new BigDecimal("1"), "ORGANIC", null, LocalDate.of(2026, 9, 1), null, null))),
            null, List.of(UUID.randomUUID()));
    private VerificationProfileRepository profiles;

    @BeforeEach
    void users() {
        profiles = new VerificationProfileRepository(jdbc, JsonMapper.builder().findAndAddModules().build());
        sql("INSERT INTO app_user (id, username) VALUES ('s1', 'hoa'), ('c1', 'mai')");
    }

    @Test
    void theQueueShowsTheLatestEditOfEachProfile() {
        profiles.insert("s1", "SUPPLIER", "First", 1, 0, null, data);
        profiles.insert("s1", "SUPPLIER", "First", 1, 1, null, data);
        profiles.insert("s1", "SUPPLIER", "Second", 2, 0, null, data);

        assertThat(profiles.latest()).extracting(ProfileRow::version).containsExactlyInAnyOrder("1.1", "2.0");
        assertThat(profiles.byOwner("s1")).extracting(ProfileRow::version).containsExactly("2.0", "1.1", "1.0");
    }

    @Test
    void theDataComesBackAsSubmittedWithTheDecision() {
        UUID id = profiles.insert("s1", "SUPPLIER", "First", 1, 0, null, data);
        profiles.decide(id, "REJECTED", "Not readable", "c1");

        ProfileRow row = profiles.findForUpdate(id).orElseThrow();
        assertThat(row.data()).isEqualTo(data);
        assertThat(row.ownerName()).isEqualTo("Nguyễn Văn Hòa");
        assertThat(row.reviewerName()).isEqualTo("mai");
        assertThat(row.note()).isEqualTo("Not readable");
        assertThat(row.decidedAt()).isNotNull();
    }
}

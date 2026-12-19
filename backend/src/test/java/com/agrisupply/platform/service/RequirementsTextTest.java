package com.agrisupply.platform.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

class RequirementsTextTest {

    @Test
    void gradeAndNotesRoundTrip() {
        String text = RequirementsText.quality("a", "  Không sượng, không sâu ");
        assertThat(text).isEqualTo("Grade A. Không sượng, không sâu");
        RequirementsText.Quality back = RequirementsText.quality(text);
        assertThat(back.grade()).isEqualTo("A");
        assertThat(back.notes()).isEqualTo("Không sượng, không sâu");
    }

    @Test
    void textTypedByAPersonStaysNotes() {
        RequirementsText.Quality back = RequirementsText.quality("Đạt mức dư lượng tối đa (MRL) của thị trường EU.");
        assertThat(back.grade()).isNull();
        assertThat(back.notes()).startsWith("Đạt mức");
        assertThat(RequirementsText.quality(null, "  ")).isNull();
    }

    @Test
    void certificationsAndRegionsAreLabelledLines() {
        String text = RequirementsText.additional(List.of("VietGAP", " ", "VietGAP", "GlobalGAP"), List.of("Đồng Tháp"), "Có phiếu kiểm nghiệm");
        assertThat(text).isEqualTo("Certifications: VietGAP, GlobalGAP\nRegions: Đồng Tháp\nCó phiếu kiểm nghiệm");
        RequirementsText.Additional back = RequirementsText.additional(text);
        assertThat(back.certifications()).containsExactly("VietGAP", "GlobalGAP");
        assertThat(back.regions()).containsExactly("Đồng Tháp");
        assertThat(back.notes()).isEqualTo("Có phiếu kiểm nghiệm");
        assertThat(RequirementsText.additional(List.of(), List.of(), null)).isNull();
    }
}

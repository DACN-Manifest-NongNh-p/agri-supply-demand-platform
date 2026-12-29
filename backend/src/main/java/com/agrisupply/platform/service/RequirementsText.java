package com.agrisupply.platform.service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The demand design keeps quality and additional requirements as text (demand_item.quality_requirements,
 * demand.additional_requirements). The forms ask for a grade, certifications and regions as separate fields; they are
 * written into that text as labelled lines and read back from it, so free text typed by a person stays as it is.
 */
final class RequirementsText {

    private static final Pattern GRADE = Pattern.compile("^Grade ([A-Za-z0-9]+)\\.?\\s*", Pattern.CASE_INSENSITIVE);
    private static final String CERTIFICATIONS = "Certifications:";
    private static final String REGIONS = "Regions:";

    private RequirementsText() {
    }

    record Quality(String grade, String notes) {
    }

    record Additional(List<String> certifications, List<String> regions, String notes) {
    }

    static String quality(String grade, String notes) {
        String text = blank(notes) ? "" : notes.strip();
        if (blank(grade)) {
            return text.isEmpty() ? null : text;
        }
        return ("Grade " + grade.strip().toUpperCase() + "." + (text.isEmpty() ? "" : " " + text));
    }

    static Quality quality(String text) {
        if (blank(text)) {
            return new Quality(null, null);
        }
        Matcher m = GRADE.matcher(text.strip());
        if (m.find()) {
            String rest = text.strip().substring(m.end()).strip();
            return new Quality(m.group(1).toUpperCase(), rest.isEmpty() ? null : rest);
        }
        return new Quality(null, text.strip());
    }

    static String additional(List<String> certifications, List<String> regions, String notes) {
        List<String> lines = new ArrayList<>();
        List<String> certs = clean(certifications);
        List<String> places = clean(regions);
        if (!certs.isEmpty()) {
            lines.add(CERTIFICATIONS + " " + String.join(", ", certs));
        }
        if (!places.isEmpty()) {
            lines.add(REGIONS + " " + String.join(", ", places));
        }
        if (!blank(notes)) {
            lines.add(notes.strip());
        }
        return lines.isEmpty() ? null : String.join("\n", lines);
    }

    static Additional additional(String text) {
        List<String> certs = List.of();
        List<String> places = List.of();
        List<String> rest = new ArrayList<>();
        if (!blank(text)) {
            for (String line : text.split("\\R")) {
                String trimmed = line.strip();
                if (trimmed.regionMatches(true, 0, CERTIFICATIONS, 0, CERTIFICATIONS.length())) {
                    certs = split(trimmed.substring(CERTIFICATIONS.length()));
                } else if (trimmed.regionMatches(true, 0, REGIONS, 0, REGIONS.length())) {
                    places = split(trimmed.substring(REGIONS.length()));
                } else if (!trimmed.isEmpty()) {
                    rest.add(trimmed);
                }
            }
        }
        return new Additional(certs, places, rest.isEmpty() ? null : String.join("\n", rest));
    }

    private static List<String> split(String csv) {
        return Arrays.stream(csv.split(",")).map(String::strip).filter(value -> !value.isEmpty()).toList();
    }

    private static List<String> clean(List<String> values) {
        return values == null ? List.of() : values.stream().filter(v -> !blank(v)).map(String::strip).distinct().toList();
    }

    static boolean blank(String value) {
        return value == null || value.isBlank();
    }
}

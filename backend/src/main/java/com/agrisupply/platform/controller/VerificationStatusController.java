package com.agrisupply.platform.controller;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.agrisupply.platform.dto.VerificationDtos.AddressSuggestions;
import com.agrisupply.platform.dto.VerificationDtos.OwnProfileView;
import com.agrisupply.platform.dto.VerificationDtos.PlaceDetail;
import com.agrisupply.platform.dto.VerificationDtos.VerificationSummary;
import com.agrisupply.platform.service.AddressSearchService;
import com.agrisupply.platform.service.VerificationGateService;
import com.agrisupply.platform.service.VerificationProfileService;

/** Verification progress of the signed-in account, and address suggestions for the forms. */
@RestController
public class VerificationStatusController {

    private final VerificationGateService gate;
    private final AddressSearchService addresses;
    private final VerificationProfileService profiles;

    public VerificationStatusController(VerificationGateService gate, AddressSearchService addresses,
                                        VerificationProfileService profiles) {
        this.gate = gate;
        this.addresses = addresses;
        this.profiles = profiles;
    }

    /** What the account may do, what is missing and where to complete it (SRD01-FR-44, FR-45). */
    @GetMapping("/api/me/verification")
    public VerificationSummary summary(@AuthenticationPrincipal Jwt jwt) {
        return gate.summary(jwt);
    }

    /** The profiles the account has sent for review, newest version first. */
    @GetMapping("/api/me/verification/profiles")
    public List<OwnProfileView> profiles(@AuthenticationPrincipal Jwt jwt) {
        return profiles.mine(jwt);
    }

    @GetMapping("/api/geo/address-suggestions")
    public AddressSuggestions suggestions(@RequestParam("q") String query) {
        return addresses.suggest(query);
    }

    /** placeRef: the placeRef of the picked suggestion. */
    @GetMapping("/api/geo/place")
    public PlaceDetail place(@RequestParam("ref") String placeRef) {
        return addresses.place(placeRef);
    }
}

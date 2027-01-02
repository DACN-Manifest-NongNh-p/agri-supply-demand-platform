package com.agrisupply.platform.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.agrisupply.platform.dto.VerificationDtos.ProfileDecisionRequest;
import com.agrisupply.platform.dto.VerificationDtos.ProfileDetail;
import com.agrisupply.platform.dto.VerificationDtos.ProfileItem;
import com.agrisupply.platform.service.CoordinatorVerificationService;

/** Verification work of coordinators: the queue of profiles (COO-02) and the review of one (COO-03). */
@RestController
@RequestMapping("/api/coordinator/verification/profiles")
@PreAuthorize("hasRole('COORDINATOR')")
public class CoordinatorVerificationController {

    private final CoordinatorVerificationService verification;

    public CoordinatorVerificationController(CoordinatorVerificationService verification) {
        this.verification = verification;
    }

    @GetMapping
    public List<ProfileItem> queue(@AuthenticationPrincipal Jwt jwt) {
        return verification.queue(jwt);
    }

    @GetMapping("/{id}")
    public ProfileDetail detail(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return verification.detail(jwt, id);
    }

    @PostMapping("/{id}/decision")
    public ProfileDetail decide(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody ProfileDecisionRequest request) {
        return verification.decide(jwt, id, request);
    }

    @GetMapping("/{id}/documents/{documentId}/file")
    public ResponseEntity<Resource> document(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable UUID documentId) {
        return DocumentResponses.file(verification.download(jwt, id, documentId));
    }
}

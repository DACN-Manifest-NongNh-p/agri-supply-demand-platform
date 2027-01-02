package com.agrisupply.platform.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.agrisupply.platform.dto.TradeDtos.AmendmentView;
import com.agrisupply.platform.dto.TradeDtos.ReasonRequest;
import com.agrisupply.platform.service.ContractService;
import com.agrisupply.platform.service.ContractService.Decision;

/** Answers to a proposed amendment; each returns the amendments of that contract. */
@RestController
@RequestMapping("/api/contract-amendments/{id}")
@PreAuthorize("hasAnyRole('BUYER','SUPPLIER')")
public class ContractAmendmentController {

    private final ContractService contracts;

    public ContractAmendmentController(ContractService contracts) {
        this.contracts = contracts;
    }

    @PostMapping("/approve")
    public List<AmendmentView> approve(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return contracts.decide(jwt, id, Decision.APPROVED, null);
    }

    @PostMapping("/reject")
    public List<AmendmentView> reject(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                      @RequestBody ReasonRequest request) {
        return contracts.decide(jwt, id, Decision.REJECTED, request.reason());
    }

    @PostMapping("/withdraw")
    public List<AmendmentView> withdraw(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return contracts.decide(jwt, id, Decision.CANCELLED, null);
    }
}

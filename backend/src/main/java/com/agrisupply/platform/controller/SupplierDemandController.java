package com.agrisupply.platform.controller;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.agrisupply.platform.dto.ProcurementDtos.AnswerRequest;
import com.agrisupply.platform.dto.ProcurementDtos.DemandDetail;
import com.agrisupply.platform.dto.ProcurementDtos.DemandView;
import com.agrisupply.platform.dto.ProcurementDtos.ProcurementBundle;
import com.agrisupply.platform.dto.ProcurementDtos.ProposalRequest;
import com.agrisupply.platform.dto.ProcurementDtos.ProposalView;
import com.agrisupply.platform.dto.ProcurementDtos.TermsRequest;
import com.agrisupply.platform.service.ProcurementService;

/** Buyer demands seen by the signed-in supplier, and its proposals, rounds and awards (SRD03 B3.1). */
@RestController
@RequestMapping("/api/supplier")
@PreAuthorize("hasRole('SUPPLIER')")
public class SupplierDemandController {

    private final ProcurementService procurement;

    public SupplierDemandController(ProcurementService procurement) {
        this.procurement = procurement;
    }

    /** Demands it may answer, its proposals and allocations in one call (the supplier area loads this). */
    @GetMapping("/procurement")
    public ProcurementBundle bundle(@AuthenticationPrincipal Jwt jwt) {
        return procurement.supplierBundle(jwt);
    }

    @GetMapping("/demands")
    public List<DemandView> demands(@AuthenticationPrincipal Jwt jwt) {
        return procurement.supplierDemands(jwt);
    }

    @GetMapping("/demands/{code}")
    public DemandDetail demand(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return procurement.supplierDemand(jwt, code);
    }

    @PostMapping("/demands/{code}/proposals")
    public ProposalView submit(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody ProposalRequest request) {
        return procurement.submit(jwt, code, request);
    }

    @GetMapping("/proposals")
    public List<ProposalView> proposals(@AuthenticationPrincipal Jwt jwt) {
        return procurement.myProposals(jwt);
    }

    @PostMapping("/proposals/{code}/withdraw")
    public ProposalView withdraw(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return procurement.withdraw(jwt, code);
    }

    @PostMapping("/proposals/{code}/round-answer")
    public ProposalView answerRound(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody AnswerRequest request) {
        return procurement.answerRound(jwt, code, request);
    }

    @PostMapping("/proposals/{code}/counter")
    public ProposalView counter(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody TermsRequest request) {
        return procurement.counterRound(jwt, code, request);
    }

    @PostMapping("/proposals/{code}/award-answer")
    public ProposalView answerAward(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody AnswerRequest request) {
        return procurement.answerAward(jwt, code, request);
    }
}

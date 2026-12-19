package com.agrisupply.platform.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.agrisupply.platform.dto.ProcurementDtos.AnswerRequest;
import com.agrisupply.platform.dto.ProcurementDtos.AwardRequest;
import com.agrisupply.platform.dto.ProcurementDtos.DemandDetail;
import com.agrisupply.platform.dto.ProcurementDtos.DemandRequest;
import com.agrisupply.platform.dto.ProcurementDtos.DemandView;
import com.agrisupply.platform.dto.ProcurementDtos.ProcurementBundle;
import com.agrisupply.platform.dto.ProcurementDtos.PublishRequest;
import com.agrisupply.platform.dto.ProcurementDtos.ReasonRequest;
import com.agrisupply.platform.dto.ProcurementDtos.ReopenRequest;
import com.agrisupply.platform.dto.ProcurementDtos.TermsRequest;
import com.agrisupply.platform.service.ProcurementService;

/** The signed-in buyer's demands, the proposals they receive, negotiation and award (SRD03 B3.1). */
@RestController
@RequestMapping("/api/buyer")
@PreAuthorize("hasRole('BUYER')")
public class BuyerDemandController {

    private final ProcurementService procurement;

    public BuyerDemandController(ProcurementService procurement) {
        this.procurement = procurement;
    }

    /** Demands, proposals and allocations in one call (the buyer area loads this). */
    @GetMapping("/procurement")
    public ProcurementBundle bundle(@AuthenticationPrincipal Jwt jwt) {
        return procurement.buyerBundle(jwt);
    }

    @GetMapping("/demands")
    public List<DemandView> list(@AuthenticationPrincipal Jwt jwt) {
        return procurement.buyerDemands(jwt);
    }

    @GetMapping("/demands/{code}")
    public DemandDetail get(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return procurement.buyerDemand(jwt, code);
    }

    @PostMapping("/demands")
    @ResponseStatus(HttpStatus.CREATED)
    public DemandDetail create(@AuthenticationPrincipal Jwt jwt, @RequestBody DemandRequest request) {
        return procurement.create(jwt, request);
    }

    @PutMapping("/demands/{code}")
    public DemandDetail update(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody DemandRequest request) {
        return procurement.update(jwt, code, request);
    }

    @PostMapping("/demands/{code}/publish")
    public DemandDetail publish(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody PublishRequest request) {
        return procurement.publish(jwt, code, request);
    }

    @PostMapping("/demands/{code}/close")
    public DemandDetail close(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody ReasonRequest request) {
        return procurement.close(jwt, code, request.reason());
    }

    @PostMapping("/demands/{code}/reopen")
    public DemandDetail reopen(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody ReopenRequest request) {
        return procurement.reopen(jwt, code, request);
    }

    @PostMapping("/demands/{code}/cancel")
    public DemandDetail cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody ReasonRequest request) {
        return procurement.cancel(jwt, code, request.reason());
    }

    @PostMapping("/demands/{code}/evaluation")
    public DemandDetail startEvaluation(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return procurement.startEvaluation(jwt, code);
    }

    @PostMapping("/demands/{code}/award")
    public DemandDetail award(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody AwardRequest request) {
        return procurement.award(jwt, code, request);
    }

    @PostMapping("/proposals/{code}/terms")
    public DemandDetail proposeTerms(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody TermsRequest request) {
        return procurement.proposeTerms(jwt, code, request);
    }

    @PostMapping("/proposals/{code}/counter-answer")
    public DemandDetail answerCounter(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody AnswerRequest request) {
        return procurement.answerCounter(jwt, code, request);
    }

    @PostMapping("/proposals/{code}/counter")
    public DemandDetail counter(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody TermsRequest request) {
        return procurement.counterSupplier(jwt, code, request);
    }

    @PostMapping("/proposals/{code}/withdraw-terms")
    public DemandDetail withdrawTerms(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return procurement.withdrawTerms(jwt, code);
    }
}

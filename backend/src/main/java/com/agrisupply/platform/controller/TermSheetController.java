package com.agrisupply.platform.controller;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.agrisupply.platform.dto.TradeDtos.AdditionalTerms;
import com.agrisupply.platform.dto.TradeDtos.AmendmentRequest;
import com.agrisupply.platform.dto.TradeDtos.AmendmentView;
import com.agrisupply.platform.dto.TradeDtos.CommentRequest;
import com.agrisupply.platform.dto.TradeDtos.ContractView;
import com.agrisupply.platform.dto.TradeDtos.ReasonRequest;
import com.agrisupply.platform.dto.TradeDtos.SubmitTermSheetRequest;
import com.agrisupply.platform.dto.TradeDtos.TermSheetVersionView;
import com.agrisupply.platform.dto.TradeDtos.TermSheetView;
import com.agrisupply.platform.service.ContractService;
import com.agrisupply.platform.service.TermSheetService;

/** The term sheet and contract of one order (BUY-09, SUP-11). */
@RestController
@RequestMapping("/api/trades/{code}")
@PreAuthorize("hasAnyRole('BUYER','SUPPLIER')")
public class TermSheetController {

    private final TermSheetService sheets;
    private final ContractService contracts;

    public TermSheetController(TermSheetService sheets, ContractService contracts) {
        this.sheets = sheets;
        this.contracts = contracts;
    }

    @GetMapping("/term-sheet")
    public TermSheetView sheet(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return sheets.get(jwt, code);
    }

    @GetMapping("/term-sheet/versions")
    public List<TermSheetVersionView> versions(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return sheets.versions(jwt, code);
    }

    @PutMapping("/term-sheet")
    @PreAuthorize("hasRole('SUPPLIER')")
    public TermSheetView save(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody AdditionalTerms terms) {
        return sheets.save(jwt, code, terms);
    }

    @PostMapping("/term-sheet/submit")
    @PreAuthorize("hasRole('SUPPLIER')")
    public TermSheetView submit(@AuthenticationPrincipal Jwt jwt, @PathVariable String code,
                                @RequestBody SubmitTermSheetRequest request) {
        return sheets.submit(jwt, code, request.changeReason());
    }

    @PostMapping("/term-sheet/request-revision")
    @PreAuthorize("hasRole('BUYER')")
    public TermSheetView requestRevision(@AuthenticationPrincipal Jwt jwt, @PathVariable String code,
                                         @RequestBody CommentRequest request) {
        return sheets.requestRevision(jwt, code, request.comment());
    }

    @PostMapping("/term-sheet/confirm")
    @PreAuthorize("hasRole('BUYER')")
    public ContractView confirmTerms(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return sheets.confirm(jwt, code);
    }

    @GetMapping("/contract")
    public ContractView contract(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return contracts.get(jwt, code);
    }

    @PostMapping("/contract/confirm")
    public ContractView confirm(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return contracts.confirm(jwt, code);
    }

    @PostMapping("/contract/reject")
    public ContractView reject(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody ReasonRequest request) {
        return contracts.reject(jwt, code, request.reason());
    }

    @GetMapping("/contract/amendments")
    public List<AmendmentView> amendments(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return contracts.amendments(jwt, code);
    }

    @PostMapping("/contract/amendments")
    public List<AmendmentView> propose(@AuthenticationPrincipal Jwt jwt, @PathVariable String code,
                                       @RequestBody AmendmentRequest request) {
        return contracts.propose(jwt, code, request.description());
    }
}

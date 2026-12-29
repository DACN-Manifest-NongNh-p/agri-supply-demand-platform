package com.agrisupply.platform.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.agrisupply.platform.dto.AuctionDtos.AllocateRequest;
import com.agrisupply.platform.dto.AuctionDtos.AuctionBundle;
import com.agrisupply.platform.dto.AuctionDtos.AuctionReasonRequest;
import com.agrisupply.platform.dto.AuctionDtos.AuctionRequest;
import com.agrisupply.platform.service.AuctionService;

/** The signed-in supplier's auctions, the bids on them and the results it chose (SRD03 B3.2). */
@RestController
@RequestMapping("/api/supplier/auctions")
@PreAuthorize("hasRole('SUPPLIER')")
public class SupplierAuctionController {

    private final AuctionService auctions;

    public SupplierAuctionController(AuctionService auctions) {
        this.auctions = auctions;
    }

    @GetMapping
    public AuctionBundle list(@AuthenticationPrincipal Jwt jwt) {
        return auctions.supplierBundle(jwt);
    }

    @GetMapping("/{code}")
    public AuctionBundle get(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return auctions.supplierAuction(jwt, code);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AuctionBundle create(@AuthenticationPrincipal Jwt jwt, @RequestBody AuctionRequest request) {
        return auctions.create(jwt, request);
    }

    @PutMapping("/{code}")
    public AuctionBundle update(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody AuctionRequest request) {
        return auctions.update(jwt, code, request);
    }

    @DeleteMapping("/{code}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        auctions.delete(jwt, code);
    }

    @PostMapping("/{code}/publish")
    public AuctionBundle publish(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return auctions.publish(jwt, code);
    }

    @PostMapping("/{code}/cancel")
    public AuctionBundle cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody AuctionReasonRequest request) {
        return auctions.cancel(jwt, code, request);
    }

    @PostMapping("/{code}/end")
    public AuctionBundle end(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody AuctionReasonRequest request) {
        return auctions.endEarly(jwt, code, request);
    }

    @PostMapping("/{code}/allocate")
    public AuctionBundle allocate(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody AllocateRequest request) {
        return auctions.allocate(jwt, code, request);
    }

    @PostMapping("/{code}/finish")
    public AuctionBundle finish(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return auctions.finish(jwt, code);
    }
}

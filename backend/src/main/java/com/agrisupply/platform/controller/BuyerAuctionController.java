package com.agrisupply.platform.controller;

import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.agrisupply.platform.dto.AuctionDtos.AllocationAnswer;
import com.agrisupply.platform.dto.AuctionDtos.AuctionBundle;
import com.agrisupply.platform.dto.AuctionDtos.BidRequest;
import com.agrisupply.platform.service.AuctionService;

/** Auctions the signed-in buyer can bid on, its sealed bids and the results it must confirm (SRD03 B3.2). */
@RestController
@RequestMapping("/api/buyer")
@PreAuthorize("hasRole('BUYER')")
public class BuyerAuctionController {

    private final AuctionService auctions;

    public BuyerAuctionController(AuctionService auctions) {
        this.auctions = auctions;
    }

    @GetMapping("/auctions")
    public AuctionBundle list(@AuthenticationPrincipal Jwt jwt) {
        return auctions.buyerBundle(jwt);
    }

    @GetMapping("/auctions/{code}")
    public AuctionBundle get(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return auctions.buyerAuction(jwt, code);
    }

    @PostMapping("/auctions/{code}/bid")
    public AuctionBundle bid(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @RequestBody BidRequest request) {
        return auctions.bid(jwt, code, request);
    }

    @PostMapping("/auctions/{code}/withdraw-bid")
    public AuctionBundle withdraw(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return auctions.withdraw(jwt, code);
    }

    @PostMapping("/auction-allocations/{id}/answer")
    public AuctionBundle answer(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody AllocationAnswer request) {
        return auctions.answer(jwt, id, request);
    }
}

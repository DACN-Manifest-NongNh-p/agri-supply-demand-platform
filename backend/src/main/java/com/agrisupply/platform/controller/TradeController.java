package com.agrisupply.platform.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.agrisupply.platform.dto.TradeDtos.TradeDetail;
import com.agrisupply.platform.dto.TradeDtos.TradePage;
import com.agrisupply.platform.service.TradeService;

/** Confirmed trades, read by either of their two sides (BUY-08, SUP-10). */
@RestController
@RequestMapping("/api/trades")
@PreAuthorize("hasAnyRole('BUYER','SUPPLIER')")
public class TradeController {

    private final TradeService trades;

    public TradeController(TradeService trades) {
        this.trades = trades;
    }

    @GetMapping
    public TradePage list(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) String sourceMechanism,
                          @RequestParam(required = false) String step, @RequestParam(required = false) String q,
                          @RequestParam(required = false) Integer page, @RequestParam(required = false) Integer size) {
        return trades.list(jwt, sourceMechanism, step, q, page, size);
    }

    @GetMapping("/{code}")
    public TradeDetail get(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return trades.get(jwt, code);
    }
}

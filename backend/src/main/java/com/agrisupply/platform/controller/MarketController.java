package com.agrisupply.platform.controller;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import org.springframework.core.io.Resource;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.agrisupply.platform.dto.SupplyDtos.MarketFilter;
import com.agrisupply.platform.dto.SupplyDtos.MarketLotDetail;
import com.agrisupply.platform.dto.SupplyDtos.MarketPage;
import com.agrisupply.platform.service.MarketService;

/** Lots on offer, for every signed-in user whatever their verification (SRD02-F09, SRD01-FR-07). */
@RestController
@RequestMapping("/api/market/lots")
public class MarketController {

    private final MarketService market;

    public MarketController(MarketService market) {
        this.market = market;
    }

    @GetMapping
    public MarketPage search(@AuthenticationPrincipal Jwt jwt,
                             @RequestParam(required = false) Long productId, @RequestParam(required = false) Long varietyId,
                             @RequestParam(required = false) String province, @RequestParam(required = false) String zone,
                             @RequestParam(required = false) BigDecimal minQuantityKg,
                             @RequestParam(required = false) Integer maxGradeRank,
                             @RequestParam(required = false) String standard,
                             @RequestParam(required = false) Boolean pucVerified,
                             @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate availableFrom,
                             @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate availableTo,
                             @RequestParam(required = false) BigDecimal priceMin,
                             @RequestParam(required = false) BigDecimal priceMax,
                             @RequestParam(required = false) String deliveryMethod,
                             @RequestParam(required = false) String sort,
                             @RequestParam(defaultValue = "0") int page,
                             @RequestParam(defaultValue = "20") int size,
                             @RequestParam(required = false) Boolean originChecked,
                             @RequestParam(required = false, name = "q") String search) {
        return market.search(jwt, new MarketFilter(productId, varietyId, province, zone, minQuantityKg, maxGradeRank, standard,
                pucVerified, availableFrom, availableTo, priceMin, priceMax, deliveryMethod, sort, page, size, originChecked,
                search));
    }

    @GetMapping("/{lotCode}")
    public MarketLotDetail detail(@AuthenticationPrincipal Jwt jwt, @PathVariable String lotCode) {
        return market.detail(jwt, lotCode);
    }

    @GetMapping("/{lotCode}/evidence/{evidenceId}/file")
    public ResponseEntity<Resource> evidenceFile(@PathVariable String lotCode, @PathVariable UUID evidenceId) {
        return DocumentResponses.file(market.evidenceFile(lotCode, evidenceId));
    }
}

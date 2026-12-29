package com.agrisupply.platform.controller;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.agrisupply.platform.dto.SupplyDtos.CapacityView;
import com.agrisupply.platform.dto.SupplyDtos.PlanChangeView;
import com.agrisupply.platform.dto.SupplyDtos.PlanRequest;
import com.agrisupply.platform.dto.SupplyDtos.PlanView;
import com.agrisupply.platform.service.ProductionPlanService;

/** The signed-in supplier's production plans (SRD02-F01, F02). */
@RestController
@RequestMapping("/api/supplier/plans")
@PreAuthorize("hasRole('SUPPLIER')")
public class SupplierPlanController {

    private final ProductionPlanService plans;

    public SupplierPlanController(ProductionPlanService plans) {
        this.plans = plans;
    }

    /** usable=true: only plans lots can be made from now (SRD02-FR-17). */
    @GetMapping
    public List<PlanView> list(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) UUID areaId,
                               @RequestParam(required = false) String season, @RequestParam(required = false) Integer year,
                               @RequestParam(required = false) String status,
                               @RequestParam(defaultValue = "false") boolean usable) {
        return plans.list(jwt, areaId, season, year, status, usable);
    }

    /** Area free on a production area over a period (SRD02-FR-04). */
    @GetMapping("/capacity")
    public CapacityView capacity(@AuthenticationPrincipal Jwt jwt, @RequestParam UUID areaId,
                                 @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                 @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                 @RequestParam(required = false) UUID excludePlanId) {
        return plans.capacity(jwt, areaId, from, to, excludePlanId);
    }

    @PostMapping
    public PlanView create(@AuthenticationPrincipal Jwt jwt, @RequestBody PlanRequest request) {
        return plans.create(jwt, request);
    }

    @GetMapping("/{id}")
    public PlanView get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return plans.get(jwt, id);
    }

    @PutMapping("/{id}")
    public PlanView update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody PlanRequest request) {
        return plans.update(jwt, id, request);
    }

    @GetMapping("/{id}/changes")
    public List<PlanChangeView> changes(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return plans.changes(jwt, id);
    }

    @PostMapping("/{id}/close")
    public PlanView close(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return plans.close(jwt, id);
    }

    @PostMapping("/{id}/cancel")
    public PlanView cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return plans.cancel(jwt, id);
    }
}

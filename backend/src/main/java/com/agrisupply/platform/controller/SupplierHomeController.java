package com.agrisupply.platform.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.agrisupply.platform.dto.SupplierHomeDtos.SupplierHomeView;
import com.agrisupply.platform.service.SupplierHomeService;

/** The signed-in supplier's home page (SUP-01). */
@RestController
@RequestMapping("/api/supplier/home")
@PreAuthorize("hasRole('SUPPLIER')")
public class SupplierHomeController {

    private final SupplierHomeService home;

    public SupplierHomeController(SupplierHomeService home) {
        this.home = home;
    }

    @GetMapping
    public SupplierHomeView get(@AuthenticationPrincipal Jwt jwt) {
        return home.view(jwt);
    }
}

package com.agrisupply.platform.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.agrisupply.platform.dto.AdminHomeDtos.AdminHome;
import com.agrisupply.platform.service.AdminHomeService;

/** The administrator's home page (ADM-01). */
@RestController
@RequestMapping("/api/admin/home")
@PreAuthorize("hasRole('ADMIN')")
public class AdminHomeController {

    private final AdminHomeService home;

    public AdminHomeController(AdminHomeService home) {
        this.home = home;
    }

    @GetMapping
    public AdminHome get() {
        return home.view();
    }
}

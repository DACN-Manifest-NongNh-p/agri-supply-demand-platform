package com.agrisupply.platform.controller;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.agrisupply.platform.config.KeycloakRoleConverter;
import com.agrisupply.platform.config.SecurityConfig;
import com.agrisupply.platform.service.SupplierHomeService;

@WebMvcTest(SupplierHomeController.class)
@Import({ SecurityConfig.class, KeycloakRoleConverter.class })
class SupplierHomeControllerSecurityTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @MockitoBean
    private SupplierHomeService home;

    @Test
    void otherRolesAndVisitorsAreKeptOut() throws Exception {
        mvc.perform(get("/api/supplier/home")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/supplier/home").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_BUYER"))))
                .andExpect(status().isForbidden());
        verifyNoInteractions(home);
    }

    @Test
    void theRoleItselfGetsThePage() throws Exception {
        mvc.perform(get("/api/supplier/home").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_SUPPLIER"))))
                .andExpect(status().isOk());
    }
}

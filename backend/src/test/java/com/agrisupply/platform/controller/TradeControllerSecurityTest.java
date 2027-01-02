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
import com.agrisupply.platform.service.TradeService;

@WebMvcTest(TradeController.class)
@Import({ SecurityConfig.class, KeycloakRoleConverter.class })
class TradeControllerSecurityTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @MockitoBean
    private TradeService trades;

    @Test
    void onlyBuyersAndSuppliersReadTrades() throws Exception {
        mvc.perform(get("/api/trades")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/trades/TX-1").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_COORDINATOR"))))
                .andExpect(status().isForbidden());
        verifyNoInteractions(trades);
        mvc.perform(get("/api/trades").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_SUPPLIER"))))
                .andExpect(status().isOk());
    }
}

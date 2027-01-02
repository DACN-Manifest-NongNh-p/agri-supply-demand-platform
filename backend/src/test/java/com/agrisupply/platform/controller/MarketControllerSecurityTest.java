package com.agrisupply.platform.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.verify;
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
import com.agrisupply.platform.service.MarketService;

@WebMvcTest(MarketController.class)
@Import({ SecurityConfig.class, KeycloakRoleConverter.class })
class MarketControllerSecurityTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @MockitoBean
    private MarketService market;

    @Test
    void visitorsAreKeptOut() throws Exception {
        mvc.perform(get("/api/market/lots")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/market/lots/LOT-2027-000031")).andExpect(status().isUnauthorized());
        verifyNoInteractions(market);
    }

    @Test
    void anySignedInUserSearchesWithTextAndOrigin() throws Exception {
        mvc.perform(get("/api/market/lots?q=xoai&originChecked=true")
                .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_BUYER")))).andExpect(status().isOk());

        verify(market).search(any(), argThat(filter -> "xoai".equals(filter.search()) && filter.originChecked()));
    }
}

package com.agrisupply.platform.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.agrisupply.platform.dto.ProfileDtos.UserCardView;
import com.agrisupply.platform.dto.ProfileDtos.UserPublicProfileView;
import com.agrisupply.platform.service.UserPublicProfileService;

/** The public profile of a supplier or buyer and its hover card (USR-02), for signed-in users only. */
@RestController
public class UserPublicProfileController {

    private final UserPublicProfileService profiles;

    public UserPublicProfileController(UserPublicProfileService profiles) {
        this.profiles = profiles;
    }

    @GetMapping("/api/users/{userId}/card")
    public UserCardView card(@AuthenticationPrincipal Jwt jwt, @PathVariable String userId) {
        return profiles.card(jwt, userId);
    }

    @GetMapping("/api/users/{userId}/public-profile")
    public UserPublicProfileView publicProfile(@AuthenticationPrincipal Jwt jwt, @PathVariable String userId) {
        return profiles.publicProfile(jwt, userId);
    }
}

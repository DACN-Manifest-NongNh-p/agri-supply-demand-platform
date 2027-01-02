package com.agrisupply.platform.controller;

import java.time.Duration;

import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.dto.ProfileDtos.AvatarView;
import com.agrisupply.platform.dto.ProfileDtos.PersonalProfileUpdateRequest;
import com.agrisupply.platform.dto.ProfileDtos.PersonalProfileView;
import com.agrisupply.platform.service.DocumentStorage;
import com.agrisupply.platform.service.PersonalProfileService;

/** The caller's own profile and photo (USR-01), and anyone's photo. Every route needs a signed-in user. */
@RestController
public class PersonalProfileController {

    private final PersonalProfileService profiles;
    private final DocumentStorage storage;

    public PersonalProfileController(PersonalProfileService profiles, DocumentStorage storage) {
        this.profiles = profiles;
        this.storage = storage;
    }

    @GetMapping("/api/me/profile")
    public PersonalProfileView myProfile(@AuthenticationPrincipal Jwt jwt) {
        return profiles.myProfile(jwt);
    }

    @PutMapping("/api/me/profile")
    public PersonalProfileView update(@AuthenticationPrincipal Jwt jwt, @RequestBody PersonalProfileUpdateRequest request) {
        return profiles.update(jwt, request);
    }

    @PostMapping("/api/me/avatar")
    public AvatarView uploadAvatar(@AuthenticationPrincipal Jwt jwt, @RequestParam("file") MultipartFile file) {
        return profiles.uploadAvatar(jwt, file);
    }

    @DeleteMapping("/api/me/avatar")
    public AvatarView removeAvatar(@AuthenticationPrincipal Jwt jwt) {
        return profiles.removeAvatar(jwt);
    }

    @GetMapping("/api/users/{userId}/avatar")
    public ResponseEntity<Resource> avatar(@PathVariable String userId) {
        DocumentStorage.AvatarInfo info = storage.avatar(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found"));
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(info.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().build().toString())
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(5)).cachePrivate())
                .body(storage.loadAvatar(userId));
    }
}

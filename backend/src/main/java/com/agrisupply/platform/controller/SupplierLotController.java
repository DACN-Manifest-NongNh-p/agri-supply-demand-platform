package com.agrisupply.platform.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.agrisupply.platform.dto.SupplyDtos.CancelRequest;
import com.agrisupply.platform.dto.SupplyDtos.ExtendRequest;
import com.agrisupply.platform.dto.SupplyDtos.LotCreateRequest;
import com.agrisupply.platform.dto.SupplyDtos.LotDraftRequest;
import com.agrisupply.platform.dto.SupplyDtos.LotRevisionRequest;
import com.agrisupply.platform.dto.SupplyDtos.LotSummary;
import com.agrisupply.platform.dto.SupplyDtos.LotView;
import com.agrisupply.platform.dto.SupplyDtos.PublishCheckView;
import com.agrisupply.platform.dto.SupplyDtos.PublishRequest;
import com.agrisupply.platform.dto.SupplyDtos.QuantityEventView;
import com.agrisupply.platform.dto.SupplyDtos.VersionView;
import com.agrisupply.platform.service.SupplyLotService;

/** The signed-in supplier's supply lots (SRD02-F03 → F08). */
@RestController
@RequestMapping("/api/supplier/lots")
@PreAuthorize("hasRole('SUPPLIER')")
public class SupplierLotController {

    private final SupplyLotService lots;

    public SupplierLotController(SupplyLotService lots) {
        this.lots = lots;
    }

    @GetMapping
    public List<LotSummary> list(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) String status,
                                 @RequestParam(required = false) UUID planId) {
        return lots.list(jwt, status, planId);
    }

    @PostMapping
    public LotView create(@AuthenticationPrincipal Jwt jwt, @RequestBody LotCreateRequest request) {
        return lots.create(jwt, request);
    }

    @GetMapping("/{id}")
    public LotView get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return lots.get(jwt, id);
    }

    /** Saves a draft part by part; a section left out stays as it is (SRD02-FR-22). */
    @PutMapping("/{id}")
    public LotView saveDraft(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody LotDraftRequest request) {
        return lots.saveDraft(jwt, id, request);
    }

    @PostMapping(value = "/{id}/evidence", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public LotView addEvidence(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                               @RequestParam("evidenceType") String evidenceType,
                               @RequestParam(value = "description", required = false) String description,
                               @RequestPart("file") MultipartFile file) {
        return lots.addEvidence(jwt, id, evidenceType, description, file);
    }

    @DeleteMapping("/{id}/evidence/{evidenceId}")
    public LotView removeEvidence(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable UUID evidenceId) {
        return lots.removeEvidence(jwt, id, evidenceId);
    }

    @GetMapping("/{id}/evidence/{evidenceId}/file")
    public ResponseEntity<Resource> evidenceFile(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                                 @PathVariable UUID evidenceId) {
        return DocumentResponses.file(lots.evidenceFile(jwt, id, evidenceId));
    }

    @PostMapping("/{id}/confirm-accuracy")
    public LotView confirmAccuracy(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return lots.confirmAccuracy(jwt, id);
    }

    /** Every check of publication, without publishing (SRD02-FR-35, FR-36). */
    @GetMapping("/{id}/publish-check")
    public PublishCheckView publishCheck(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return lots.publishCheck(jwt, id);
    }

    @PostMapping("/{id}/publish")
    public LotView publish(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                           @RequestBody(required = false) PublishRequest request) {
        return lots.publish(jwt, id, request);
    }

    @PostMapping("/{id}/revise")
    public LotView revise(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody LotRevisionRequest request) {
        return lots.revise(jwt, id, request);
    }

    @PostMapping("/{id}/extend")
    public LotView extend(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody ExtendRequest request) {
        return lots.extend(jwt, id, request);
    }

    @PostMapping("/{id}/cancel")
    public LotView cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                          @RequestBody(required = false) CancelRequest request) {
        return lots.cancel(jwt, id, request);
    }

    @PostMapping("/{id}/copy")
    public LotView copy(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return lots.copy(jwt, id);
    }

    @GetMapping("/{id}/versions")
    public List<VersionView> versions(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return lots.versions(jwt, id);
    }

    @GetMapping("/{id}/quantity-events")
    public List<QuantityEventView> quantityEvents(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return lots.quantityEvents(jwt, id);
    }
}

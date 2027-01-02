package com.agrisupply.platform.service;

import java.time.LocalDate;
import java.util.UUID;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.agrisupply.platform.domain.SupplyTypes;
import com.agrisupply.platform.domain.SupplyTypes.DeliveryMethod;
import com.agrisupply.platform.dto.SupplyDtos.MarketFilter;
import com.agrisupply.platform.dto.SupplyDtos.MarketLotCard;
import com.agrisupply.platform.dto.SupplyDtos.MarketLotDetail;
import com.agrisupply.platform.dto.SupplyDtos.MarketPage;
import com.agrisupply.platform.dto.SupplyDtos.TermsView;
import com.agrisupply.platform.exception.FieldErrors;
import com.agrisupply.platform.repository.MarketRepository;
import com.agrisupply.platform.repository.SupplyLotRepository;
import com.agrisupply.platform.repository.SupplyLotRepository.EvidenceRow;
import com.agrisupply.platform.repository.SupplyLotRepository.LotRow;

/** Lots on offer, for any signed-in user (SRD02-F09). */
@Service
public class MarketService {

    /** Shown with every lot's quality information (SRD02-FR-55, C-01). */
    public static final String DISCLAIMER = "Quality information and standards are declared by the supplier with their evidence. "
            + "Farmora does not certify the quality of produce; quantity and quality are checked at delivery.";

    static final int DEFAULT_SIZE = 20;
    static final int MAX_SIZE = 50;

    private final UserService users;
    private final MarketRepository market;
    private final SupplyLotRepository lots;
    private final LotAssembler assembler;
    private final DocumentStorage storage;

    public MarketService(UserService users, MarketRepository market, SupplyLotRepository lots, LotAssembler assembler,
                         DocumentStorage storage) {
        this.users = users;
        this.market = market;
        this.lots = lots;
        this.assembler = assembler;
        this.storage = storage;
    }

    @Transactional
    public MarketPage search(Jwt jwt, MarketFilter input) {
        MarketFilter filter = clean(input);
        MarketRepository.Page page = market.search(filter, users.sync(jwt).id(), SupplyTypes.today());
        return new MarketPage(page.items(), filter.page(), filter.size(), page.total());
    }

    /**
     * SRD02-FR-55, FR-56: the current version, available quantity only; no holds, versions or reasons. The street
     * address and coordinates of the hand-over place go to the lot's owner only (SUP06-D02, NFR-16).
     */
    @Transactional
    public MarketLotDetail detail(Jwt jwt, String lotCode) {
        LocalDate today = SupplyTypes.today();
        MarketLotCard card = market.card(lotCode, users.sync(jwt).id(), today).orElseThrow(() -> VerificationWorkflow.notFound("The lot is not on offer"));
        LotRow lot = lots.findByCode(lotCode).orElseThrow();
        LotAssembler.Parts parts = assembler.parts(lot);
        TermsView terms = LotAssembler.termsView(parts.terms());
        if (card.ownLotId() == null) {
            terms = withoutExactPlace(terms);
        }
        return new MarketLotDetail(card, lot.lotName(), lot.description(), lot.additionalInfo(), lot.harvestDate(),
                lot.expectedHarvestDate(), lot.moq(), lot.areaCode(), lot.areaName(), lot.ward(), lot.planCode(), lot.season(),
                lot.cultivationMethod(), lot.pucVerified() ? lot.puc() : null, LotAssembler.qualityValues(parts.quality()),
                LotAssembler.standards(parts.standards()), lot.packagingType(), lot.packagingSpec(), lot.storageCondition(),
                lot.storageTemperature(), LotAssembler.evidence(parts.evidence(), true), terms,
                lot.currentVersion(), DISCLAIMER, market.openAuctionOf(lotCode).orElse(null));
    }

    /** Province and ward stay; the street address, the map place and the coordinates do not. */
    private static TermsView withoutExactPlace(TermsView t) {
        return t == null ? null : new TermsView(t.askingPrice(), t.currency(), t.priceUnit(), t.priceNote(),
                t.deliveryProvince(), t.deliveryWard(), null, t.deliveryLocationSource(), null, null, null,
                t.deliveryZoneCode(), t.deliveryZoneName(), t.deliveryMethod(), t.transportConditions(),
                t.transitStorageConditions(), t.partialSupplyAllowed(), t.offerValidUntil(), t.termsDescription());
    }

    /** A file of a lot on offer that a published version shows. */
    @Transactional(readOnly = true)
    public DocumentStorage.Download evidenceFile(String lotCode, UUID evidenceId) {
        market.card(lotCode, null, SupplyTypes.today()).orElseThrow(() -> VerificationWorkflow.notFound("The lot is not on offer"));
        LotRow lot = lots.findByCode(lotCode).orElseThrow();
        EvidenceRow file = lots.evidence(lot.id(), evidenceId).filter(e -> e.firstVersion() != null)
                .orElseThrow(() -> VerificationWorkflow.notFound("File not found"));
        return new DocumentStorage.Download(storage.load(file.fileUrl()), file.fileName(), file.contentType());
    }

    static MarketFilter clean(MarketFilter f) {
        FieldErrors errors = new FieldErrors();
        String method = SupplyInputs.code(f.deliveryMethod());
        errors.oneOf("deliveryMethod", method, DeliveryMethod.class);
        String sort = SupplyInputs.text(f.sort());
        if (sort != null && !java.util.Set.of("newest", "price", "ready", "quantity").contains(sort)) {
            errors.add("sort", "Sort by newest, price, ready or quantity");
        }
        if (f.availableFrom() != null && f.availableTo() != null && f.availableTo().isBefore(f.availableFrom())) {
            errors.add("availableTo", "On or after the start of the window");
        }
        if (f.priceMin() != null && f.priceMax() != null && f.priceMax().compareTo(f.priceMin()) < 0) {
            errors.add("priceMax", "At least the lowest price");
        }
        errors.throwIfAny("Check the search filters");
        int size = f.size() <= 0 ? DEFAULT_SIZE : Math.min(f.size(), MAX_SIZE);
        return new MarketFilter(f.productId(), f.varietyId(), SupplyInputs.text(f.province()), SupplyInputs.code(f.zone()),
                f.minQuantityKg(), f.maxGradeRank(), SupplyInputs.code(f.standard()), f.pucVerified(), f.availableFrom(),
                f.availableTo(), f.priceMin(), f.priceMax(), method, sort, Math.max(f.page(), 0), size, f.originChecked(),
                SupplyInputs.text(f.search()));
    }
}

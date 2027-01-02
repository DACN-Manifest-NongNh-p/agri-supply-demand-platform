package com.agrisupply.platform.service;

import static com.agrisupply.platform.service.VerificationFixtures.review;
import static com.agrisupply.platform.service.VerificationFixtures.signedIn;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import com.agrisupply.platform.domain.SupplyTypes;
import com.agrisupply.platform.dto.SupplyDtos.LotBasics;
import com.agrisupply.platform.dto.SupplyDtos.LotCreateRequest;
import com.agrisupply.platform.dto.SupplyDtos.PlanRequest;
import com.agrisupply.platform.dto.SupplyDtos.QuickPlan;
import com.agrisupply.platform.exception.ValidationFailedException;
import com.agrisupply.platform.repository.ProductionAreaRepository;
import com.agrisupply.platform.repository.ProductionAreaRepository.AreaRow;
import com.agrisupply.platform.repository.ProductionPlanRepository;
import com.agrisupply.platform.repository.ProductionPlanRepository.PlanRow;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplierRepository.SupplierRow;
import com.agrisupply.platform.repository.SupplyCatalogRepository;
import com.agrisupply.platform.repository.SupplyCatalogRepository.UnitRow;
import com.agrisupply.platform.repository.SupplyCatalogRepository.VarietyRow;
import com.agrisupply.platform.repository.SupplyLotRepository;
import com.agrisupply.platform.repository.SupplyLotRepository.LotRow;
import com.fasterxml.jackson.databind.ObjectMapper;

class SupplyLotServiceTest {

    private static final UUID AREA = UUID.randomUUID();
    private static final UUID PLAN = UUID.randomUUID();
    private static final UUID LOT = UUID.randomUUID();

    private final UserService users = signedIn("s1");
    private final SupplierRepository suppliers = mock(SupplierRepository.class);
    private final ProductionAreaRepository areas = mock(ProductionAreaRepository.class);
    private final ProductionPlanRepository plans = mock(ProductionPlanRepository.class);
    private final SupplyLotRepository lots = mock(SupplyLotRepository.class);
    private final SupplyCatalogRepository catalog = mock(SupplyCatalogRepository.class);
    private final ObjectMapper json = new ObjectMapper();
    private final SupplyLotService service = new SupplyLotService(users, plans, lots, catalog, mock(LotAssembler.class),
            mock(LotQuantityService.class), mock(DocumentStorage.class), mock(PlatformRuleService.class), json,
            new ProductionPlanService(users, suppliers, areas, plans, lots, catalog, json));

    @BeforeEach
    void stored() {
        when(suppliers.find("s1")).thenReturn(Optional.of(new SupplierRow("s1", "INDIVIDUAL_FARMER", "Nguyen Van Hoa", null,
                null, null, null, null, null, null, null, review("VERIFIED"))));
        when(areas.find(AREA)).thenReturn(Optional.of(new AreaRow(AREA, "PA-1", "s1", "Vườn 1", "Đồng Tháp", "Mỹ Xương",
                "Ấp Mỹ Thạnh", "MANUAL", null, null, null, BigDecimal.ONE, "OTHER", null, false, false, false, null, null, null,
                review("NOT_SUBMITTED"))));
        when(catalog.variety(any())).thenReturn(Optional.of(new VarietyRow(3, 7, "Cát Hòa Lộc", "Mango", "Xoài")));
        when(catalog.unit("KG")).thenReturn(Optional.of(new UnitRow(1, "KG", "kg", "QUANTITY_WEIGHT", BigDecimal.ONE)));
        when(catalog.areaProductIds(AREA)).thenReturn(Set.of());
        when(catalog.unitCodes("QUANTITY_WEIGHT")).thenReturn(Set.of("KG"));
        when(plans.plannedHa(any(), any(), any(), any())).thenReturn(new BigDecimal("0.4"));
        when(plans.insert(any(), anyLong(), anyLong(), any())).thenReturn(PLAN);
        PlanRow plan = mock(PlanRow.class);
        when(plan.id()).thenReturn(PLAN);
        when(plan.areaId()).thenReturn(AREA);
        when(plans.find(PLAN)).thenReturn(Optional.of(plan));
        when(lots.insert(any(), any(), any(), anyLong(), anyLong(), any(), anyLong())).thenReturn(LOT);
        when(lots.find(LOT)).thenReturn(Optional.of(mock(LotRow.class)));
    }

    private static LotBasics basics(LocalDate from) {
        return new LotBasics(null, null, null, null, new BigDecimal("2000"), "KG", null, null, from, null);
    }

    private static QuickPlan quick(String hectares) {
        return new QuickPlan(AREA, 3L, new BigDecimal(hectares));
    }

    private ValidationFailedException refused(LotCreateRequest request) {
        return catchThrowableOfType(ValidationFailedException.class, () -> service.create(null, request));
    }

    @Test
    void aQuickPlanIsMadeWithTheLot() {
        LocalDate from = SupplyTypes.today().plusDays(20);

        service.create(null, new LotCreateRequest(null, quick("0.5"), basics(from)));

        ArgumentCaptor<PlanRequest> plan = ArgumentCaptor.forClass(PlanRequest.class);
        verify(plans).insert(eq("s1"), eq(7L), eq(1L), plan.capture());
        assertThat(plan.getValue().harvestStart()).isEqualTo(from);
        assertThat(plan.getValue().season()).isEqualTo("QUANH_NAM");
        assertThat(plan.getValue().expectedQuantity()).isEqualByComparingTo("2000");
        verify(lots).insert(eq(PLAN), eq("s1"), eq(AREA), anyLong(), anyLong(), any(), eq(1L));
    }

    @Test
    void aQuickPlanLargerThanTheFreeAreaWritesNothing() {
        var error = refused(new LotCreateRequest(null, quick("0.7"), basics(SupplyTypes.today().plusDays(20))));

        assertThat(error.getErrors()).containsOnlyKeys("quickPlan.cultivationAreaHa");
        verify(plans, never()).insert(any(), anyLong(), anyLong(), any());
        verify(lots, never()).insert(any(), any(), any(), anyLong(), anyLong(), any(), anyLong());
    }

    @Test
    void aPlanAndAQuickPlanAreNotTakenTogether() {
        var error = refused(new LotCreateRequest(PLAN, quick("0.5"), basics(SupplyTypes.today())));

        assertThat(error.getErrors()).containsOnlyKeys("productionPlanId");
    }
}

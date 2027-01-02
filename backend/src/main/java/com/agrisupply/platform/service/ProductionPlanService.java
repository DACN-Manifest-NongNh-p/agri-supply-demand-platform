package com.agrisupply.platform.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.agrisupply.platform.domain.SupplyTypes;
import com.agrisupply.platform.domain.SupplyTypes.LotStatus;
import com.agrisupply.platform.domain.SupplyTypes.PlanStatus;
import com.agrisupply.platform.domain.VerificationTypes.Status;
import com.agrisupply.platform.dto.SupplyDtos.CapacityView;
import com.agrisupply.platform.dto.SupplyDtos.PlanAreaView;
import com.agrisupply.platform.dto.SupplyDtos.PlanChangeView;
import com.agrisupply.platform.dto.SupplyDtos.PlanRequest;
import com.agrisupply.platform.dto.SupplyDtos.PlanView;
import com.agrisupply.platform.repository.ProductionAreaRepository;
import com.agrisupply.platform.repository.ProductionAreaRepository.AreaRow;
import com.agrisupply.platform.repository.ProductionPlanRepository;
import com.agrisupply.platform.repository.ProductionPlanRepository.LotStats;
import com.agrisupply.platform.repository.ProductionPlanRepository.PlanRow;
import com.agrisupply.platform.repository.SupplierRepository;
import com.agrisupply.platform.repository.SupplyCatalogRepository;
import com.agrisupply.platform.repository.SupplyCatalogRepository.UnitRow;
import com.agrisupply.platform.repository.SupplyCatalogRepository.VarietyRow;
import com.agrisupply.platform.repository.SupplyLotRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

/** The signed-in supplier's production plans (SRD02-F01, F02). */
@Service
public class ProductionPlanService {

    private final UserService users;
    private final SupplierRepository suppliers;
    private final ProductionAreaRepository areas;
    private final ProductionPlanRepository plans;
    private final SupplyLotRepository lots;
    private final SupplyCatalogRepository catalog;
    private final ObjectMapper json;

    public ProductionPlanService(UserService users, SupplierRepository suppliers, ProductionAreaRepository areas,
                                 ProductionPlanRepository plans, SupplyLotRepository lots, SupplyCatalogRepository catalog,
                                 ObjectMapper json) {
        this.users = users;
        this.suppliers = suppliers;
        this.areas = areas;
        this.plans = plans;
        this.lots = lots;
        this.catalog = catalog;
        this.json = json;
    }

    @Transactional
    public List<PlanView> list(Jwt jwt, UUID areaId, String season, Integer year, String status, boolean usableOnly) {
        String me = users.sync(jwt).id();
        return plans.bySupplier(me, areaId, SupplyInputs.code(season), year, SupplyInputs.code(status)).stream()
                .map(plan -> view(plan, false))
                .filter(plan -> !usableOnly || plan.usable())
                .toList();
    }

    @Transactional
    public PlanView get(Jwt jwt, UUID id) {
        return view(own(users.sync(jwt).id(), id, false), true);
    }

    /** Area free on a production area over a period (SRD02-FR-04, D05). */
    @Transactional
    public CapacityView capacity(Jwt jwt, UUID areaId, LocalDate from, LocalDate to, UUID excludePlanId) {
        String me = users.sync(jwt).id();
        AreaRow area = areas.find(areaId).filter(a -> a.supplierId().equals(me))
                .orElseThrow(() -> VerificationWorkflow.notFound("Production area not found"));
        if (from == null || to == null || to.isBefore(from)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Give a production period: from, then to");
        }
        BigDecimal total = area.totalAreaHa() == null ? BigDecimal.ZERO : area.totalAreaHa();
        BigDecimal planned = plans.plannedHa(areaId, from, to, excludePlanId);
        return new CapacityView(areaId, total, planned, total.subtract(planned).max(BigDecimal.ZERO));
    }

    @Transactional
    public PlanView create(Jwt jwt, PlanRequest input) {
        return view(createFor(users.sync(jwt).id(), input), true);
    }

    /** A new plan of the supplier, also made together with a lot (SUP-05 quick plan). */
    @Transactional
    public PlanRow createFor(String me, PlanRequest input) {
        PlanRequest plan = PlanDefaults.fill(SupplyInputs.plan(input), null, SupplyTypes.today());
        if (plan.productionAreaId() != null) {
            plans.lockArea(plan.productionAreaId());
        }
        Checked checked = check(me, plan, null);
        UUID id = plans.insert(me, checked.variety().productId(), checked.unit().id(), plan);
        return plans.find(id).orElseThrow();
    }

    @Transactional
    public PlanView update(Jwt jwt, UUID id, PlanRequest input) {
        String me = users.sync(jwt).id();
        PlanRow before = own(me, id, true);
        if (!PlanStatus.ACTIVE.name().equals(before.status())) {
            throw VerificationWorkflow.conflict("Only an active plan can be changed");
        }
        PlanRequest plan = PlanDefaults.fill(SupplyInputs.plan(input), before, SupplyTypes.today());
        plans.lockArea(before.areaId());
        if (plan.productionAreaId() != null && !plan.productionAreaId().equals(before.areaId())) {
            plans.lockArea(plan.productionAreaId());
        }
        Checked checked = check(me, plan, before);
        Map<String, Map<String, Object>> changes = changes(before, plan);
        if (changes.isEmpty()) {
            return view(before, true);
        }
        plans.update(id, checked.variety().productId(), checked.unit().id(), plan);
        plans.addChange(id, write(changes), me);
        return view(plans.find(id).orElseThrow(), true);
    }

    @Transactional
    public List<PlanChangeView> changes(Jwt jwt, UUID id) {
        own(users.sync(jwt).id(), id, false);
        return plans.changes(id).stream().map(row -> {
            try {
                return new PlanChangeView(row.id(), json.readTree(row.changes()), row.changedBy(), row.changedByName(), row.changedAt());
            } catch (JsonProcessingException failure) {
                throw new IllegalStateException("Stored plan change is not JSON", failure);
            }
        }).toList();
    }

    /** SRD02-FR-12: no new lots; existing lots stay as they are. */
    @Transactional
    public PlanView close(Jwt jwt, UUID id) {
        String me = users.sync(jwt).id();
        PlanRow plan = own(me, id, true);
        if (!PlanStatus.ACTIVE.name().equals(plan.status())) {
            throw VerificationWorkflow.conflict("Only an active plan can be closed");
        }
        plans.close(id);
        plans.addChange(id, write(Map.of("status", Map.of("from", plan.status(), "to", PlanStatus.CLOSED.name()))), me);
        return view(plans.find(id).orElseThrow(), true);
    }

    /** SRD02-FR-13: only while every lot is a draft or cancelled; the drafts are cancelled with the plan. */
    @Transactional
    public PlanView cancel(Jwt jwt, UUID id) {
        String me = users.sync(jwt).id();
        PlanRow plan = own(me, id, true);
        if (!PlanStatus.ACTIVE.name().equals(plan.status())) {
            throw VerificationWorkflow.conflict("Only an active plan can be cancelled");
        }
        boolean published = plans.lotStatuses(id).stream()
                .anyMatch(s -> !LotStatus.DRAFT.name().equals(s) && !LotStatus.CANCELLED.name().equals(s));
        if (published) {
            throw VerificationWorkflow.conflict("The plan has published lots; close the plan instead");
        }
        lots.cancelDrafts(id, "The production plan was cancelled");
        plans.cancel(id);
        plans.addChange(id, write(Map.of("status", Map.of("from", plan.status(), "to", PlanStatus.CANCELLED.name()))), me);
        return view(plans.find(id).orElseThrow(), true);
    }

    // ── Internals ─────────────────────────────────────────────────────────

    private record Checked(VarietyRow variety, UnitRow unit) {
    }

    /** Runs every plan check (SRD02-FR-06) and throws them together (FR-07). */
    private Checked check(String me, PlanRequest plan, PlanRow before) {
        AreaRow area = plan.productionAreaId() == null ? null
                : areas.find(plan.productionAreaId()).filter(a -> a.supplierId().equals(me)).orElse(null);
        boolean identityVerified = suppliers.find(me).map(s -> Status.VERIFIED.name().equals(s.review().status())).orElse(false);
        VarietyRow variety = catalog.variety(plan.varietyId()).orElse(null);
        UnitRow unit = catalog.unit(plan.quantityUnit()).filter(u -> "QUANTITY_WEIGHT".equals(u.category())).orElse(null);
        Set<Long> areaProducts = area == null ? Set.of() : catalog.areaProductIds(area.id());

        BigDecimal free = null;
        if (area != null && area.totalAreaHa() != null && plan.productionStart() != null && plan.productionEnd() != null
                && !plan.productionEnd().isBefore(plan.productionStart())) {
            BigDecimal planned = plans.plannedHa(area.id(), plan.productionStart(), plan.productionEnd(),
                    before == null ? null : before.id());
            free = area.totalAreaHa().subtract(planned).max(BigDecimal.ZERO);
        }

        PlanRules.Stored stored = null;
        LotStats stats = null;
        if (before != null) {
            stats = plans.lotStats(before.id());
            stored = new PlanRules.Stored(before.areaId(), before.varietyId(), before.unitCode(), before.productionYear(),
                    before.productionEnd(), stats.lots() > 0);
        }
        PlanRules.Context context = new PlanRules.Context(area != null,
                area != null && !Status.REJECTED.name().equals(area.review().status()), identityVerified, areaProducts,
                variety == null ? null : variety.productId(), unit != null, free, stored,
                stats == null ? null : stats.harvestFrom(), stats == null ? null : stats.harvestTo(), SupplyTypes.today());
        PlanRules.check(plan, context).throwIfAny("Check the production plan");
        return new Checked(variety, unit);
    }

    private PlanRow own(String me, UUID id, boolean lock) {
        return (lock ? plans.findForUpdate(id) : plans.find(id)).filter(plan -> plan.supplierId().equals(me))
                .orElseThrow(() -> VerificationWorkflow.notFound("Production plan not found"));
    }

    PlanView view(PlanRow plan, boolean withLots) {
        LotStats stats = plans.lotStats(plan.id());
        String reason = unusableReason(plan);
        BigDecimal declared = stats.declaredKg().divide(plan.unitFactor(), 3, java.math.RoundingMode.HALF_UP).stripTrailingZeros();
        return new PlanView(plan.id(), plan.planCode(), plan.status(),
                new PlanAreaView(plan.areaId(), plan.areaCode(), plan.areaName(), plan.province(), plan.ward(),
                        plan.detailAddress(), plan.areaTotalHa(), plan.areaStatus()),
                plan.productId(), plan.productName(), plan.productNameVi(), plan.varietyId(), plan.varietyName(),
                plan.productionYear(), plan.season(), plan.productionStart(), plan.productionEnd(), plan.sowingDate(),
                plan.growthDays(), plan.harvestStart(), plan.harvestEnd(), plan.cultivationAreaHa(), plan.cultivationMethod(),
                plan.productionType(), plan.expectedQuantity(), plan.unitCode(), plan.technicalInfo(), plan.notes(),
                plan.yieldFactors(), reason == null, reason, stats.lots(), declared, PlanRules.lockedFields(stats.lots() > 0),
                withLots ? plans.lots(plan.id()) : List.of(), plan.createdAt(), plan.updatedAt(), plan.closedAt(),
                plan.cancelledAt());
    }

    /** SRD02-D03 and FR-15: why lots cannot be made from the plan now, or null when they can. */
    static String unusableReason(PlanRow plan) {
        if (PlanStatus.CLOSED.name().equals(plan.status())) {
            return "The plan is closed";
        }
        if (PlanStatus.CANCELLED.name().equals(plan.status())) {
            return "The plan is cancelled";
        }
        if (!Status.VERIFIED.name().equals(plan.identityStatus())) {
            return "Your supplier identity is not verified";
        }
        if (Status.REJECTED.name().equals(plan.areaStatus())) {
            return "The production area was rejected";
        }
        return null;
    }

    /** Field → from / to, for the change history (SRD02-FR-11). */
    private static Map<String, Map<String, Object>> changes(PlanRow before, PlanRequest after) {
        Map<String, Map<String, Object>> changes = new LinkedHashMap<>();
        diff(changes, "productionAreaId", before.areaId(), after.productionAreaId());
        diff(changes, "varietyId", before.varietyId(), after.varietyId());
        diff(changes, "productionYear", before.productionYear(), after.productionYear());
        diff(changes, "season", before.season(), after.season());
        diff(changes, "productionStart", before.productionStart(), after.productionStart());
        diff(changes, "productionEnd", before.productionEnd(), after.productionEnd());
        diff(changes, "sowingDate", before.sowingDate(), after.sowingDate());
        diff(changes, "growthDays", before.growthDays(), after.growthDays());
        diff(changes, "harvestStart", before.harvestStart(), after.harvestStart());
        diff(changes, "harvestEnd", before.harvestEnd(), after.harvestEnd());
        diff(changes, "cultivationAreaHa", before.cultivationAreaHa(), after.cultivationAreaHa());
        diff(changes, "cultivationMethod", before.cultivationMethod(), after.cultivationMethod());
        diff(changes, "productionType", before.productionType(), after.productionType());
        diff(changes, "expectedQuantity", before.expectedQuantity(), after.expectedQuantity());
        diff(changes, "quantityUnit", before.unitCode(), after.quantityUnit());
        diff(changes, "technicalInfo", before.technicalInfo(), after.technicalInfo());
        diff(changes, "notes", before.notes(), after.notes());
        diff(changes, "yieldFactors", before.yieldFactors(), after.yieldFactors());
        return changes;
    }

    private static void diff(Map<String, Map<String, Object>> changes, String field, Object from, Object to) {
        boolean same = from instanceof BigDecimal a && to instanceof BigDecimal b ? a.compareTo(b) == 0
                : from instanceof Long a && to instanceof Long b ? a.equals(b)
                : Objects.equals(from == null ? null : String.valueOf(from), to == null ? null : String.valueOf(to));
        if (!same) {
            Map<String, Object> change = new LinkedHashMap<>();
            change.put("from", from == null ? null : String.valueOf(from));
            change.put("to", to == null ? null : String.valueOf(to));
            changes.put(field, change);
        }
    }

    private String write(Object value) {
        try {
            return json.writeValueAsString(value);
        } catch (JsonProcessingException failure) {
            throw new IllegalStateException("Could not write the plan change", failure);
        }
    }
}

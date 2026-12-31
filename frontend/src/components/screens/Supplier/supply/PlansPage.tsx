// Supply · Production plans (SRD02-F01, F02).
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpDown, PackagePlus, Plus, SearchX, Sprout } from "lucide-react";
import { FilterChips, type Chip } from "@/components/list/FilterChips";
import { FilterDrawer, type FilterField } from "@/components/list/FilterDrawer";
import { ListToolbar } from "@/components/list/ListToolbar";
import { Pager } from "@/components/list/Pager";
import { useListParams } from "@/components/list/useListParams";
import "@/components/list/list.css";
import { planApi } from "@/lib/supply/api";
import { cropName, day, METHOD_LABEL, options, PLAN_STATUS_LABEL, qty, SEASON_LABEL } from "@/lib/supply/labels";
import type { Plan, PlanStatus } from "@/lib/supply/types";
import { matchesQuery } from "@/lib/text";
import { useResource } from "@/lib/verification/api";
import { dataLabel, t } from "@/i18n";

const PAGE_SIZE = 20;
const FILTER_KEYS = ["area", "season", "year", "method", "harvestFrom", "harvestTo"] as const;
type FilterKey = (typeof FILTER_KEYS)[number];

const TABS: { id: string; label: string; status?: PlanStatus }[] = [
  { id: "active", label: t("common.active"), status: "ACTIVE" },
  { id: "closed", label: t("common.closed"), status: "CLOSED" },
  { id: "cancelled", label: t("common.cancelled"), status: "CANCELLED" },
  { id: "all", label: t("common.all") },
];

const SORT_OPTIONS = [
  { value: "-updated", label: t("supplier.plans.recentlyUpdated") },
  { value: "updated", label: t("supplier.plans.oldestFirst") },
  { value: "harvest", label: t("supplier.plans.harvestSoonest") },
  { value: "code", label: t("supplier.plans.planCodeAZ") },
  { value: "-expected", label: t("supplier.plans.largestExpectedYield") },
];

const STATUS_CLASS: Record<PlanStatus, string> = { ACTIVE: "is-success", CLOSED: "is-neutral", CANCELLED: "is-neutral" };

/** kg of an expected quantity, to compare plans in different units. */
const KG: Record<string, number> = { KG: 1, TA: 100, TAN: 1000 };

function compare(sort: string) {
  const desc = sort.startsWith("-");
  const key = desc ? sort.slice(1) : sort;
  const value = (plan: Plan): string | number => {
    switch (key) {
      case "harvest":
        return plan.harvestStart;
      case "code":
        return plan.planCode;
      case "expected":
        return plan.expectedQuantity * (KG[plan.quantityUnit] ?? 1);
      case "area":
        return plan.area.areaName;
      default:
        return plan.updatedAt;
    }
  };
  return (a: Plan, b: Plan) => {
    const x = value(a);
    const y = value(b);
    const order = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
    return desc ? -order : order;
  };
}

export default function PlansPage() {
  const navigate = useNavigate();
  const plans = useResource(() => planApi.list(), []);
  const list = useListParams(FILTER_KEYS, { sort: "-updated", tab: "active" });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const all = useMemo(() => plans.data ?? [], [plans.data]);

  const areas = useMemo(() => Array.from(new Map(all.map((plan) => [plan.area.id, plan.area])).values()), [all]);
  const years = useMemo(() => Array.from(new Set(all.map((plan) => plan.productionYear))).sort(), [all]);
  const tab = TABS.find((item) => item.id === list.tab) ?? TABS[0];
  const f = list.filters;

  const matching = all.filter(
    (plan) =>
      matchesQuery(list.q, [plan.planCode, plan.productName, plan.productNameVi, plan.varietyName, plan.area.areaName, plan.area.areaCode]) &&
      (!f.area || plan.area.id === f.area) &&
      (!f.season || plan.season === f.season) &&
      (!f.year || String(plan.productionYear) === f.year) &&
      (!f.method || plan.cultivationMethod === f.method) &&
      (!f.harvestFrom || plan.harvestStart >= f.harvestFrom) &&
      (!f.harvestTo || plan.harvestStart <= f.harvestTo),
  );
  const rows = matching.filter((plan) => !tab.status || plan.status === tab.status).sort(compare(list.sort));
  const pageRows = rows.slice((list.page - 1) * PAGE_SIZE, list.page * PAGE_SIZE);
  const countOf = (status?: PlanStatus) => matching.filter((plan) => !status || plan.status === status).length;

  const fields: FilterField[] = [
    { key: "area", label: t("common.productionArea"), group: t("common.place"), type: "select", options: areas.map((area) => ({ value: area.id, label: `${area.areaName} (${area.areaCode})` })) },
    { key: "season", label: t("common.season"), group: t("common.season"), type: "select", options: options(SEASON_LABEL) },
    { key: "year", label: t("supplier.common.productionYear"), group: t("common.season"), type: "select", options: years.map((year) => ({ value: String(year), label: String(year) })) },
    { key: "method", label: t("common.farmingMethod"), group: t("supplier.plans.farming"), type: "select", options: options(METHOD_LABEL) },
    { key: "harvestFrom", label: t("supplier.plans.harvestStartsFrom"), group: t("common.harvest"), type: "date" },
    { key: "harvestTo", label: t("supplier.plans.harvestStartsUntil"), group: t("common.harvest"), type: "date" },
  ];
  const chipValue = (key: FilterKey, value: string) => {
    if (key === "area") return areas.find((area) => area.id === value)?.areaName ?? value;
    if (key === "season") return SEASON_LABEL[value as keyof typeof SEASON_LABEL] ?? value;
    if (key === "method") return METHOD_LABEL[value as keyof typeof METHOD_LABEL] ?? value;
    if (key === "harvestFrom" || key === "harvestTo") return day(value);
    return value;
  };
  const chips: Chip[] = FILTER_KEYS.filter((key) => f[key]).map((key) => ({ key, label: fields.find((field) => field.key === key)?.label ?? key, value: chipValue(key, f[key]) }));

  const sortHeader = (key: string, label: string, numeric = false) => {
    const on = list.sort.replace(/^-/, "") === key;
    const desc = list.sort.startsWith("-");
    const Icon = !on ? ArrowUpDown : desc ? ArrowDown : ArrowUp;
    return (
      <th className={numeric ? "ls-num" : undefined} aria-sort={on ? (desc ? "descending" : "ascending") : "none"}>
        <button type="button" className={on ? "ls-th-sort is-on" : "ls-th-sort"} onClick={() => list.setSort(on && !desc ? `-${key}` : key)}>
          {label} <Icon size={13} aria-hidden="true" />
        </button>
      </th>
    );
  };

  return (
    <main className="ph-main ls-screen">
      <header className="ls-head ph-page-head--icon">
        <div>
          <h1 className="ls-title">
            <span className="ph-title-icon" aria-hidden="true">
              <Sprout size={22} />
            </span>
            {t("supplier.common.productionPlans")}
          </h1>
        </div>
        <Link to="/supplier/plans/new" className="ls-btn ls-btn--primary">
          <Plus size={16} /> {t("supplier.plans.newPlan")}
        </Link>
      </header>

      <section className="ls-card">
        <div className="ls-tabs" role="tablist" aria-label={t("supplier.plans.planStatus")}>
          {TABS.map((item) => (
            <button key={item.id} type="button" role="tab" className="ls-tab" aria-selected={item.id === tab.id} onClick={() => list.setTab(item.id)}>
              {item.label}
              <span className="ls-tab-count">{countOf(item.status)}</span>
            </button>
          ))}
        </div>

        <ListToolbar
          q={list.q}
          onQ={list.setQ}
          placeholder={t("supplier.plans.searchPlanCodeCropVarietyArea")}
          sort={list.sort}
          sortOptions={SORT_OPTIONS}
          onSort={list.setSort}
          activeFilters={list.activeFilters}
          onOpenFilters={() => setFiltersOpen(true)}
        />
        <FilterChips chips={chips} onRemove={(key) => list.setFilters({ [key]: "" })} onClear={list.clearFilters} />

        {plans.loading && !plans.data ? (
          <div className="ls-skeleton" aria-busy="true">
            <span />
            <span />
            <span />
            <span />
          </div>
        ) : plans.error ? (
          <div className="ls-error" role="alert">
            <span>{plans.error.message}</span>
            <button type="button" className="ls-btn" onClick={() => void plans.reload()}>
              {t("supplier.plans.retry")}
            </button>
          </div>
        ) : all.length === 0 ? (
          <div className="ls-empty">
            <span className="ls-empty-icon">
              <Sprout size={26} aria-hidden="true" />
            </span>
            <strong>{t("supplier.plans.noProductionPlansYet")}</strong>
            <Link to="/supplier/plans/new" className="ls-btn ls-btn--primary">
              <Plus size={16} /> {t("supplier.plans.newPlan")}
            </Link>
          </div>
        ) : rows.length === 0 ? (
          <div className="ls-empty">
            <span className="ls-empty-icon">
              <SearchX size={24} aria-hidden="true" />
            </span>
            <strong>{t("supplier.plans.noResults")}</strong>
            {(list.q || list.activeFilters > 0) && (
              <button
                type="button"
                className="ls-btn"
                onClick={() => {
                  list.clearFilters();
                  list.setQ("");
                }}
              >
                {t("common.clearFilters")}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="ls-table-wrap">
              <table className="ls-table">
                <thead>
                  <tr>
                    {sortHeader("code", t("supplier.common.plan"))}
                    <th>{t("common.variety")}</th>
                    {sortHeader("area", t("common.productionArea"))}
                    <th>{t("common.season")}</th>
                    <th>{t("supplier.common.year")}</th>
                    {sortHeader("harvest", t("supplier.plans.harvestStarts"))}
                    {sortHeader("expected", t("supplier.plans.expected"), true)}
                    <th className="ls-num">{t("supplier.common.inLots")}</th>
                    <th>{t("common.status")}</th>
                    <th aria-label={t("supplier.plans.actions")} />
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((plan) => (
                    <tr key={plan.id} onClick={() => navigate(`/supplier/plans/${plan.id}`)}>
                      <td>
                        <Link to={`/supplier/plans/${plan.id}`} className="ls-row-link" onClick={(event) => event.stopPropagation()}>
                          <strong>{plan.planCode}</strong>
                          <span className="ls-sub">{cropName(plan.productName, plan.productNameVi)}</span>
                        </Link>
                      </td>
                      <td>{dataLabel(plan.varietyName)}</td>
                      <td>
                        <span className="ls-row-link">
                          <span>{plan.area.areaName}</span>
                          <span className="ls-sub">{plan.area.areaCode}</span>
                        </span>
                      </td>
                      <td>{SEASON_LABEL[plan.season]}</td>
                      <td>{plan.productionYear}</td>
                      <td>{day(plan.harvestStart)}</td>
                      <td className="ls-num">{qty(plan.expectedQuantity, plan.quantityUnit)}</td>
                      <td className="ls-num">
                        {qty(plan.declaredQuantity, plan.quantityUnit)}
                        <div className={plan.declaredQuantity > plan.expectedQuantity ? "ls-meter is-over" : "ls-meter"} aria-hidden="true">
                          <span style={{ width: `${Math.min(100, (plan.declaredQuantity / plan.expectedQuantity) * 100)}%` }} />
                        </div>
                      </td>
                      <td>
                        <span className={`ls-status ${STATUS_CLASS[plan.status]}`}>{PLAN_STATUS_LABEL[plan.status]}</span>
                      </td>
                      <td>
                        {plan.usable && (
                          <Link
                            to={`/supplier/lots/new?plan=${plan.id}`}
                            className="ls-icon-btn"
                            aria-label={t("supplier.plans.createALotFrom", { planCode: plan.planCode })}
                            title={t("supplier.common.createLot")}
                            onClick={(event) => event.stopPropagation()}
                          >
                            <PackagePlus size={17} />
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="ls-cards">
              {pageRows.map((plan) => (
                <li key={plan.id}>
                  <Link to={`/supplier/plans/${plan.id}`} className="ls-mcard">
                    <div className="ls-mcard-top">
                      <span className="ls-row-link">
                        <strong>{plan.planCode}</strong>
                        <span className="ls-sub">{cropName(plan.productName, plan.productNameVi)}</span>
                      </span>
                      <span className={`ls-status ${STATUS_CLASS[plan.status]}`}>{PLAN_STATUS_LABEL[plan.status]}</span>
                    </div>
                    <dl>
                      <dt>{t("common.variety")}</dt>
                      <dd>{dataLabel(plan.varietyName)}</dd>
                      <dt>{t("common.area")}</dt>
                      <dd>{plan.area.areaName}</dd>
                      <dt>{t("supplier.plans.harvestStarts")}</dt>
                      <dd>{day(plan.harvestStart)}</dd>
                      <dt>{t("supplier.plans.expected")}</dt>
                      <dd>{qty(plan.expectedQuantity, plan.quantityUnit)}</dd>
                      <dt>{t("supplier.common.inLots")}</dt>
                      <dd>{qty(plan.declaredQuantity, plan.quantityUnit)}</dd>
                    </dl>
                  </Link>
                </li>
              ))}
            </ul>

            <Pager page={list.page} size={PAGE_SIZE} total={rows.length} onPage={list.setPage} />
          </>
        )}
      </section>

      {filtersOpen && (
        <FilterDrawer fields={fields} values={f} onApply={(values) => list.setFilters(values as Partial<Record<FilterKey, string>>)} onClose={() => setFiltersOpen(false)} />
      )}
    </main>
  );
}

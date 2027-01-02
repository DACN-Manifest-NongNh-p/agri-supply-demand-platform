// SUP-04: the supplier's season plans. Every lot takes its origin from one of them. A row opens its plan in a sheet.
import { Link, useNavigate, useParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { ProductCell } from "@/components/farmora/crop-art";
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table";
import { EmptyState, ListSkeleton, LoadError } from "@/components/farmora/display";
import { FilterBar } from "@/components/farmora/filter-bar";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge } from "@/components/farmora/status-badge";
import { UnitSwitch } from "@/components/farmora/unit-switch";
import { optionsOf, useFilters } from "@/components/farmora/use-filters";
import { Button } from "@/components/ui/button";
import { formatCalendarDate, formatNumber } from "@/lib/format";
import { statusOf } from "@/lib/status";
import { planApi } from "@/lib/supply/api";
import { cropName, SEASON_LABEL } from "@/lib/supply/labels";
import type { Plan } from "@/lib/supply/types";
import { useUnits } from "@/lib/units";
import { useResource } from "@/lib/verification/api";
import { dataLabel, t } from "@/i18n";
import { inKg, planStage, type PlanStage } from "./lotFacts";
import { Share } from "./parts";
import { PlanSheet } from "./PlanSheet";

const STAGES: PlanStage[] = ["GROWING", "HARVESTING", "CLOSED", "CANCELLED"];

/** What is known of the origin of the area a plan grows on. */
const origin = (status: string) =>
  status === "VERIFIED" ? `✓ ${t("landing.trustLabels.origin")}` : status === "NEEDS_ADDITIONAL_INFORMATION" || status === "REJECTED" ? statusOf("production_area", status).label : t("supplier.verification.originDeclared");

export default function PlansPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const plans = useResource(() => planApi.list(), []);
  const units = useUnits();
  const all = plans.data ?? [];
  const areas = [...new Map(all.map((plan) => [plan.area.id, plan.area.areaName]))];
  const { rows, bar } = useFilters(all, (plan) => `${plan.planCode} ${dataLabel(plan.varietyName)} ${cropName(plan.productName, plan.productNameVi)} ${plan.area.areaName}`, [
    { key: "area", label: t("supplier.plans.filterArea"), options: areas.map(([value, label]) => ({ value, label, test: (plan: Plan) => plan.area.id === value })) },
    { key: "crop", label: t("supplier.plans.filterCrop"), options: optionsOf(all, (plan) => cropName(plan.productName, plan.productNameVi)) },
    { key: "season", label: t("common.season"), options: optionsOf(all, (plan) => SEASON_LABEL[plan.season]) },
    { key: "stage", label: t("common.status"), options: STAGES.map((value) => ({ value, label: statusOf("plan", value).label, test: (plan: Plan) => planStage(plan) === value })) },
  ]);

  const columns: Column<Plan>[] = [
    { key: "plan", header: t("supplier.plans.columnPlan"), mobile: "title", sort: (plan) => plan.planCode, cell: (plan) => <ProductCell name={dataLabel(plan.varietyName)} sub={`${plan.planCode} · ${formatNumber(plan.cultivationAreaHa)} ha`} /> },
    { key: "area", header: t("common.productionArea"), sort: (plan) => plan.area.areaName, cell: (plan) => <CellPair plain main={plan.area.areaName} sub={origin(plan.area.status)} /> },
    { key: "season", header: t("common.season"), cell: (plan) => `${SEASON_LABEL[plan.season]} ${plan.productionYear}` },
    { key: "harvest", header: t("common.harvest"), sort: (plan) => plan.harvestStart, cell: (plan) => <span className="tabular">{formatCalendarDate(plan.harvestStart)}</span> },
    {
      key: "packed",
      header: t("supplier.plans.columnPacked", { unit: units.unit.weight }),
      cell: (plan) => {
        const packed = inKg(plan.declaredQuantity, plan.quantityUnit);
        const expected = inKg(plan.expectedQuantity, plan.quantityUnit);
        return (
          <span className="block min-w-36">
            <span className={packed > expected ? "tabular block font-medium text-warning" : "tabular block font-medium"}>
              {units.number("weight", packed)} / {units.number("weight", expected)}
            </span>
            <Share part={packed} whole={expected} />
          </span>
        );
      },
    },
    { key: "stage", header: t("common.status"), mobile: "corner", cell: (plan) => <StatusBadge group="plan" code={planStage(plan)} /> },
    {
      key: "action",
      header: t("supplier.plans.columnAction"),
      mobile: "action",
      cell: (plan) => (
        <Button asChild variant="outline" size="sm" className="relative z-10">
          {plan.usable ? <Link to={`/supplier/lots/new?plan=${plan.id}`}>{t("supplier.plans.newLot")}</Link> : <Link to={`/supplier/plans/${plan.id}`}>{t("common.view")}</Link>}
        </Button>
      ),
    },
  ];

  const add = (
    <Link to="/supplier/plans/new">
      <Plus /> {t("buyer.transactions.makePlan")}
    </Link>
  );

  return (
    <main className="ph-main bf-page">
      <PageHeader title={t("supplier.plans.title")} accent={t("supplier.plans.accent")} description={t("supplier.plans.intro")} actions={<Button asChild>{add}</Button>} />
      {!plans.data ? (
        plans.error ? <LoadError onRetry={() => void plans.reload()} /> : <ListSkeleton />
      ) : all.length === 0 ? (
        <EmptyState
          title={t("supplier.plans.noProductionPlansYet")}
          description={t("supplier.plans.emptyHint")}
          action={
            <Button asChild variant="outline">
              {add}
            </Button>
          }
        />
      ) : (
        <>
          <FilterBar {...bar} placeholder={t("supplier.plans.search")} noun={t("supplier.plans.noun")} tools={<UnitSwitch />} />
          <DataTable caption={t("supplier.plans.title")} columns={columns} rows={rows} rowKey={(plan) => plan.id} rowHref={(plan) => `/supplier/plans/${plan.id}`} />
        </>
      )}
      {id && <PlanSheet key={id} id={id} onChanged={() => void plans.reload()} onClose={() => navigate("/supplier/plans")} />}
    </main>
  );
}

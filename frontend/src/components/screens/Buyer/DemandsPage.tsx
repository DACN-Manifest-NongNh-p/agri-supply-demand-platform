// BUY-05: the buyer's demands, grouped by what is left to do on each.
import { Plus } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { ProductCell } from "@/components/farmora/crop-art";
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table";
import { EmptyState, ListSkeleton, LoadError } from "@/components/farmora/display";
import { PageHeader } from "@/components/farmora/page-header";
import { Countdown } from "@/components/farmora/progress-steps";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { buyerProcurementApi, type DemandView } from "@/lib/procurement/api";
import { useResource } from "@/lib/verification/api";
import { t, translated } from "@/i18n";
import { demandWeight, deliveryPeriod, produceName, warehouseName } from "./model/demandText";
import { useBuyerData } from "./model/store";

const GROUPS: { id: string; label: string; statuses?: DemandView["status"][] }[] = translated(() => [
  { id: "all", label: t("buyer.demands.groupAll") },
  { id: "draft", label: t("common.draft"), statuses: ["DRAFT"] },
  { id: "open", label: t("buyer.demands.statusPublished"), statuses: ["PUBLISHED"] },
  { id: "choosing", label: t("buyer.demands.groupChoosing"), statuses: ["CLOSED", "UNDER_EVALUATION"] },
  { id: "awarded", label: t("buyer.demands.statusAwarded"), statuses: ["AWARDED"] },
  { id: "stopped", label: t("buyer.demands.groupStopped"), statuses: ["NO_PROPOSAL", "CANCELLED"] },
]);

const pathOf = (demand: DemandView) => `/buyer/demands/${demand.code}`;

/** The button of a row: what the buyer most likely came to do. */
function RowAction({ demand }: { demand: DemandView }) {
  const [label, to] =
    demand.status === "CLOSED" ? [t("buyer.demands.chooseNow"), pathOf(demand)]
    : demand.status === "UNDER_EVALUATION" ? [t("buyer.demands.continueChoosing"), pathOf(demand)]
    : demand.status === "DRAFT" ? [t("buyer.demands.editDraft"), `${pathOf(demand)}/edit`]
    : demand.status === "AWARDED" ? [t("buyer.demands.viewResult"), pathOf(demand)]
    : [t("common.view"), pathOf(demand)];
  return (
    <Button size="sm" variant={demand.status === "CLOSED" ? "default" : "outline"} className="relative z-10" asChild>
      <Link to={to}>{label}</Link>
    </Button>
  );
}

export default function DemandsPage() {
  const [params, setParams] = useSearchParams();
  const { addresses } = useBuyerData();
  const demands = useResource(() => buyerProcurementApi.demands());
  const group = GROUPS.find((item) => item.id === params.get("group")) ?? GROUPS[0];
  const all = demands.data ?? [];
  const inGroup = (statuses?: DemandView["status"][]) => (statuses ? all.filter((item) => statuses.includes(item.status)) : all);
  const rows = inGroup(group.statuses);

  const columns: Column<DemandView>[] = [
    {
      key: "demand",
      header: t("buyer.demands.demand"),
      mobile: "title",
      cell: (row) => <ProductCell name={produceName(row.productName, row.productNameVi, row.varietyName)} sub={row.code} />,
    },
    { key: "need", header: t("buyer.demands.need"), sort: (row) => Number(row.quantity), cell: (row) => <CellPair main={demandWeight(Number(row.quantity))} sub={warehouseName(addresses, row.deliveryLocation)} /> },
    { key: "delivery", header: t("common.delivery"), sort: (row) => row.deliveryFrom, cell: (row) => deliveryPeriod(row.deliveryFrom, row.deliveryTo) },
    {
      key: "deadline",
      header: t("buyer.demands.deadline"),
      cell: (row) => (row.status === "PUBLISHED" && row.submissionDeadline ? <Countdown until={Date.parse(row.submissionDeadline)} /> : <span className="text-muted-foreground">{row.publishedAt ? t("buyer.demands.closed") : "—"}</span>),
    },
    { key: "proposals", header: t("buyer.demands.proposals"), align: "right", sort: (row) => row.proposalCount, cell: (row) => row.proposalCount },
    { key: "status", header: t("common.status"), mobile: "corner", cell: (row) => <StatusBadge group="demand" code={row.status} /> },
    { key: "action", header: t("buyer.demands.action"), mobile: "action", align: "right", cell: (row) => <RowAction demand={row} /> },
  ];

  const create = (
    <Button asChild>
      <Link to="/buyer/demands/new">
        <Plus /> {t("buyer.demands.create")}
      </Link>
    </Button>
  );

  return (
    <main className="ph-main pb-8">
      <PageHeader title={t("buyer.demands.title")} accent={t("buyer.demands.titleAccent")} description={t("buyer.demands.description")} actions={create} />
      <Tabs value={group.id} onValueChange={(id) => setParams(id === "all" ? {} : { group: id }, { replace: true })} className="mb-4">
        <TabsList className="h-auto! max-w-full flex-wrap justify-start">
          {GROUPS.map((item) => (
            <TabsTrigger key={item.id} value={item.id} className="h-8 flex-none">
              {item.label}
              {demands.data && <Badge variant="secondary" className="tabular">{inGroup(item.statuses).length}</Badge>}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {demands.error ? (
        <LoadError onRetry={() => void demands.reload()} />
      ) : !demands.data ? (
        <ListSkeleton />
      ) : all.length === 0 ? (
        <EmptyState title={t("buyer.demands.none")} description={t("buyer.demands.noneHint")} action={create} />
      ) : rows.length === 0 ? (
        <EmptyState title={t("buyer.demands.noneInGroup")} description={t("buyer.demands.noneInGroupHint")} />
      ) : (
        <DataTable key={group.id} caption={t("buyer.demands.title")} columns={columns} rows={rows} rowKey={(row) => row.code} rowHref={pathOf} />
      )}
    </main>
  );
}

// SUP-07: the buyer demands the supplier may answer, and its own proposals, waiting ones first (SRD03 B3.1).
import { Link, useSearchParams } from "react-router-dom";
import { ProductCell } from "@/components/farmora/crop-art";
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table";
import { EmptyState, ListSkeleton, LoadError, Notice } from "@/components/farmora/display";
import { FilterBar } from "@/components/farmora/filter-bar";
import { PageHeader } from "@/components/farmora/page-header";
import { Countdown } from "@/components/farmora/progress-steps";
import { StatusBadge, ToneBadge } from "@/components/farmora/status-badge";
import { UnitSwitch } from "@/components/farmora/unit-switch";
import { optionsOf, useFilters, type Filter } from "@/components/farmora/use-filters";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatNumber } from "@/lib/format";
import { supplierProcurementApi, type DemandView, type ProposalView } from "@/lib/procurement/api";
import { lotApi } from "@/lib/supply/api";
import type { LotSummary } from "@/lib/supply/types";
import { useResource } from "@/lib/verification/api";
import { t, translated } from "@/i18n";
import { demandWeight, deliveryPeriod, produceName } from "../Buyer/model/demandText";
import { fitOf, proposalState, provinceOf, takesProposals, waitsForMe } from "./demands/demandFacts";

const HOUR = 3_600_000;
const pathOf = (code: string) => `/supplier/demands/${code}`;
const nameOf = (demand: DemandView) => demand.title ?? produceName(demand.productName, demand.productNameVi, demand.varietyName);

const FIT = translated(() => ({
  full: { tone: "success", label: t("supplier.demands.fitFull") },
  part: { tone: "warning", label: t("supplier.demands.fitPart") },
  none: { tone: "neutral", label: t("supplier.demands.fitNone") },
} as const));

export function DemandsPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "mine" ? "mine" : "open";
  const page = useResource(async () => {
    const [bundle, lots] = await Promise.all([supplierProcurementApi.bundle(), lotApi.list()]);
    return { ...bundle, lots };
  });
  const data = page.data;
  const open = data?.demands.filter((demand) => takesProposals(demand)) ?? [];
  const mine = data?.proposals ?? [];

  const change = (next: string) => {
    const changed = new URLSearchParams(params);
    if (next === "mine") changed.set("tab", next);
    else changed.delete("tab");
    setParams(changed, { replace: true });
  };

  return (
    <main className="ph-main pb-8">
      <PageHeader title={t("supplier.demands.title")} accent={t("supplier.demands.titleAccent")} description={t("supplier.demands.intro")} />
      <Tabs value={tab} onValueChange={change} className="mb-4">
        <TabsList>
          {([["open", t("supplier.demands.openTab"), open.length], ["mine", t("supplier.demands.mineTab"), mine.length]] as const).map(([value, label, count]) => (
            <TabsTrigger key={value} value={value}>
              {label}
              {data && <Badge variant="secondary" className="tabular">{count}</Badge>}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {page.error && !data ? (
        <LoadError onRetry={() => void page.reload()} />
      ) : !data ? (
        <ListSkeleton />
      ) : tab === "open" ? (
        <OpenDemands demands={open} proposals={mine} lots={data.lots} product={Number(params.get("product")) || null} />
      ) : (
        <MyProposals proposals={mine} demands={data.demands} />
      )}
    </main>
  );
}

function OpenDemands({ demands, proposals, lots, product }: { demands: DemandView[]; proposals: ProposalView[]; lots: LotSummary[]; /** From "sell this lot": the produce already chosen. */ product: number | null }) {
  const mine = (code: string) => proposals.some((item) => item.demandCode === code && item.status !== "WITHDRAWN");
  const produce = (demand: DemandView) => produceName(demand.productName, demand.productNameVi, null);
  const wanted = demands.find((demand) => demand.productId === product);
  const within = (hours: number) => (demand: DemandView) => !!demand.submissionDeadline && Date.parse(demand.submissionDeadline) - Date.now() <= hours * HOUR;

  const filters: Filter<DemandView>[] = [
    { key: "produce", label: t("common.produce"), options: optionsOf(demands, produce) },
    { key: "province", label: t("supplier.demands.deliveryProvince"), options: optionsOf(demands, (demand) => provinceOf(demand.deliveryLocation)) },
    {
      key: "deadline",
      label: t("supplier.demands.deadline"),
      options: [24, 72, 168].map((hours) => ({ value: String(hours), label: t("supplier.demands.withinDays", { days: hours / 24 }), test: within(hours) })),
    },
    {
      key: "quantity",
      label: t("common.quantity"),
      options: [
        { value: "small", label: t("supplier.demands.underOneTonne"), test: (demand) => Number(demand.quantity) < 1000 },
        { value: "medium", label: t("supplier.demands.oneToFiveTonnes"), test: (demand) => Number(demand.quantity) >= 1000 && Number(demand.quantity) <= 5000 },
        { value: "large", label: t("supplier.demands.overFiveTonnes"), test: (demand) => Number(demand.quantity) > 5000 },
      ],
    },
  ];
  const { rows, bar } = useFilters(demands, (demand) => `${nameOf(demand)} ${produce(demand)} ${demand.buyerName} ${demand.code}`, filters, wanted ? { produce: produce(wanted) } : {});

  const columns: Column<DemandView>[] = [
    { key: "demand", header: t("supplier.demands.demand"), mobile: "title", sort: nameOf, cell: (row) => <ProductCell name={nameOf(row)} sub={`${row.code} · ${row.buyerName}`} /> },
    { key: "need", header: t("supplier.demands.need"), align: "right", sort: (row) => Number(row.quantity), cell: (row) => <span className="tabular">{demandWeight(Number(row.quantity))}</span> },
    { key: "delivery", header: t("common.delivery"), sort: (row) => row.deliveryFrom, cell: (row) => <CellPair main={provinceOf(row.deliveryLocation)} sub={deliveryPeriod(row.deliveryFrom, row.deliveryTo)} /> },
    {
      key: "deadline",
      header: t("supplier.demands.deadline"),
      sort: (row) => row.submissionDeadline ?? "",
      cell: (row) => (row.submissionDeadline ? <Countdown until={Date.parse(row.submissionDeadline)} /> : <span className="text-muted-foreground">—</span>),
    },
    {
      key: "fit",
      header: t("supplier.demands.fit"),
      mobile: "corner",
      cell: (row) => {
        const fit = FIT[fitOf(row, lots)];
        return <ToneBadge tone={fit.tone}>{fit.label}</ToneBadge>;
      },
    },
    {
      key: "action",
      header: t("supplier.demands.action"),
      mobile: "action",
      align: "right",
      cell: (row) => (
        <Button size="sm" variant="outline" className="relative z-10" asChild>
          <Link to={pathOf(row.code)}>{mine(row.code) ? t("supplier.demands.viewMine") : t("supplier.demands.quote")}</Link>
        </Button>
      ),
    },
  ];

  if (demands.length === 0) return <EmptyState title={t("supplier.demands.noneOpen")} description={t("supplier.demands.noneOpenHint")} />;
  return (
    <>
      {product !== null && !wanted && (
        <div className="mb-3">
          <Notice title={t("supplier.demands.noneForProduce")} />
        </div>
      )}
      <FilterBar {...bar} noun={t("supplier.demands.noun")} placeholder={t("supplier.demands.search")} tools={<UnitSwitch />} />
      {rows.length === 0 ? (
        <EmptyState
          title={t("supplier.demands.noMatch")}
          description={t("supplier.demands.noMatchHint")}
          action={
            <Button variant="outline" onClick={bar.onClear}>
              {t("common.clearFilters")}
            </Button>
          }
        />
      ) : (
        <DataTable caption={t("supplier.demands.openTab")} columns={columns} rows={rows} rowKey={(row) => row.code} rowHref={(row) => pathOf(row.code)} />
      )}
    </>
  );
}

function MyProposals({ proposals, demands }: { proposals: ProposalView[]; demands: DemandView[] }) {
  const demandOf = (proposal: ProposalView) => demands.find((item) => item.code === proposal.demandCode);
  const title = (proposal: ProposalView) => {
    const demand = demandOf(proposal);
    return demand ? nameOf(demand) : proposal.demandCode;
  };
  // What waits for my answer first, then the latest sent.
  const rows = [...proposals].sort((a, b) => Number(waitsForMe(b)) - Number(waitsForMe(a)) || b.submittedAt.localeCompare(a.submittedAt));

  const columns: Column<ProposalView>[] = [
    { key: "demand", header: t("supplier.demands.demand"), mobile: "title", cell: (row) => <ProductCell name={title(row)} sub={[row.demandCode, demandOf(row)?.buyerName].filter(Boolean).join(" · ")} /> },
    {
      key: "offer",
      header: t("supplier.demands.offer"),
      cell: (row) => <CellPair plain main={`${demandWeight(Number(row.agreedQuantity))} × ${formatNumber(Number(row.agreedPrice))} ${t("supplier.demands.perKg")}`} sub={t("supplier.demands.totalValue", { total: formatNumber(Number(row.agreedQuantity) * Number(row.agreedPrice)) })} />,
    },
    { key: "status", header: t("common.status"), mobile: "corner", cell: (row) => <StatusBadge group="supplierProposal" code={proposalState(row)} /> },
    {
      key: "due",
      header: t("supplier.demands.answerBy"),
      cell: (row) => (row.award && proposalState(row) === "AWARD_PENDING" ? <Countdown until={Date.parse(row.award.deadline)} /> : <span className="text-muted-foreground">—</span>),
    },
    {
      key: "action",
      header: t("supplier.demands.action"),
      mobile: "action",
      align: "right",
      cell: (row) => (
        <Button size="sm" variant="outline" className="relative z-10" asChild>
          <Link to={pathOf(row.demandCode)}>{waitsForMe(row) ? t("supplier.demands.answer") : t("common.view")}</Link>
        </Button>
      ),
    },
  ];

  if (rows.length === 0) return <EmptyState title={t("supplier.demands.noProposals")} description={t("supplier.demands.noProposalsHint")} />;
  return <DataTable caption={t("supplier.demands.mineTab")} columns={columns} rows={rows} rowKey={(row) => row.code} rowHref={(row) => pathOf(row.demandCode)} />;
}

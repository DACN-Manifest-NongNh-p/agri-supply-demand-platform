// SUP-05: the supplier's supply lots, with what is left, held and sold of each. A lot hidden for now says why.
import { Link } from "react-router-dom";
import { EyeOff, Plus } from "lucide-react";
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table";
import { EmptyState, ListSkeleton, LoadError } from "@/components/farmora/display";
import { FilterBar } from "@/components/farmora/filter-bar";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge, ToneBadge } from "@/components/farmora/status-badge";
import { UnitSwitch } from "@/components/farmora/unit-switch";
import { optionsOf, useFilters } from "@/components/farmora/use-filters";
import { Button } from "@/components/ui/button";
import { formatCalendarDate } from "@/lib/format";
import { statusOf } from "@/lib/status";
import { lotApi } from "@/lib/supply/api";
import { cropName } from "@/lib/supply/labels";
import type { LotSummary } from "@/lib/supply/types";
import { useUnits } from "@/lib/units";
import { useResource } from "@/lib/verification/api";
import { serverText, t } from "@/i18n";
import { inKg, isHidden, produceName, STOCK_PARTS, stockLine, stockOf } from "./lotFacts";
import { LotPhoto, StockBar, Swatch } from "./parts";

/** A draft opens in the form; a published lot on its own page. */
const addressOf = (lot: LotSummary) => (lot.status === "DRAFT" ? `/supplier/lots/${lot.id}/edit` : `/supplier/lots/${lot.lotCode}`);
const stateOf = (lot: LotSummary) => (isHidden(lot) ? t("supplier.lots.hidden") : statusOf("lot", lot.status).label);

export default function LotsPage() {
  const lots = useResource(() => lotApi.list(), []);
  const units = useUnits();
  const all = lots.data ?? [];
  const { rows, bar } = useFilters(all, (lot) => `${lot.lotCode} ${lot.lotName ?? ""} ${produceName(lot)}`, [
    { key: "status", label: t("common.status"), options: optionsOf(all, stateOf) },
    { key: "crop", label: t("supplier.plans.filterCrop"), options: optionsOf(all, (lot) => cropName(lot.productName, lot.productNameVi)) },
  ]);

  const columns: Column<LotSummary>[] = [
    {
      key: "lot",
      header: t("common.lot"),
      mobile: "title",
      sort: (lot) => produceName(lot),
      cell: (lot) => (
        <span className="flex min-w-56 items-center gap-3 whitespace-normal">
          <LotPhoto lotId={lot.id} evidenceId={lot.imageEvidenceId} product={lot.productName} className="size-12" />
          <span>
            <span className="block font-medium">{produceName(lot)}</span>
            <span className="block text-sm text-muted-foreground">
              {lot.lotCode}
              {lot.areaName && ` · ${lot.areaName}`}
            </span>
            {isHidden(lot) && (
              <span className="flex items-center gap-1 text-sm text-warning">
                <EyeOff className="size-3.5 shrink-0" aria-hidden /> {serverText(lot.hiddenReason)}
              </span>
            )}
          </span>
        </span>
      ),
    },
    { key: "grade", header: t("supplier.lots.grade"), cell: (lot) => lot.gradeName ?? t("supplier.lotEditor.ungraded") },
    { key: "price", header: t("common.askingPrice"), sort: (lot) => lot.askingPrice ?? 0, cell: (lot) => <span className="tabular font-medium">{lot.askingPrice === null ? t("supplier.lots.negotiable") : units.text("price", lot.askingPrice)}</span> },
    { key: "until", header: t("supplier.common.supplyDeadline"), sort: (lot) => lot.availableUntil ?? "", cell: (lot) => <span className="tabular">{lot.availableUntil ? formatCalendarDate(lot.availableUntil) : "—"}</span> },
    {
      key: "stock",
      header: t("supplier.lots.stock"),
      cell: (lot) =>
        lot.status === "DRAFT" ? (
          <CellPair plain main={units.text("weight", inKg(lot.totalQuantity, lot.quantityUnit))} sub={t("supplier.lots.notOnSaleYet")} />
        ) : (
          <span className="block w-48 whitespace-normal max-md:ml-auto">
            <StockBar stock={stockOf(lot)} total={inKg(lot.totalQuantity, lot.quantityUnit)} />
            <span className="tabular mt-1 block text-sm text-muted-foreground">{stockLine(stockOf(lot), units)}</span>
          </span>
        ),
    },
    { key: "status", header: t("common.status"), mobile: "corner", cell: (lot) => (isHidden(lot) ? <ToneBadge tone="neutral" icon={EyeOff}>{t("supplier.lots.hidden")}</ToneBadge> : <StatusBadge group="lot" code={lot.status} />) },
    {
      key: "action",
      header: t("supplier.plans.columnAction"),
      mobile: "action",
      cell: (lot) => (
        <Button asChild variant="outline" size="sm" className="relative z-10">
          <Link to={addressOf(lot)}>{t("supplier.lots.open")}</Link>
        </Button>
      ),
    },
  ];

  const add = (
    <Link to="/supplier/lots/new">
      <Plus /> {t("supplier.lots.newLot")}
    </Link>
  );
  const tools = (
    <div className="flex items-center gap-4">
      <ul className="flex gap-3 text-sm text-muted-foreground max-lg:hidden">
        {STOCK_PARTS.map((part) => (
          <li key={part.key} className="flex items-center gap-1.5">
            <Swatch fill={part.fill} /> {part.label}
          </li>
        ))}
      </ul>
      <UnitSwitch />
    </div>
  );

  return (
    <main className="ph-main bf-page">
      <PageHeader title={t("supplier.lots.title")} accent={t("supplier.lots.accent")} description={t("supplier.lots.intro")} actions={<Button asChild>{add}</Button>} />
      {!lots.data ? (
        lots.error ? <LoadError onRetry={() => void lots.reload()} /> : <ListSkeleton />
      ) : all.length === 0 ? (
        <EmptyState
          title={t("supplier.common.noSupplyLotsYet")}
          description={t("supplier.lots.emptyHint")}
          action={
            <Button asChild variant="outline">
              {add}
            </Button>
          }
        />
      ) : (
        <>
          <FilterBar {...bar} placeholder={t("supplier.lots.search")} noun={t("supplier.lots.noun")} tools={tools} />
          <DataTable caption={t("supplier.lots.title")} columns={columns} rows={rows} rowKey={(lot) => lot.id} rowHref={addressOf} />
        </>
      )}
    </main>
  );
}

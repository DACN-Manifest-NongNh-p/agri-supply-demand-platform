// BUY-08 (and later SUP-10): every confirmed order of one side, those waiting for that side first.
import { Link, useSearchParams } from "react-router-dom";
import { ProductCell } from "@/components/farmora/crop-art";
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table";
import { EmptyState, ListSkeleton, LoadError } from "@/components/farmora/display";
import { FilterBar } from "@/components/farmora/filter-bar";
import { useFilters } from "@/components/farmora/use-filters";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusIcon } from "@/components/farmora/status-icon";
import { UnitSwitch } from "@/components/farmora/unit-switch";
import { produceName } from "@/components/screens/Buyer/model/demandText";
import { Button } from "@/components/ui/button";
import { formatCalendarDate } from "@/lib/format";
import { useFulfilmentState, type Side } from "@/lib/fulfilmentStore";
import { statusOf } from "@/lib/status";
import { tradeApi, type TradeSummary } from "@/lib/trade/api";
import { useResource } from "@/lib/verification/api";
import { dataLabel, t } from "@/i18n";
import { isMyTurn, orderStage, STAGE_PARAM, type OrderStage } from "./orderStage";

type Row = TradeSummary & { product: string; stage: OrderStage; mine: boolean };

const STAGES: OrderStage[] = ["WAITING_CONTRACT", "SHIPPING", "WAITING_ACCEPTANCE", "SETTLING", "DONE", "EXPIRED", "CANCELLED"];

export function OrderListView({ side }: { side: Side }) {
  const area = side === "BUYER" ? "buyer" : "supplier";
  const [params] = useSearchParams();
  const trades = useResource(() => tradeApi.all());
  const { records } = useFulfilmentState();
  const rows: Row[] = (trades.data ?? [])
    .filter((trade) => trade.side === side)
    .map((trade) => ({
      ...trade,
      product: produceName(trade.productName, trade.productNameVi, trade.varietyName),
      stage: orderStage(trade, records[trade.code]),
      mine: isMyTurn(trade, records[trade.code]),
    }))
    .sort((a, b) => Number(b.mine) - Number(a.mine));
  const wanted = STAGE_PARAM[params.get("stage") ?? ""];
  const filter = useFilters(
    rows,
    (row) => `${row.code} ${row.counterpartName} ${row.product}`,
    [{ key: "stage", label: t("buyer.transactions.stage"), options: STAGES.map((stage) => ({ value: stage, label: statusOf("order", stage).label, test: (row: Row) => row.stage === stage })) }],
    wanted ? { stage: wanted } : {},
  );
  const pathOf = (row: Row) => `/${area}/transactions/${row.code}`;

  const columns: Column<Row>[] = [
    { key: "order", header: t("buyer.transactions.order"), mobile: "title", cell: (row) => <ProductCell name={row.product} sub={row.code} /> },
    { key: "party", header: side === "BUYER" ? t("common.supplier") : t("common.buyer"), sort: (row) => row.counterpartName, cell: (row) => <CellPair main={<span className="block min-w-40 max-w-48 whitespace-normal">{row.counterpartName}</span>} sub={row.counterpartProvince && dataLabel(row.counterpartProvince)} /> },
    { key: "quantity", header: t("common.weight"), measure: { kind: "weight", value: (row) => Number(row.quantity), sum: true } },
    { key: "price", header: t("buyer.transactions.unitPrice"), measure: { kind: "price", value: (row) => Number(row.agreedPrice) } },
    { key: "total", header: t("buyer.transactions.amount"), mobile: "corner", measure: { kind: "money", value: (row) => Number(row.totalAmount), sum: true, strong: true } },
    {
      key: "contracted",
      header: t("buyer.transactions.contractDate"),
      sort: (row) => row.contractCreatedAt ?? "",
      cell: (row) =>
        row.contractCreatedAt ? (
          <span className="tabular">{formatCalendarDate(row.contractCreatedAt)}</span>
        ) : (
          <span className="text-muted-foreground" title={t("buyer.transactions.noContractYet")}>
            <span aria-hidden="true">—</span>
            <span className="sr-only">{t("buyer.transactions.noContractYet")}</span>
          </span>
        ),
    },
    { key: "status", header: t("common.status"), sort: (row) => STAGES.indexOf(row.stage), cell: (row) => <StatusIcon group="order" code={row.stage} overdue={row.overdue && row.step !== "FULFILMENT"} /> },
    {
      key: "action",
      header: t("common.action"),
      mobile: "action",
      align: "right",
      cell: (row) => (
        <Button size="sm" variant={row.mine ? "default" : "outline"} className="relative z-10" asChild>
          <Link to={pathOf(row)}>{row.mine ? t("buyer.transactions.handleNow") : t("buyer.transactions.openOrder")}</Link>
        </Button>
      ),
    },
  ];

  return (
    <main className="ph-main pb-8">
      <PageHeader title={t("buyer.transactions.title")} accent={t("buyer.transactions.titleAccent")} description={t("buyer.transactions.description")} />
      {trades.error && !trades.data ? (
        <LoadError onRetry={() => void trades.reload()} />
      ) : !trades.data ? (
        <ListSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState
          title={t("buyer.transactions.none")}
          description={t("buyer.transactions.noneHint")}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link to="/buyer/market">{t("buyer.transactions.openMarket")}</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/buyer/demands/new">{t("buyer.demands.create")}</Link>
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <FilterBar {...filter.bar} placeholder={t("buyer.transactions.searchPlaceholder")} noun={t("buyer.transactions.noun")} tools={<UnitSwitch />} />
          {filter.rows.length === 0 ? (
            <EmptyState title={t("buyer.transactions.noneMatching")} description={t("buyer.transactions.noneMatchingHint")} />
          ) : (
            <DataTable caption={t("buyer.transactions.title")} columns={columns} rows={filter.rows} rowKey={(row) => row.code} rowHref={pathOf} />
          )}
        </>
      )}
    </main>
  );
}

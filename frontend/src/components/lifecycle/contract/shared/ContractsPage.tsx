// BUY-09 and SUP-11: every order of one side that has terms to agree or a contract.
import { useState } from "react";
import { Link } from "react-router-dom";
import { ProductCell } from "@/components/farmora/crop-art";
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table";
import { EmptyState, ListSkeleton, LoadError } from "@/components/farmora/display";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusIcon } from "@/components/farmora/status-icon";
import { ToneBadge } from "@/components/farmora/status-badge";
import { produceName } from "@/components/screens/Buyer/model/demandText";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PartySide } from "@/lib/contract/types";
import { formatCalendarDate } from "@/lib/format";
import { tradeApi, type TradeSummary } from "@/lib/trade/api";
import { useResource } from "@/lib/verification/api";
import { dataLabel, t, translated } from "@/i18n";
import { SIDES } from "./sides";
import { PartyLink } from "@/components/parties/PartyLink";

const OPEN_CONTRACT = ["PENDING_REVIEW", "PENDING_SIGNING", "PARTIALLY_SIGNED"];

/** review and write: the terms are mine to answer. waiting: the other side has the next move. */
type Group = "all" | "review" | "write" | "negotiating" | "waiting" | "confirm" | "active";

/** The state shown for a row: the contract once there is one, otherwise the term sheet. */
const stateOf = (trade: TradeSummary) =>
  trade.contractStatus ? (trade.contractStatus === ("PENDING_SIGNING" as string) ? "PENDING_REVIEW" : trade.contractStatus) : (trade.termSheetStatus ?? "PENDING_SUPPLIER_INPUT");

function groupOf(trade: TradeSummary, side: PartySide): Group {
  if (trade.contractStatus === "ACTIVE") return "active";
  if (trade.contractStatus) {
    if (!OPEN_CONTRACT.includes(trade.contractStatus)) return "all";
    return trade.mySigning === "SIGNED" ? "waiting" : "confirm";
  }
  const sheet = stateOf(trade);
  if (sheet === "PENDING_BUYER_REVIEW") return side === "BUYER" ? "review" : "negotiating";
  if (sheet === "PENDING_SUPPLIER_INPUT" || sheet === "REVISION_REQUESTED") return side === "BUYER" ? "waiting" : "write";
  return "all";
}

type Tab = { key: Group; label: (count: number) => string };

const ALL: Tab = { key: "all", label: (count) => t("contract.list.all", { count }) };
const CONFIRM: Tab = { key: "confirm", label: (count) => t("contract.list.toConfirm", { count }) };
const ACTIVE: Tab = { key: "active", label: (count) => t("contract.list.active", { count }) };

const LISTS: Record<PartySide, { description: string; party: string; mine: Group[]; tabs: Tab[] }> = translated(() => ({
  BUYER: {
    description: t("contract.list.description"),
    party: t("common.supplier"),
    mine: ["review", "confirm"],
    tabs: [ALL, { key: "review", label: (count) => t("contract.list.toReview", { count }) }, { key: "waiting", label: (count) => t("contract.list.waitingSeller", { count }) }, CONFIRM, ACTIVE],
  },
  SUPPLIER: {
    description: t("contract.list.supplierDescription"),
    party: t("common.buyer"),
    mine: ["write", "confirm"],
    tabs: [ALL, { key: "write", label: (count) => t("contract.list.toWrite", { count }) }, { key: "negotiating", label: (count) => t("contract.list.negotiating", { count }) }, CONFIRM, ACTIVE],
  },
}));

export function ContractsPage({ side }: { side: PartySide }) {
  const list = LISTS[side];
  const view = SIDES[side];
  const trades = useResource(() => tradeApi.all());
  const [group, setGroup] = useState<Group>("all");
  const mine = (trade: TradeSummary) => list.mine.includes(groupOf(trade, side));
  const rows = (trades.data ?? []).filter((trade) => trade.side === side).sort((a, b) => Number(mine(b)) - Number(mine(a)));
  const shown = group === "all" ? rows : rows.filter((row) => groupOf(row, side) === group);
  const pathOf = (row: TradeSummary) => `/${view.area}/contracts/${row.code}`;

  const columns: Column<TradeSummary>[] = [
    { key: "order", header: t("buyer.transactions.order"), mobile: "title", cell: (row) => <ProductCell name={produceName(row.productName, row.productNameVi, row.varietyName)} sub={row.code} /> },
    {
      key: "contract",
      header: t("contract.list.contractCode"),
      sort: (row) => row.contractCode ?? "",
      cell: (row) =>
        row.contractCode ? (
          <span className="tabular whitespace-nowrap">{row.contractCode}</span>
        ) : (
          <span className="text-muted-foreground" title={t("buyer.transactions.noContractYet")}>
            <span aria-hidden="true">—</span>
            <span className="sr-only">{t("buyer.transactions.noContractYet")}</span>
          </span>
        ),
    },
    { key: "party", header: list.party, sort: (row) => row.counterpartName, cell: (row) => <CellPair main={<span className="block min-w-40 max-w-64 whitespace-normal"><PartyLink userId={row.counterpartId} name={row.counterpartName} /></span>} sub={row.counterpartProvince && dataLabel(row.counterpartProvince)} /> },
    { key: "status", header: t("common.status"), mobile: "corner", sort: stateOf, cell: (row) => <StatusIcon group={view.states} code={stateOf(row)} overdue={row.overdue && row.contractStatus !== "ACTIVE"} /> },
    {
      key: "due",
      header: t("contract.list.due"),
      sort: (row) => row.dueAt ?? "9999",
      cell: (row) =>
        row.dueAt ? (
          <span className="tabular whitespace-nowrap">
            {formatCalendarDate(row.dueAt)}
            {row.overdue && <ToneBadge tone="danger" className="ml-2">{t("common.overdue")}</ToneBadge>}
          </span>
        ) : (
          <span className="text-muted-foreground" aria-hidden="true">—</span>
        ),
    },
  ];

  return (
    <main className="ph-main pb-8">
      <PageHeader title={t("common.contracts")} description={list.description} />
      {trades.error && !trades.data ? (
        <LoadError onRetry={() => void trades.reload()} />
      ) : !trades.data ? (
        <ListSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState
          title={t("contract.list.none")}
          description={t("contract.list.noneHint")}
          action={
            <Button variant="outline" asChild>
              <Link to={`/${view.area}/transactions`}>{t("contract.list.openOrders")}</Link>
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          <Tabs value={group} onValueChange={(value) => setGroup(value as Group)}>
            <div className="max-w-full overflow-x-auto pb-1.5">
              <TabsList>
                {list.tabs.map((item) => (
                  <TabsTrigger key={item.key} value={item.key} className="flex-none">
                    {item.label(item.key === "all" ? rows.length : rows.filter((row) => groupOf(row, side) === item.key).length)}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
          </Tabs>
          {shown.length === 0 ? (
            <EmptyState title={t("contract.list.noneInGroup")} description={t("contract.list.noneInGroupHint")} />
          ) : (
            <DataTable key={group} caption={t("common.contracts")} columns={columns} rows={shown} rowKey={(row) => row.code} rowHref={pathOf} />
          )}
        </div>
      )}
    </main>
  );
}

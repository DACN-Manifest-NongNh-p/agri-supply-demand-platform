// SUP-08: my auctions, grouped by what is left to do on each (SRD03 B3.2).
import { Link, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { ProductCell } from "@/components/farmora/crop-art";
import { DataTable, type Column } from "@/components/farmora/data-table";
import { EmptyState, ListSkeleton, LoadError } from "@/components/farmora/display";
import { PageHeader } from "@/components/farmora/page-header";
import { Countdown } from "@/components/farmora/progress-steps";
import { StatusBadge } from "@/components/farmora/status-badge";
import { UnitSwitch } from "@/components/farmora/unit-switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supplierAuctionApi, type AuctionStatus, type AuctionView } from "@/lib/auction/api";
import { formatDateTime } from "@/lib/format";
import { useResource } from "@/lib/verification/api";
import { t, translated } from "@/i18n";

const GROUPS: { id: string; label: string; statuses?: AuctionStatus[] }[] = translated(() => [
  { id: "all", label: t("supplier.auctions.groupAll") },
  { id: "draft", label: t("common.draft"), statuses: ["DRAFT"] },
  { id: "scheduled", label: t("buyer.auctions.statusScheduled"), statuses: ["SCHEDULED"] },
  { id: "active", label: t("buyer.auctions.statusActive"), statuses: ["ACTIVE"] },
  { id: "allocate", label: t("supplier.auctions.groupToAllocate"), statuses: ["ENDED", "PENDING_CONFIRMATION"] },
  { id: "done", label: t("common.completed"), statuses: ["COMPLETED", "NO_WINNER", "CANCELLED"] },
]);

const pathOf = (auction: AuctionView) => `/supplier/auctions/${auction.code}`;

function When({ auction }: { auction: AuctionView }) {
  if (auction.status === "ACTIVE") return <Countdown until={Date.parse(auction.endAt)} seconds />;
  if (auction.status === "SCHEDULED" || auction.status === "DRAFT") return <span className="tabular">{t("supplier.auctions.opensAt", { time: formatDateTime(auction.startAt) })}</span>;
  return <span className="tabular text-muted-foreground">{t("supplier.auctions.endedAt", { time: formatDateTime(auction.endedAt ?? auction.endAt) })}</span>;
}

export function AuctionsPage() {
  const [params, setParams] = useSearchParams();
  const page = useResource(() => supplierAuctionApi.list());
  const group = GROUPS.find((item) => item.id === params.get("group")) ?? GROUPS[0];
  const all = page.data?.auctions ?? [];
  const inGroup = (statuses?: AuctionStatus[]) => (statuses ? all.filter((item) => statuses.includes(item.status)) : all);
  const rows = inGroup(group.statuses);

  const columns: Column<AuctionView>[] = [
    { key: "auction", header: t("common.auction"), mobile: "title", cell: (row) => <ProductCell name={row.name} sub={`${row.code} · ${row.lotCode}`} /> },
    { key: "quantity", header: t("common.quantity"), measure: { kind: "weight", value: (row) => Number(row.quantity) } },
    { key: "price", header: t("common.startingPrice"), measure: { kind: "price", value: (row) => Number(row.startingPrice) } },
    { key: "time", header: t("supplier.auctions.timing"), sort: (row) => row.endAt, cell: (row) => <When auction={row} /> },
    { key: "bidders", header: t("supplier.auctions.bidders"), align: "right", sort: (row) => row.bidders, cell: (row) => <span className="tabular">{row.bidders}</span> },
    { key: "status", header: t("common.status"), mobile: "corner", cell: (row) => <StatusBadge group="supplierAuction" code={row.status} /> },
  ];

  const create = (
    <Button asChild>
      <Link to="/supplier/auctions/new">
        <Plus /> {t("supplier.auctions.create")}
      </Link>
    </Button>
  );

  return (
    <main className="ph-main pb-8">
      <PageHeader title={t("supplier.auctions.yourAuctions")} accent={t("supplier.auctions.titleAccent")} description={t("supplier.auctions.intro")} actions={create} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={group.id} onValueChange={(id) => setParams(id === "all" ? {} : { group: id }, { replace: true })} className="min-w-0">
          <TabsList className="h-auto! max-w-full flex-wrap justify-start">
            {GROUPS.map((item) => (
              <TabsTrigger key={item.id} value={item.id} className="h-8 flex-none">
                {item.label}
                {page.data && <Badge variant="secondary" className="tabular">{inGroup(item.statuses).length}</Badge>}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <UnitSwitch />
      </div>
      {page.error && !page.data ? (
        <LoadError onRetry={() => void page.reload()} />
      ) : !page.data ? (
        <ListSkeleton />
      ) : all.length === 0 ? (
        <EmptyState
          title={t("supplier.auctions.noAuctionsYet")}
          description={t("supplier.auctions.noAuctionsHint")}
          action={
            <Button variant="outline" asChild>
              <Link to="/supplier/lots">{t("supplier.auctions.seeLots")}</Link>
            </Button>
          }
        />
      ) : rows.length === 0 ? (
        <EmptyState title={t("supplier.auctions.noneInGroup")} description={t("supplier.auctions.noneInGroupHint")} />
      ) : (
        <DataTable key={group.id} caption={t("supplier.auctions.yourAuctions")} columns={columns} rows={rows} rowKey={(row) => row.code} rowHref={pathOf} />
      )}
    </main>
  );
}

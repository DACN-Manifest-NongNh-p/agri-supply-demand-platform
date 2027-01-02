// BUY-04 and SUP-06: lots on offer, and the prices past matching sessions cleared at. The tab, the view and the
// filters live in the page address, so a search can be shared or come back to. A supplier only looks up: it can
// buy nothing here, and edits its own lots.
import { Link, useSearchParams } from "react-router-dom";
import { ChartLine, LayoutGrid, List, Package, Pencil, Plus } from "lucide-react";
import { EmptyState, LoadError } from "@/components/farmora/display";
import { LotCard } from "@/components/farmora/lot-card";
import { LotRow } from "@/components/farmora/lot-row";
import { PageHeader } from "@/components/farmora/page-header";
import { ToneBadge } from "@/components/farmora/status-badge";
import { MarketFilters, type SetFilter } from "@/components/market/MarketFilters";
import { PriceBoardTab } from "@/components/market/PriceBoardTab";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink } from "@/components/ui/pagination";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { marketApi } from "@/lib/supply/api";
import { lotPath, type MarketViewer } from "@/lib/supply/lotDisplay";
import type { MarketFilter, MarketPage } from "@/lib/supply/types";
import { useResource } from "@/lib/verification/api";
import { t } from "@/i18n";

const PAGE_SIZE = 20;
const NUMBER_KEYS = ["productId", "varietyId", "maxGradeRank", "minQuantityKg", "priceMin", "priceMax", "page"];
const FLAG_KEYS = ["pucVerified", "originChecked"];
/** Address keys that choose what is shown, not which lots; they are not sent to the server. */
const SCREEN_KEYS = ["tab", "view"];

function readFilter(params: URLSearchParams): MarketFilter {
  const filter: Record<string, unknown> = {};
  params.forEach((value, key) => {
    if (!value || SCREEN_KEYS.includes(key)) return;
    if (NUMBER_KEYS.includes(key)) filter[key] = Number(value);
    else if (FLAG_KEYS.includes(key)) filter[key] = value === "true";
    else filter[key] = value;
  });
  return { size: PAGE_SIZE, ...filter } as MarketFilter;
}

/** The address with some keys changed; an empty value removes its key. */
function changed(params: URLSearchParams, changes: Parameters<SetFilter>[0]) {
  const next = new URLSearchParams(params);
  Object.entries(changes).forEach(([key, value]) => (value === undefined || value === "" || value === false ? next.delete(key) : next.set(key, String(value))));
  return next;
}

export default function SupplyMarketPage({ viewer = "buyer" }: { viewer?: MarketViewer }) {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "prices" ? "prices" : "lots";

  return (
    <main className="ph-main">
      {viewer === "supplier" ? (
        <PageHeader title={t("supplier.market.title")} accent={t("supplier.market.titleAccent")} description={t("supplier.market.intro")} />
      ) : (
        <PageHeader
          title={t("buyer.supplyMarket.title")}
          accent={t("buyer.supplyMarket.titleAccent")}
          description={t("buyer.supplyMarket.intro")}
          actions={
            <Button asChild>
              <Link to="/buyer/demands/new">
                <Plus /> {t("buyer.marketLot.createDemand")}
              </Link>
            </Button>
          }
        />
      )}
      <Tabs value={tab} onValueChange={(next) => setParams(changed(params, { tab: next === "prices" ? next : undefined }), { replace: true })} className="gap-4">
        <TabsList variant="line" className="max-sm:w-full">
          <TabsTrigger value="lots">
            <Package className="max-sm:hidden" /> {t("buyer.supplyMarket.tabLots")}
          </TabsTrigger>
          <TabsTrigger value="prices">
            <ChartLine className="max-sm:hidden" /> {t("buyer.supplyMarket.tabPrices")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="lots">
          <LotsTab viewer={viewer} />
        </TabsContent>
        <TabsContent value="prices">
          <PriceBoardTab viewer={viewer} />
        </TabsContent>
      </Tabs>
    </main>
  );
}

function LotsTab({ viewer }: { viewer: MarketViewer }) {
  const [params, setParams] = useSearchParams();
  const filter = readFilter(params);
  const view = params.get("view") === "list" ? "list" : "grid";
  const page = useResource(() => marketApi.search(filter), [JSON.stringify(filter)]);
  const data = page.data;

  // A new filter starts from the first page.
  const set: SetFilter = (changes) => setParams(changed(params, { page: undefined, ...changes }), { replace: true });
  const clear = () => setParams(changed(new URLSearchParams(), { view: params.get("view") ?? undefined }), { replace: true });
  const views = [
    { value: "grid", icon: LayoutGrid, label: t("buyer.supplyMarket.viewGrid") },
    { value: "list", icon: List, label: t("buyer.supplyMarket.viewList") },
  ];

  return (
    <div className="flex flex-col gap-4">
      <MarketFilters filter={filter} set={set} />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Label>
          <Switch checked={!!filter.originChecked} onCheckedChange={(on) => set({ originChecked: on })} />
          {t("landing.trustLabels.origin")}
        </Label>
        <Label>
          <Switch checked={!!filter.pucVerified} onCheckedChange={(on) => set({ pucVerified: on })} />
          {t("buyer.supplyMarket.withGrowingCode")}
        </Label>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <span aria-live="polite" className="tabular text-sm text-muted-foreground">
            {data && !page.loading ? t("buyer.supplyMarket.matching", { total: data.total, pluralSuffix: data.total === 1 ? "" : "s" }) : t("buyer.supplyMarket.searching")}
          </span>
          <Select value={filter.sort ?? "newest"} onValueChange={(sort) => set({ sort: sort === "newest" ? undefined : sort })}>
            <SelectTrigger aria-label={t("common.sort")}>
              <span className="text-muted-foreground">{t("common.sort")}:</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">{t("buyer.supplyMarket.newest")}</SelectItem>
              <SelectItem value="ready">{t("buyer.supplyMarket.readySoonest")}</SelectItem>
              <SelectItem value="price">{t("buyer.supplyMarket.lowestPrice")}</SelectItem>
              <SelectItem value="quantity">{t("buyer.supplyMarket.largestQuantity")}</SelectItem>
            </SelectContent>
          </Select>
          <TooltipProvider>
            <ToggleGroup type="single" variant="outline" aria-label={t("buyer.supplyMarket.viewMode")} value={view} onValueChange={(next) => next && setParams(changed(params, { view: next === "list" ? next : undefined }), { replace: true })}>
              {views.map(({ value, icon: Icon, label }) => (
                <Tooltip key={value}>
                  {/* The wrapper takes the tooltip's state, so that the toggle keeps its own. */}
                  <TooltipTrigger asChild>
                    <span className="inline-flex">
                      <ToggleGroupItem value={value} aria-label={label} className="data-[state=on]:border-primary data-[state=on]:bg-secondary data-[state=on]:text-primary">
                        <Icon />
                      </ToggleGroupItem>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>{label}</TooltipContent>
                </Tooltip>
              ))}
            </ToggleGroup>
          </TooltipProvider>
        </div>
      </div>
      {page.error ? (
        <LoadError onRetry={() => void page.reload()} />
      ) : !data || page.loading ? (
        <Loading view={view} />
      ) : data.items.length === 0 ? (
        <EmptyState
          title={t("buyer.supplyMarket.noMatchingGoods")}
          description={t("buyer.supplyMarket.noMatchingGoodsHint")}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
              {viewer === "buyer" && (
                <Button variant="outline" asChild>
                  <Link to="/buyer/demands/new">{t("buyer.marketLot.createDemand")}</Link>
                </Button>
              )}
            </div>
          }
        />
      ) : (
        <>
          <Results data={data} view={view} viewer={viewer} />
          <Pager data={data} address={(at) => changed(params, { page: at || undefined })} go={(next) => setParams(next, { replace: true })} />
        </>
      )}
    </div>
  );
}

function Results({ data, view, viewer }: { data: MarketPage; view: string; viewer: MarketViewer }) {
  return (
    <div className={view === "grid" ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "flex flex-col gap-3"}>
      {data.items.map((lot) => {
        const to = lotPath(lot, viewer);
        const mine = viewer === "supplier" && !!lot.ownLotId;
        const actions = (
          <>
            <Button variant="outline" asChild>
              <Link to={to}>{t("buyer.supplyMarket.viewLot")}</Link>
            </Button>
            {mine && (
              <Button variant="outline" asChild>
                <Link to={`/supplier/lots/${encodeURIComponent(lot.lotCode)}`}>
                  <Pencil /> {t("supplier.market.editLot")}
                </Link>
              </Button>
            )}
          </>
        );
        const tags = mine && <ToneBadge tone="info">{t("supplier.market.yourLot")}</ToneBadge>;
        return view === "grid" ? <LotCard key={lot.lotCode} lot={lot} actions={actions} tags={tags} /> : <LotRow key={lot.lotCode} lot={lot} to={to} actions={<div className="flex flex-col gap-2 md:items-end">{actions}</div>} tags={tags} />;
      })}
    </div>
  );
}

function Loading({ view }: { view: string }) {
  return (
    <div role="status" aria-label={t("common.loading")} className={view === "grid" ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "flex flex-col gap-3"}>
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className={view === "grid" ? "h-96 rounded-xl" : "h-32 rounded-xl"} />
      ))}
    </div>
  );
}

function Pager({ data, address, go }: { data: MarketPage; address: (page: number) => URLSearchParams; go: (next: URLSearchParams) => void }) {
  const pages = Math.ceil(data.total / data.size);
  // The first, the last and the neighbours of the current page; a gap stands for the rest.
  const shown = Array.from({ length: pages }, (_, index) => index).filter((index) => index === 0 || index === pages - 1 || Math.abs(index - data.page) <= 1);
  const link = (at: number, label: string | number) => (
    <PaginationItem key={label}>
      <PaginationLink
        href={`?${address(at)}`}
        isActive={typeof label === "number" && at === data.page}
        size={typeof label === "number" ? "icon" : "default"}
        onClick={(event) => {
          event.preventDefault();
          go(address(at));
        }}
      >
        {label}
      </PaginationLink>
    </PaginationItem>
  );
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="tabular text-sm text-muted-foreground">{t("buyer.supplyMarket.showingRange", { from: data.page * data.size + 1, to: data.page * data.size + data.items.length, total: data.total })}</p>
      {pages > 1 && (
        <Pagination className="mx-0 w-auto">
          <PaginationContent>
            {data.page > 0 && link(data.page - 1, t("common.previous"))}
            {shown.map((index, position) => [
              position > 0 && index - shown[position - 1] > 1 && (
                <PaginationItem key={`gap-${index}`}>
                  <PaginationEllipsis />
                </PaginationItem>
              ),
              link(index, index + 1),
            ])}
            {data.page < pages - 1 && link(data.page + 1, t("common.next"))}
          </PaginationContent>
        </Pagination>
      )}
    </div>
  );
}

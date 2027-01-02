// The prices the past matching sessions cleared at, per produce, grade and delivery zone (FR-B3.3-22). They are
// references, not prices on offer: nothing here shows any single seller's or buyer's order.
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, ChevronRight, Minus } from "lucide-react";
import { useNow } from "@/components/orders/useNow";
import { GRADE_LABEL, zoneLabel } from "@/components/screens/Buyer/model/catalog";
import { upcomingSlot, useBuyerData } from "@/components/screens/Buyer/model/store";
import { formatClock, formatDateTime, formatTime } from "@/components/screens/Buyer/model/time";
import { useVerified } from "@/components/screens/Buyer/ui/format";
import { PriceTrend } from "@/components/dashboard/PriceTrend";
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table";
import { EmptyState, Notice, SectionCard } from "@/components/farmora/display";
import { RecordSheet } from "@/components/farmora/record-sheet";
import { UnitSwitch } from "@/components/farmora/unit-switch";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCalendarDate, formatDayMonth, plain } from "@/lib/format";
import { priceGroups, type PriceTrend as Group } from "@/lib/prices";
import { useSite } from "@/lib/site";
import { useCatalog } from "@/lib/supply/api";
import { marketPath, type MarketViewer } from "@/lib/supply/lotDisplay";
import { useUnits } from "@/lib/units";
import { dataLabel, t } from "@/i18n";
import { PriceChange } from "./PriceChange";
import { Sparkline } from "./Sparkline";

const ALL = "all";
const latestOf = (group: Group) => group.points[group.points.length - 1];
const previousOf = (group: Group) => group.points[group.points.length - 2]?.price;
const nameOf = ({ crop, variety, grade }: Group) => `${[crop, variety].flatMap((name) => (name ? dataLabel(name) : [])).join(" ")} · ${GRADE_LABEL[grade as keyof typeof GRADE_LABEL] ?? grade}`;
const percentOf = (group: Group) => {
  const previous = previousOf(group);
  return previous === undefined ? 0 : (latestOf(group).price - previous) / previous;
};
const sessionTime = (at: number) => `${formatTime(at)}, ${formatDayMonth(at)}`;

export function PriceBoardTab({ viewer = "buyer" }: { viewer?: MarketViewer }) {
  const { prices } = useBuyerData();
  const groups = priceGroups(prices);
  const units = useUnits();
  const [filter, setFilter] = useState({ crop: "", grade: "", zone: "" });
  const rows = groups
    .filter((group) => (!filter.crop || group.crop === filter.crop) && (!filter.grade || group.grade === filter.grade) && (!filter.zone || group.zone === filter.zone))
    // The busiest first; a click on a column head sorts otherwise.
    .sort((a, b) => latestOf(b).volume - latestOf(a).volume);

  const choose = (label: string, key: keyof typeof filter, options: string[], text: (value: string) => string) => (
    <Select value={filter[key] || ALL} onValueChange={(next) => setFilter({ ...filter, [key]: next === ALL ? "" : next })}>
      <SelectTrigger aria-label={label} className="max-sm:flex-1">
        <span className="text-muted-foreground">{label}:</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{t("common.all")}</SelectItem>
        {options.map((value) => (
          <SelectItem key={value} value={value}>
            {text(value)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
  const values = (key: "crop" | "grade" | "zone") => [...new Set(groups.map((group) => group[key]))].sort();

  const columns: Column<Group>[] = [
    { key: "product", header: t("common.produce"), mobile: "title", sort: nameOf, cell: (group) => <HistorySheet group={group} viewer={viewer} /> },
    { key: "zone", header: t("buyer.priceBoard.receivingZone"), cell: (group) => zoneLabel(group.zone) },
    { key: "price", header: t("buyer.priceBoard.clearingPrice"), mobile: "corner", measure: { kind: "price", value: (group) => latestOf(group).price, strong: true } },
    { key: "change", header: t("buyer.priceBoard.change"), align: "right", sort: percentOf, cell: (group) => <PriceChange price={latestOf(group).price} previous={previousOf(group)} units={units} /> },
    { key: "volume", header: t("buyer.priceBoard.matchedVolume"), measure: { kind: "weight", value: (group) => latestOf(group).volume } },
    { key: "trend", header: t("buyer.priceBoard.lastEightSessions"), cell: (group) => <Sparkline values={group.points.map((point) => point.price)} /> },
    {
      key: "session", header: t("buyer.priceBoard.session"), align: "right",
      cell: (group) => (
        <span className="tabular inline-flex items-center gap-1">
          <CellPair plain main={formatTime(latestOf(group).at)} sub={formatDayMonth(latestOf(group).at)} />
          <ChevronRight aria-hidden className="size-4 text-muted-foreground max-md:hidden" />
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <SessionStrip groups={groups} />
      {groups.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {choose(t("common.produce"), "crop", values("crop"), dataLabel)}
          {choose(t("buyer.supplyMarket.grade"), "grade", values("grade"), (grade) => GRADE_LABEL[grade as keyof typeof GRADE_LABEL] ?? grade)}
          {choose(t("buyer.priceBoard.receivingZone"), "zone", values("zone"), zoneLabel)}
          <span aria-live="polite" className="tabular ml-auto text-sm text-muted-foreground">
            {t("buyer.priceBoard.groupCount", { count: rows.length, pluralSuffix: rows.length === 1 ? "" : "s" })}
          </span>
          <UnitSwitch />
        </div>
      )}
      {rows.length > 0 ? (
        <DataTable caption={t("buyer.supplyMarket.tabPrices")} columns={columns} rows={rows} rowKey={(group) => group.key} rowClass={() => "relative"} />
      ) : groups.length > 0 ? (
        <EmptyState
          title={t("buyer.priceBoard.noGroupMatches")}
          description={t("buyer.priceBoard.noGroupMatchesHint")}
          action={
            <Button variant="outline" onClick={() => setFilter({ crop: "", grade: "", zone: "" })}>
              {t("common.clearFilters")}
            </Button>
          }
        />
      ) : (
        <NoPrices />
      )}
      <Notice title={t("buyer.priceBoard.referenceOnly")}>{t("buyer.priceBoard.sampleData")}</Notice>
    </div>
  );
}

function NoPrices() {
  const now = useNow();
  return <EmptyState title={t("buyer.priceBoard.noSessionPublishedPriceYet")} description={`${t("buyer.priceBoard.nextSession")}: ${formatDateTime(upcomingSlot(now).scheduled)}`} />;
}

/** When the next session runs, how long orders can still be placed, and which way the last one moved. */
function SessionStrip({ groups }: { groups: Group[] }) {
  const now = useNow();
  const slot = upcomingSlot(now);
  const updated = groups.length ? Math.max(...groups.map((group) => latestOf(group).at)) : null;
  const moved = groups.flatMap((group) => (previousOf(group) === undefined ? [] : [Math.sign(percentOf(group))]));
  const counts = [
    { sign: 1, icon: ArrowUp, label: t("buyer.priceBoard.rose"), className: "text-destructive" },
    { sign: 0, icon: Minus, label: t("buyer.priceBoard.noChange"), className: "text-muted-foreground" },
    { sign: -1, icon: ArrowDown, label: t("buyer.priceBoard.fell"), className: "text-success" },
  ];
  const fact = "flex flex-col gap-0.5";
  return (
    <Card>
      <CardContent className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <p className={fact}>
          <span className="text-sm text-muted-foreground">{t("buyer.priceBoard.nextSession")}</span>
          <strong className="tabular text-lg">{formatDateTime(slot.scheduled)}</strong>
        </p>
        <p className={fact}>
          <span className="text-sm text-muted-foreground">{t("buyer.priceBoard.closesIn")}</span>
          {now < slot.cutoff ? <strong className="tabular text-lg">{formatClock(slot.cutoff - now)}</strong> : <strong className="text-warning">{t("buyer.priceBoard.closedWaiting")}</strong>}
        </p>
        <p className={fact}>
          <span className="text-sm text-muted-foreground">{t("buyer.priceBoard.updatedAt")}</span>
          <strong className="tabular text-lg">{updated === null ? "—" : sessionTime(updated)}</strong>
        </p>
        <div className={fact}>
          <span className="text-sm text-muted-foreground">{t("buyer.priceBoard.groupsMoved")}</span>
          <span className="tabular flex gap-4 text-lg font-semibold">
            {counts.map(({ sign, icon: Icon, label, className }) => (
              <span key={sign} className={`inline-flex items-center gap-1 ${className}`}>
                <Icon aria-hidden className="size-4" />
                <span className="sr-only">{label}</span>
                {moved.filter((item) => item === sign).length}
              </span>
            ))}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

/** The group's name, which opens its past sessions without leaving the board. */
function HistorySheet({ group, viewer }: { group: Group; viewer: MarketViewer }) {
  const units = useUnits();
  const verified = useVerified();
  const site = useSite();
  const catalog = useCatalog();
  const name = nameOf(group);
  const latest = latestOf(group);

  // The price store writes names without accents ("Cat Hoa Loc"); the catalog writes them in full.
  const same = (a: string, b: string) => plain(a) === plain(b);
  const product = site.products.find((item) => item.id !== undefined && same(item.name, group.crop));
  const variety = group.variety ? catalog.varieties.find((item) => same(item.crop, group.crop) && same(item.name, group.variety!)) : undefined;
  const lots = new URLSearchParams({ ...(product && { productId: String(product.id) }), ...(product && variety && { varietyId: String(variety.id) }) }).toString();
  const order = new URLSearchParams({ crop: group.crop, ...(group.variety && { variety: group.variety }), grade: group.grade }).toString();

  // Newest first, each with the price before it.
  const history = group.points.map((point, index) => ({ ...point, previous: group.points[index - 1]?.price })).reverse();

  return (
    <RecordSheet
      title={name}
      description={`${t("buyer.priceBoard.receivingZone")}: ${zoneLabel(group.zone)} · ${formatTime(latest.at)}, ${formatCalendarDate(latest.at)}`}
      trigger={
        <button type="button" className="rounded-sm text-left font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/60 focus-visible:after:ring-inset">
          {name}
        </button>
      }
      footer={
        <>
          {viewer === "buyer" && (
            <Button variant="outline" asChild>
              <Link to={verified ? `/buyer/orders/new?${order}` : "/buyer/company"}>{t("common.placeBuyOrder")}</Link>
            </Button>
          )}
          <Button asChild>
            <Link to={`${marketPath(viewer)}${lots && `?${lots}`}`}>{t("buyer.priceBoard.viewLots")}</Link>
          </Button>
        </>
      }
    >
      <PriceTrend trends={[group]} />
      <SectionCard flush title={t("buyer.priceBoard.lastEightSessions")}>
        <DataTable
          bare
          caption={t("buyer.priceBoard.lastEightSessions")}
          columns={[
            { key: "session", header: t("buyer.priceBoard.session"), mobile: "title", cell: (row) => <span className="tabular">{`${formatTime(row.at)}, ${formatCalendarDate(row.at)}`}</span> },
            { key: "price", header: t("buyer.priceBoard.clearingPrice"), mobile: "corner", measure: { kind: "price", value: (row) => row.price } },
            { key: "change", header: t("buyer.priceBoard.change"), align: "right", cell: (row) => <PriceChange price={row.price} previous={row.previous} units={units} /> },
            { key: "volume", header: t("buyer.priceBoard.matchedVolume"), measure: { kind: "weight", value: (row) => row.volume } },
          ]}
          rows={history}
          rowKey={(row) => String(row.at)}
        />
      </SectionCard>
    </RecordSheet>
  );
}

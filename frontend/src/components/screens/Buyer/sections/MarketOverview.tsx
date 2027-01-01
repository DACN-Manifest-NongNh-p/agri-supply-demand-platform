// The two charts above the market board: a heatmap of the products (box size = kilograms matched,
// colour = price move) and the supply offered against the demand waiting, per product.
import { useEffect, useMemo, useRef, useState } from "react";
import type { ECharts } from "echarts/core";
import type { CropStat } from "../model/prices";
import { kg } from "../ui/format";
import { dataLabel, LOCALE, t as tr } from "@/i18n";

type Palette = { bg: string; up: string; down: string; flat: string; ink: string; muted: string; line: string; offered: string; waiting: string; font: string };

// Read from CSS so the charts follow the board's colours (see MarketBoard.css).
function readPalette(element: HTMLElement): Palette {
  const style = getComputedStyle(element);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return { bg: read("--mb-bg"), up: read("--mb-up"), down: read("--mb-down"), flat: read("--mb-flat"), ink: read("--mb-ink"), muted: read("--mb-muted"), line: read("--mb-line"), offered: read("--mb-offered"), waiting: read("--mb-waiting"), font: style.fontFamily };
}

const esc = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
const signed = (value: number, digits = 2) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}%`;
const tonnes = (value: number) => (value >= 1000 ? tr("buyer.marketOverview.tonnesT", { tonnes: +(value / 1000).toFixed(1) }) : `${value}`);

type Rgb = [number, number, number];
const mix = (from: Rgb, to: Rgb, t: number) => `rgb(${from.map((channel, index) => Math.round(channel + (to[index] - channel) * t)).join(",")})`;

/** Box colour for a price move: pale when still, deeper green or red the bigger the move (full at ±2%, since sessions move produce prices by a percent or so). */
function heat(pct: number) {
  if (Math.abs(pct) < 0.05) return "#f0f1ec";
  const t = Math.min(Math.abs(pct) / 2, 1);
  return pct > 0 ? mix([223, 238, 203], [158, 198, 122], t) : mix([251, 231, 225], [236, 160, 146], t);
}

/** An ECharts chart that loads on demand and redraws when `build` changes (keep it memoised). */
function EChart({ build, onPick, label }: { build: (colors: Palette) => Record<string, unknown>; onPick?: (index: number) => void; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<ECharts | null>(null);
  const pick = useRef(onPick);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    pick.current = onPick;
  });

  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | undefined;
    import("./marketChart")
      .then(({ init }) => {
        if (cancelled || !host.current) return;
        const instance = init(host.current);
        instance.on("click", (params: unknown) => {
          const { dataIndex } = params as { dataIndex?: number };
          if (typeof dataIndex === "number") pick.current?.(dataIndex);
        });
        chart.current = instance;
        observer = new ResizeObserver(() => instance.resize());
        observer.observe(host.current);
        setReady(true);
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      observer?.disconnect();
      chart.current?.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    if (ready && chart.current && host.current) chart.current.setOption(build(readPalette(host.current)), true);
  }, [build, ready]);

  return (
    <div className="mb-chart" role="img" aria-label={label}>
      {failed ? <p className="mb-chart-empty">{tr("buyer.marketOverview.chartCouldNotLoad")}</p> : <div ref={host} className="mb-chart-canvas" />}
    </div>
  );
}

export function MarketOverview({ stats, onPick }: { stats: CropStat[]; onPick: (crop: string) => void }) {
  const heatmap = useMemo(
    () => (colors: Palette) => ({
      textStyle: { fontFamily: colors.font },
      tooltip: {
        backgroundColor: colors.bg,
        borderColor: colors.line,
        textStyle: { color: colors.ink },
        formatter: (params: { dataIndex: number }) => {
          const stat = stats[params.dataIndex];
          return [
            `<strong>${esc(dataLabel(stat.crop))}</strong>`,
            stat.last ? tr("buyer.marketOverview.lastPerKg", { last: stat.last.toLocaleString(LOCALE), changePct: signed(stat.changePct) }) : tr("buyer.marketOverview.noSessionPriceYet"),
            tr("buyer.marketOverview.matchedVolume", { volume: kg(stat.volume) }),
            tr("buyer.marketOverview.offeredWaiting", { supply: kg(stat.supply), demand: kg(stat.demand) }),
          ].join("<br/>");
        },
      },
      series: [
        {
          type: "treemap",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          squareRatio: 1,
          itemStyle: { borderColor: colors.bg, borderWidth: 2, gapWidth: 2 },
          label: {
            show: true,
            position: "inside",
            formatter: (params: { data: { name: string; pct: number; last?: number } }) =>
              `{name|${params.data.name}}\n{pct|${signed(params.data.pct)}}${params.data.last ? `\n{last|${params.data.last.toLocaleString(LOCALE)}}` : ""}`,
            rich: {
              name: { color: colors.ink, fontSize: 15, fontWeight: 700, lineHeight: 22 },
              pct: { color: colors.ink, fontSize: 13, fontWeight: 600, lineHeight: 18 },
              last: { color: colors.ink, fontSize: 11, lineHeight: 16 },
            },
          },
          // Sized by kilograms matched; a product with no session yet still gets a small box.
          data: stats.map((stat) => ({
            name: dataLabel(stat.crop),
            value: stat.volume || Math.max(stat.supply * 0.15, 1),
            pct: stat.changePct,
            last: stat.last,
            itemStyle: { color: heat(stat.changePct) },
          })),
        },
      ],
    }),
    [stats],
  );

  const balance = useMemo(
    () => (colors: Palette) => ({
      textStyle: { fontFamily: colors.font },
      legend: { top: 0, right: 0, itemWidth: 12, itemHeight: 8, textStyle: { color: colors.muted } },
      grid: { left: 48, right: 8, top: 34, bottom: 28 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: colors.bg,
        borderColor: colors.line,
        textStyle: { color: colors.ink },
        formatter: (items: { dataIndex: number }[]) => {
          const stat = stats[items[0].dataIndex];
          return [
            `<strong>${esc(dataLabel(stat.crop))}</strong>`,
            tr("buyer.marketOverview.offeredOffers", { supply: kg(stat.supply), offers: stat.offers, pluralSuffix: stat.offers === 1 ? "" : "s" }),
            tr("buyer.marketOverview.waitingToBuy", { demand: kg(stat.demand) }),
            stat.ratio === undefined ? tr("buyer.marketOverview.noBuyerWaiting") : tr("buyer.marketOverview.supplyDemand", { ratio: stat.ratio.toFixed(2), balance: stat.ratio < 1 ? tr("buyer.marketOverview.scarce") : stat.ratio > 1.5 ? tr("buyer.marketOverview.plentiful") : "" }),
          ].join("<br/>");
        },
      },
      xAxis: { type: "category", data: stats.map((stat) => dataLabel(stat.crop)), axisLabel: { color: colors.muted, interval: 0 }, axisLine: { lineStyle: { color: colors.line } } },
      yAxis: { type: "value", axisLabel: { color: colors.muted, formatter: tonnes }, splitLine: { lineStyle: { color: colors.line } } },
      series: [
        { name: tr("buyer.marketOverview.offeredKg"), type: "bar", data: stats.map((stat) => stat.supply), itemStyle: { color: colors.offered, borderRadius: [3, 3, 0, 0] }, barMaxWidth: 26 },
        { name: tr("buyer.marketOverview.waitingToBuyKg"), type: "bar", data: stats.map((stat) => stat.demand), itemStyle: { color: colors.waiting, borderRadius: [3, 3, 0, 0] }, barMaxWidth: 26 },
      ],
    }),
    [stats],
  );

  const pick = (index: number) => stats[index] && onPick(stats[index].crop);

  return (
    <div className="mb-overview">
      <section className="mb-panel" aria-label={tr("buyer.marketOverview.productsVolumePriceMove")}>
        <header>
          <h3>{tr("buyer.marketOverview.whatIsMoving")}</h3>
          <span className="mb-legend" aria-hidden="true">
            <i style={{ background: heat(-2) }} /> −2%
            <i style={{ background: heat(0) }} /> 0
            <i style={{ background: heat(2) }} /> +2%
          </span>
        </header>
        <small className="mb-panel-sub">{tr("buyer.marketOverview.boxSizeKgMatchedColourPrice")}</small>
        <EChart build={heatmap} onPick={pick} label={tr("buyer.marketOverview.heatmapProductsSizeKilogramsMatchedColour")} />
      </section>
      <section className="mb-panel" aria-label={tr("buyer.marketOverview.supplyDemandProduct")}>
        <header>
          <h3>{tr("buyer.marketOverview.supplyAndDemand")}</h3>
        </header>
        <small className="mb-panel-sub">{tr("buyer.marketOverview.kilogramsOfferedSellersAgainstKilogramsBuyers")}</small>
        <EChart build={balance} onPick={pick} label={tr("buyer.marketOverview.kilogramsOfferedAgainstKilogramsWaitingBought")} />
      </section>
    </div>
  );
}

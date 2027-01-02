// BUY-04: one lot on offer as a buyer sees it (SRD02-FR-55, FR-56): the offer, where it comes from, the quality the
// seller declares, and the three ways to buy. No way to order this lot directly: every order comes from a demand,
// an auction or a matching session. Lots of the trading demo open on the demo page. SUP-06 shows the same page to a
// supplier with the seller card in place of the ways to buy.
import type { ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, ChartColumn, ChevronDown, ExternalLink, Gavel, Pencil, Plus } from "lucide-react";
import { DetailList, EmptyState, ListSkeleton, LoadError, Notice, SectionCard } from "@/components/farmora/display";
import { PageHeader } from "@/components/farmora/page-header";
import { PhotoGallery } from "@/components/farmora/photo-gallery";
import { StatusBadge, ToneBadge } from "@/components/farmora/status-badge";
import { IdentityBadge, OriginBadge } from "@/components/farmora/trust-labels";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ApiError } from "@/lib/api";
import { formatCalendarDate, formatDayMonth, plain } from "@/lib/format";
import { marketApi } from "@/lib/supply/api";
import { DELIVERY_LABEL, EVIDENCE_LABEL, METHOD_LABEL, PACKAGING_LABEL, SEASON_LABEL } from "@/lib/supply/labels";
import { lotName, lotPeriod, lotPrice, lotWeight, marketPath, type MarketViewer } from "@/lib/supply/lotDisplay";
import type { MarketLotDetail } from "@/lib/supply/types";
import { useUnits } from "@/lib/units";
import { useResource } from "@/lib/verification/api";
import { dataLabel, serverText, t } from "@/i18n";
import DemoLotDetailPage from "./LotDetailPage";
import { GRADE_LABEL, zoneLabel } from "./model/catalog";
import { useBuyerData } from "./model/store";
import { formatTime } from "./model/time";
import { useVerified } from "./ui/format";
import { PartyLink } from "@/components/parties/PartyLink";

export default function MarketLotPage({ viewer = "buyer" }: { viewer?: MarketViewer }) {
  const { code = "" } = useParams();
  const lot = useResource(() => marketApi.get(code).catch((error) => (error instanceof ApiError && error.status === 404 ? null : Promise.reject(error))), [code]);
  const { lots } = useBuyerData();

  if (lot.error) return <main className="ph-main pt-6"><LoadError onRetry={() => void lot.reload()} /></main>;
  if (lot.loading) return <main className="ph-main pt-6"><ListSkeleton /></main>;
  if (lot.data) return <Detail lot={lot.data} viewer={viewer} />;
  if (viewer === "buyer" && lots.some((item) => item.code === code)) return <DemoLotDetailPage />;
  return (
    <main className="ph-main pt-6">
      <EmptyState
        title={t("buyer.marketLot.noLongerOnOffer")}
        description={viewer === "buyer" ? t("buyer.marketLot.noLongerOnOfferHint") : undefined}
        action={
          <Button variant="outline" asChild>
            <Link to={marketPath(viewer)}>{viewer === "buyer" ? t("buyer.supplyMarket.title") : t("supplier.market.title")}</Link>
          </Button>
        }
      />
    </main>
  );
}

/** A label and value pair for each fact that has a value. */
const filled = (facts: [string, string | null | undefined | false][]) => facts.filter((fact): fact is [string, string] => !!fact[1]);
const date = (iso: string) => formatCalendarDate(new Date(`${iso}T00:00:00`));

/** The price of the latest session that matched this produce and variety, whatever the grade and zone. */
function useLatestClearing(crop: string, variety: string) {
  const { prices } = useBuyerData();
  const same = prices.filter((price) => plain(price.crop) === plain(crop) && price.variety !== undefined && plain(price.variety) === plain(variety));
  return same.sort((a, b) => b.at - a.at || b.volume - a.volume)[0];
}

function Detail({ lot, viewer }: { lot: MarketLotDetail; viewer: MarketViewer }) {
  const card = lot.card;
  const name = lotName(card);
  const units = useUnits();
  const clearing = useLatestClearing(card.productName, card.varietyName);
  const asking = lotPrice(units, card);
  const pictures = lot.evidence.filter((item) => item.evidenceType === "PRODUCT_IMAGE" || item.evidenceType === "HARVEST_MEDIA");
  const documents = lot.evidence.filter((item) => !pictures.includes(item));
  const terms = lot.terms;
  const minimum = lot.minimumOrderQuantity === null ? null : lotWeight(units, lot.minimumOrderQuantity, card.quantityUnit);

  const mine = viewer === "supplier" && !!card.ownLotId;
  const quality = lot.quality.filter((item) => item.value).map((item) => `${dataLabel(item.attribute)} ${item.value}${item.unit ? ` ${item.unit}` : ""}`).join(" · ");

  return (
    <main className="ph-main">
      <PageHeader
        crumbs={[{ label: viewer === "buyer" ? t("buyer.supplyMarket.title") : t("supplier.market.title"), to: marketPath(viewer) }]}
        title={name}
        badge={mine ? <ToneBadge tone="info">{t("supplier.market.yourLot")}</ToneBadge> : <StatusBadge group="lot" code="PUBLISHED" />}
        description={[t("common.supplyLotCode", { code: card.lotCode }), card.gradeName && `${t("buyer.supplyMarket.grade")} ${dataLabel(card.gradeName)}`, t("buyer.supplyMarket.deliveryPeriod", { period: lotPeriod(card) })].filter(Boolean).join(" · ")}
      />

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <SectionCard title={t("buyer.marketLot.offerTerms")}>
            <div className="flex gap-5 max-sm:flex-col">
              <PhotoGallery lotCode={card.lotCode} product={card.productName} name={name} photos={pictures} className="min-w-0 shrink-0 sm:w-64" />
              <div className="flex flex-1 flex-col gap-3">
                <p className="flex flex-wrap items-baseline gap-x-3 border-b pb-3">
                  <strong className="tabular text-3xl font-semibold text-primary">{asking ?? t("buyer.supplyMarket.negotiable")}</strong>
                  <span className="text-sm text-muted-foreground">{asking ? t("buyer.supplyMarket.referencePrice") : t("buyer.supplyMarket.quotedByQuantity")}</span>
                </p>
                <DetailList
                  columns={1}
                  items={[
                    [t("buyer.marketLot.quantityOnSale"), lotWeight(units, card.availableQuantity, card.quantityUnit)],
                    ...(minimum ? [[t("common.minimumOrder"), minimum] as [string, string]] : []),
                    [t("buyer.marketLot.deliveryDates"), `${date(card.availableFrom)} – ${date(card.availableUntil)}`],
                    ...(card.province ? [[t("common.province"), dataLabel(card.province)] as [string, string]] : []),
                    ...(clearing
                      ? [[
                          t("buyer.marketLot.latestClearingPrice"),
                          <>
                            <span className="block">{units.text("price", clearing.price)}</span>
                            <span className="block text-sm font-normal text-muted-foreground">
                              {[GRADE_LABEL[clearing.grade], zoneLabel(clearing.zone), t("buyer.marketLot.sessionAt", { time: formatTime(clearing.at), date: formatDayMonth(clearing.at) })].join(" · ")}
                            </span>
                          </>,
                        ] as [string, ReactNode]]
                      : []),
                  ]}
                />
              </div>
            </div>
          </SectionCard>

          <SectionCard tone="soft" title={t("buyer.marketLot.traceability")} action={<IdentityBadge />}>
            <DetailList
              items={[
                [t("common.supplier"), <PartyLink userId={card.supplierId} name={card.supplierName ?? "—"} />],
                [
                  t("common.productionArea"),
                  <span className="flex flex-wrap items-center gap-2">
                    {[lot.ward, card.province && dataLabel(card.province)].filter(Boolean).join(", ") || "—"} <OriginBadge checked={card.originChecked} />
                  </span>,
                ],
                ...(lot.puc ? [[t("buyer.marketLot.growingAreaCode"), lot.puc] as [string, string]] : []),
                [t("common.season"), SEASON_LABEL[lot.season]],
                ...filled([
                  [t("common.harvest"), lot.harvestDate ? date(lot.harvestDate) : lot.expectedHarvestDate && t("common.expectedExpectedHarvestDate", { expectedHarvestDate: date(lot.expectedHarvestDate) })],
                ]),
                [t("common.farmingMethod"), METHOD_LABEL[lot.cultivationMethod]],
                [t("common.productionPlan"), lot.planCode],
              ]}
            />
          </SectionCard>

          <SectionCard title={t("buyer.marketLot.qualityAndPacking")}>
            <div className="flex flex-col gap-4">
              <DetailList
                items={filled([
                  [t("common.description"), lot.description],
                  [t("buyer.marketLot.qualityFigures"), quality],
                  [t("common.standard"), lot.standards.map((standard) => t("buyer.marketLot.selfDeclared", { name: standard.name })).join(" · ")],
                  [t("common.packaging"), lot.packagingType && [PACKAGING_LABEL[lot.packagingType], lot.packagingSpec].filter(Boolean).join(" · ")],
                  [t("common.storage"), [lot.storageCondition, lot.storageTemperature].filter(Boolean).join(" · ")],
                ])}
              />
              {documents.length > 0 && (
                <ul className="flex flex-col gap-2">
                  {documents.map((item) => (
                    <li key={item.id} className="flex items-center gap-3">
                      <span className="text-sm text-muted-foreground">{EVIDENCE_LABEL[item.evidenceType]}</span>
                      <span className="min-w-0 flex-1 truncate" title={item.fileName}>{item.fileName}</span>
                      <Button variant="outline" size="icon-sm" aria-label={t("common.openFileName", { fileName: item.fileName })} onClick={() => void marketApi.openEvidence(card.lotCode, item.id)}>
                        <ExternalLink />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <Notice title={serverText(lot.disclaimer)} />
            </div>
          </SectionCard>

          <SectionCard title={t("common.supplyTerms")}>
            <DetailList
              items={filled([
                [t("common.delivery"), terms?.deliveryMethod && DELIVERY_LABEL[terms.deliveryMethod]],
                [t("common.handoverPlace"), [terms?.deliveryWard, terms?.deliveryProvince && dataLabel(terms.deliveryProvince)].filter(Boolean).join(", ")],
                [t("common.deliveryZone"), terms?.deliveryZoneName],
                [t("common.partialOrders"), terms && (terms.partialSupplyAllowed ? t("common.allowed") : t("common.wholeLotOnly"))],
                [t("common.offerValidUntil"), terms?.offerValidUntil && date(terms.offerValidUntil)],
                [t("common.priceNote"), terms?.priceNote],
                [t("common.transport"), terms?.transportConditions],
                [t("common.storageInTransport"), terms?.transitStorageConditions],
                [t("common.otherConditions"), terms?.termsDescription],
              ])}
            />
          </SectionCard>
        </div>

        {viewer === "buyer" ? <Ways lot={lot} /> : <Seller lot={lot} />}
      </div>
      {/* Outside the grid, so that it stays at the foot of the screen along the whole page. */}
      {viewer === "buyer" && <WaysBar lot={lot} />}
    </main>
  );
}

/** Who sells it, as a supplier looking the lot up reads it; its own lot leads to the editor. */
function Seller({ lot }: { lot: MarketLotDetail }) {
  const { card } = lot;
  return (
    <SectionCard tone="leaf" title={t("supplier.market.seller")} className="lg:sticky lg:top-20">
      <div className="flex flex-col gap-3">
        <div>
          <p className="font-semibold"><PartyLink userId={card.supplierId} name={card.supplierName ?? "—"} /></p>
          <p className="text-sm text-muted-foreground">{[lot.ward, card.province && dataLabel(card.province)].filter(Boolean).join(", ")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <IdentityBadge />
          <OriginBadge checked={card.originChecked} />
        </div>
        {card.ownLotId && (
          <Button asChild>
            <Link to={`/supplier/lots/${encodeURIComponent(card.lotCode)}`}>
              <Pencil /> {t("supplier.market.editLot")}
            </Link>
          </Button>
        )}
      </div>
    </SectionCard>
  );
}

/** Where each way to buy leads, with the lot's produce and variety filled in. */
function useWays(lot: MarketLotDetail) {
  const verified = useVerified();
  const prefill = new URLSearchParams({ crop: lot.card.productName, variety: lot.card.varietyName }).toString();
  const demand = `/buyer/demands/new?${prefill}`;
  const order = verified ? `/buyer/orders/new?${prefill}` : "/buyer/company";
  const auction = lot.auctionCode && `/buyer/auctions/${encodeURIComponent(lot.auctionCode)}`;
  const create = (
    <Button asChild className="w-full">
      <Link to={demand}>
        <Plus /> {t("buyer.marketLot.createDemand")}
      </Link>
    </Button>
  );
  return { verified, order, auction, create };
}

/** The three ways to buy; creating a demand is the one that always works. */
function Ways({ lot }: { lot: MarketLotDetail }) {
  const { verified, order, auction, create } = useWays(lot);
  const note = "mt-1.5 text-sm text-muted-foreground";
  return (
    <SectionCard tone="leaf" title={t("buyer.marketLot.howToBuy")} description={t("buyer.marketLot.howToBuyHint")} className="max-lg:hidden lg:sticky lg:top-20">
      <div className="flex flex-col divide-y *:py-3 *:first:pt-0 *:last:pb-0">
        <div>
          {create}
          <p className={note}>{t("buyer.marketLot.demandNote")}</p>
        </div>
        {auction && (
          <div>
            <Button variant="outline" asChild className="w-full justify-start">
              <Link to={auction}>
                <Gavel /> {t("buyer.marketLot.openAuction")} <ArrowRight className="ml-auto" />
              </Link>
            </Button>
            <p className={note}>{t("buyer.marketLot.auctionNote", { code: lot.auctionCode! })}</p>
          </div>
        )}
        <div>
          <Button variant="outline" asChild className="w-full justify-start">
            <Link to={order}>
              <ChartColumn /> {t("common.placeBuyOrder")} <ArrowRight className="ml-auto" />
            </Link>
          </Button>
          <p className={note}>{verified ? t("buyer.marketLot.orderNote") : t("buyer.marketLot.orderNeedsVerification")}</p>
        </div>
      </div>
    </SectionCard>
  );
}

/** The same on a phone: one main button and a menu, at the foot of the screen. */
function WaysBar({ lot }: { lot: MarketLotDetail }) {
  const { order, auction, create } = useWays(lot);
  // Above the phone menu, with room on the right for the assistant button.
  return (
    <div className="sticky bottom-[var(--bottom-menu,0px)] z-20 -mx-4 mt-4 flex gap-2 border-t bg-card p-3 pr-20 lg:hidden">
      <div className="flex-1">{create}</div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">
            <span className="max-sm:sr-only">{t("buyer.marketLot.otherWays")}</span> <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {auction && (
            <DropdownMenuItem asChild>
              <Link to={auction}>
                <Gavel /> {t("buyer.marketLot.openAuction")}
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <Link to={order}>
              <ChartColumn /> {t("common.placeBuyOrder")}
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

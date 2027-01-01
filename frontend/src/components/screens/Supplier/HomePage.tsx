// SUP-01, the supplier's home page: the apps in the order of the work, then prices, lots, harvests and open demands.
import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChartColumn, FileSignature, Gavel, MapPin, Megaphone, Package, ReceiptText, Scale, ShieldCheck, Sprout, Store, Truck, Wallet } from "lucide-react";
import { DashCard, DashEmpty, DashHero, DashPage, SplitBars } from "@/components/dashboard/Dashboard";
import { PriceTrend } from "@/components/dashboard/PriceTrend";
import { DataTable } from "@/components/farmora/data-table";
import { ListSkeleton, LoadError } from "@/components/farmora/display";
import { JourneyNav, type JourneyApp } from "@/components/farmora/journey-nav";
import { StatusBadge } from "@/components/farmora/status-badge";
import { MessagesPage } from "@/components/messages/MessagesPage";
import { useNow } from "@/components/orders/useNow";
import { Button } from "@/components/ui/button";
import { formatKg } from "@/lib/format";
import { useFulfilmentState } from "@/lib/fulfilmentStore";
import { priceTrends } from "@/lib/prices";
import { cropName } from "@/lib/supply/labels";
import { homeBadges, supplierHomeApi, type HomeBadges, type SupplierHomeView } from "@/lib/supplier/home";
import { useResource } from "@/lib/verification/api";
import { useBuyerData } from "../Buyer/model/store";
import { HarvestTimeline } from "./HarvestTimeline";
import { openFulfilment } from "./labels";
import { SELF, useSupplierData } from "./model/store";
import { t } from "@/i18n";

const HOUR = 3_600_000;
const VERIFICATION = "/supplier/verification";
/** The supplier has to send something before the coordinator can go on. */
const TO_FINISH = ["NOT_SUBMITTED", "NEEDS_ADDITIONAL_INFORMATION", "REJECTED"];
const LOT_COLOURS = ["db-s3", "db-s2", "db-s1"];

/** The apps from the field to the money. Before the identity is verified, most of them lead to the verification. */
function journey(badges: HomeBadges, verified: boolean) {
  const gated = (app: JourneyApp): JourneyApp => (verified ? app : { ...app, to: VERIFICATION, count: 0, locked: true });
  const first: JourneyApp[] = [
    { icon: MapPin, name: t("common.productionAreas"), to: "/supplier/areas" },
    gated({ icon: Sprout, name: t("supplier.navigation.plans"), to: "/supplier/plans" }),
    gated({ icon: Package, name: t("supplier.navigation.lots"), to: "/supplier/lots" }),
  ];
  const channels: JourneyApp[] = [
    { icon: Store, name: t("supplier.navigation.market"), to: "/supplier/market" },
    gated({ icon: Megaphone, name: t("supplier.navigation.demands"), to: "/supplier/demands", count: badges.proposalsToAnswer }),
    gated({ icon: Gavel, name: t("supplier.navigation.auctions"), to: "/supplier/auctions", count: badges.auctionsToAllocate }),
    gated({ icon: ChartColumn, name: t("supplier.navigation.sellOrders"), label: t("supplier.home.sellOrdersShort"), to: "/supplier/sell-orders" }),
  ];
  const orders: JourneyApp[] = [
    { icon: ReceiptText, name: t("supplier.navigation.orders"), to: "/supplier/transactions", count: badges.orders },
    { icon: FileSignature, name: t("supplier.navigation.contracts"), label: t("supplier.home.contractsShort"), to: "/supplier/contracts", count: badges.contractsToAct },
    { icon: Truck, name: t("supplier.navigation.transport"), label: t("supplier.home.transportShort"), to: "/supplier/transactions?stage=TRANSPORT", count: badges.transport },
    { icon: Scale, name: t("supplier.navigation.acceptance"), label: t("supplier.home.acceptanceShort"), to: "/supplier/transactions?stage=ACCEPTANCE", count: badges.acceptance },
    { icon: Wallet, name: t("supplier.navigation.settlement"), label: t("supplier.home.settlementShort"), to: "/supplier/transactions?stage=SETTLEMENT", count: badges.settlement },
  ].map(gated);
  const start: JourneyApp[] = verified ? [] : [{ icon: ShieldCheck, name: t("supplier.home.verification"), to: VERIFICATION }];
  return [
    { kind: "line" as const, apps: [...start, ...first] },
    { kind: "fork" as const, apps: channels },
    { kind: "line" as const, apps: orders },
  ];
}

/** "6 hours" on the last day, "2 days" before it. */
function timeLeft(ms: number) {
  const hours = Math.max(1, Math.ceil(ms / HOUR));
  return hours < 24 ? t("common.hoursH", { hours }) : t("common.hoursDays", { hours: Math.floor(hours / 24) });
}

const productOf = (item: { productName: string; productNameVi: string | null; varietyName: string | null }) => [cropName(item.productName, item.productNameVi), item.varietyName].filter(Boolean).join(" ");

export default function SupplierHome() {
  const data = useSupplierData();
  const { records } = useFulfilmentState();
  const { prices } = useBuyerData();
  const now = useNow(60_000);
  const home = useResource(() => supplierHomeApi.get());
  useEffect(() => data.transactions.forEach(openFulfilment), [data.transactions]);

  const status = home.data?.identityStatus ?? data.profile.status;
  const verified = status === "VERIFIED";
  const gate = (to: string) => (verified ? to : VERIFICATION);
  const trends = priceTrends(prices, (home.data?.lots ?? []).map((lot) => ({ name: lot.productName, variety: lot.varietyName })));

  /** What a block shows while its figures are missing: a skeleton, or a way to load them again. */
  const block = (draw: (view: SupplierHomeView) => ReactNode) => (home.data ? draw(home.data) : home.error && !home.loading ? <LoadError onRetry={() => void home.reload()} /> : <ListSkeleton />);

  return (
    <DashPage>
      <DashHero
        name={home.data?.legalName || data.profile.name || data.profile.contactName || SELF}
        summary={
          TO_FINISH.includes(status) ? (
            <Button asChild>
              <Link to={VERIFICATION}>
                <ShieldCheck aria-hidden="true" /> {t("supplier.home.finishVerification")}
              </Link>
            </Button>
          ) : (
            <StatusBadge group="verification" code={status} />
          )
        }
        actions={[]}
      />
      <JourneyNav segments={journey(homeBadges(home.data, records), verified)} />

      <div className="db-grid">
        <DashCard title={t("supplier.home.priceTitle")} action={{ label: t("supplier.home.priceBoard"), to: gate("/supplier/sell-orders") }} span={7}>
          <PriceTrend trends={trends} />
        </DashCard>

        <DashCard title={t("supplier.home.volumeTitle")} action={{ label: t("common.supplyLots"), to: gate("/supplier/lots") }} span={5}>
          {block(({ lots }) =>
            lots.length === 0 ? (
              <DashEmpty>{t("supplier.home.noLots")}</DashEmpty>
            ) : (
              <SplitBars
                legend={[t("supplier.home.available"), t("supplier.home.reserved"), t("supplier.home.inTransaction")]}
                colours={LOT_COLOURS}
                rows={lots.map((lot) => {
                  const parts = [lot.availableKg, lot.reservedKg, lot.inTransactionKg];
                  return { key: lot.lotId, label: productOf(lot) + (lot.gradeCode ? `, ${lot.gradeCode}` : ""), parts, text: formatKg(parts[0] + parts[1] + parts[2]), to: gate(`/supplier/lots/${lot.lotId}`) };
                })}
              />
            ),
          )}
        </DashCard>

        <DashCard title={t("supplier.home.harvestTitle")} action={{ label: t("supplier.navigation.plans"), to: gate("/supplier/plans") }} span={5}>
          {block(({ harvests }) =>
            harvests.length === 0 ? <DashEmpty>{t("supplier.home.noHarvest")}</DashEmpty> : <HarvestTimeline harvests={harvests} today={new Date(now)} to={(planId) => gate(`/supplier/plans/${planId}`)} />,
          )}
        </DashCard>

        <DashCard title={t("supplier.home.demandsTitle")} action={{ label: home.data?.openDemands ? t("supplier.home.allDemands", { total: home.data.openDemands }) : t("supplier.navigation.demands"), to: gate("/supplier/demands") }} span={7}>
          {block(({ closingDemands }) =>
            closingDemands.length === 0 ? (
              <DashEmpty>{t("supplier.home.noDemands")}</DashEmpty>
            ) : (
              <DataTable
                bare
                caption={t("supplier.home.demandsTitle")}
                rows={closingDemands}
                rowKey={(demand) => demand.code}
                rowHref={(demand) => gate(`/supplier/demands/${demand.code}`)}
                columns={[
                  { key: "produce", header: t("supplier.home.produce"), mobile: "title", cell: (demand) => <span className="font-medium">{productOf(demand)}</span> },
                  { key: "needed", header: t("supplier.home.needed"), measure: { kind: "weight", value: (demand) => demand.requiredKg } },
                  { key: "deliverTo", header: t("supplier.home.deliverTo"), cell: (demand) => <span className="whitespace-normal">{demand.deliveryLocation}</span> },
                  { key: "left", header: t("supplier.home.timeLeft"), align: "right", mobile: "corner", cell: (demand) => <span className="tabular">{timeLeft(Date.parse(demand.dueAt) - now)}</span> },
                ]}
              />
            ),
          )}
        </DashCard>
      </div>
    </DashPage>
  );
}

export function SupplierMessagesPage() {
  return <MessagesPage area="supplier" self={SELF} />;
}

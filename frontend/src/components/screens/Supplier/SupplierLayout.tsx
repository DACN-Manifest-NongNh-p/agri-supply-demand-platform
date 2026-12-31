import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { FileSignature, FileText, Gavel, Handshake, House, LayoutDashboard, ListOrdered, MapPin, Megaphone, Package, ShieldCheck, ShoppingBasket, Sprout } from "lucide-react";
import { STATUS_LABEL } from "@/lib/verification/labels";
import { AreaShell } from "@/components/workspace/AreaShell";
import type { NavItem } from "@/components/workspace/nav";
import { AnnouncementBanner } from "@/components/notifications/AnnouncementBanner";
import { PartyDrawer } from "@/components/parties/PartyDrawer";
import { useMessageSimulation } from "@/lib/messageStore";
import { supplierApi } from "@/lib/verification/api";
import { startFulfilmentClock } from "@/lib/fulfilmentStore";
import { dismissNotice, pendingActions, syncProcurement, syncVerification, SELF, startSupplierClock, useSupplierData } from "./model/store";
import { SellingBanner } from "./ui";
import { syncSupplierDetails } from "@/components/profile/verifiedDetails";
import { useTxStatus } from "./labels";
import "@/styles/workspace.css";
import "@/styles/supply.css";
import "../Buyer/styles/Buyer.css";
import "../Buyer/styles/BuyerFlow.css";
import "../Buyer/styles/BuyOrders.css";
import "@/components/lifecycle/TransactionLifecycle.css";
import "./Supplier.css";
import { t } from "@/i18n";

/** Shell for all supplier pages: menu bar, banners, the selling gate, and the clocks that drive deadlines. */
export default function SupplierLayout() {
  const location = useLocation();
  const data = useSupplierData();
  const pending = pendingActions(data);
  const txStatus = useTxStatus();
  useMessageSimulation();

  useEffect(() => {
    startSupplierClock();
    startFulfilmentClock();
  }, []);

  // Verification lives on the backend: copy where it stands into the supplier store on every visit.
  useEffect(() => {
    let live = true;
    Promise.allSettled([supplierApi.profile(), supplierApi.areas()]).then(([profile, areas]) => {
      if (!live) return;
      const server = profile.status === "fulfilled" ? profile.value : null;
      const serverAreas = areas.status === "fulfilled" ? areas.value : null;
      syncVerification(server, serverAreas);
      syncSupplierDetails(server, serverAreas);
    });
    // Demands and proposals (B3.1) live on the backend too.
    void syncProcurement().catch(() => undefined);
    return () => {
      live = false;
    };
  }, [location.pathname]);

  // Router navigation does not scroll on its own: jump to #section links, otherwise to the top.
  useEffect(() => {
    const target = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0 });
  }, [location.pathname, location.hash]);

  const onOffer = data.lots.filter((lot) => lot.status === "PUBLISHED" || lot.status === "PARTIALLY_RESERVED").length;
  const openDemands = data.demands.filter((demand) => demand.status === "PUBLISHED").length;
  const liveAuctions = data.auctions.filter((auction) => auction.status === "ACTIVE" || auction.status === "SCHEDULED").length;
  const openTx = data.transactions.filter((tx) => !["COMPLETED", "CANCELLED"].includes(txStatus(tx))).length;
  const verified = data.profile.status === "VERIFIED";
  const areasVerified = data.areas.filter((area) => area.status === "VERIFIED").length;

  const nav: NavItem[] = [
    {
      label: t("common.overview"),
      icon: House,
      summary: {
        stats: [
          { label: t("common.identity"), value: STATUS_LABEL[data.profile.status] ?? data.profile.status, alert: !verified },
          { label: t("supplier.navigation.areasVerified"), value: t("supplier.navigation.areasVerifiedOfAreas", { areasVerified, areas: data.areas.length }) },
        ],
        action: verified ? { label: t("common.openDashboard"), to: "/supplier" } : { label: t("common.finishVerification"), to: "/supplier/verification" },
      },
      pages: [
        { label: t("common.dashboard"), hint: t("supplier.navigation.tasksFiguresRecentLots"), to: "/supplier", end: true, icon: LayoutDashboard },
        { label: t("supplier.navigation.identityVerification"), hint: t("supplier.navigation.checkedCoordinator"), to: "/supplier/verification", icon: ShieldCheck, count: pending.identity ? 1 : 0 },
        { label: t("common.productionAreas"), hint: t("supplier.navigation.landGrowDocuments"), to: "/supplier/areas", icon: MapPin, count: pending.areas.length },
      ],
    },
    {
      label: t("supplier.navigation.supply"),
      icon: Package,
      summary: {
        stats: [
          { label: t("common.lotsOnOffer"), value: onOffer },
          { label: t("supplier.common.drafts"), value: pending.drafts.length, alert: pending.drafts.length > 0 },
        ],
        action: { label: t("common.newSupplyLot"), to: "/supplier/lots/new" },
      },
      pages: [
        { label: t("supplier.common.productionPlans"), hint: t("supplier.navigation.growWhereWhen"), to: "/supplier/plans", icon: Sprout },
        { label: t("common.supplyLots"), hint: t("supplier.navigation.lotsOfferQualityTerms"), to: "/supplier/lots", icon: Package, count: pending.drafts.length },
      ],
    },
    {
      label: t("supplier.navigation.sales"),
      icon: Megaphone,
      summary: {
        stats: [
          { label: t("common.openDemands"), value: openDemands },
          { label: t("supplier.navigation.liveAuctions"), value: liveAuctions },
        ],
        action: { label: t("supplier.navigation.browseBuyerDemands"), to: "/supplier/demands" },
      },
      pages: [
        { label: t("common.buyerDemands"), hint: t("supplier.navigation.sendProposalBuyersDemand"), to: "/supplier/demands", icon: Megaphone, count: pending.awards.length + pending.rounds.length },
        { label: t("common.auctions"), hint: t("supplier.navigation.auctionLotHighestBids"), to: "/supplier/auctions", icon: Gavel, count: pending.toAllocate.length },
        { label: t("supplier.common.sellOrders"), hint: t("supplier.navigation.sellMarketPriceMatchedSession"), to: "/supplier/sell-orders", icon: ListOrdered, count: pending.matches.length },
      ],
    },
    {
      label: t("common.transactions"),
      icon: ShoppingBasket,
      summary: {
        stats: [
          { label: t("common.inProgress"), value: openTx },
          { label: t("common.allTrades"), value: data.transactions.length },
        ],
        action: { label: t("common.seeTransactions"), to: "/supplier/transactions" },
      },
      pages: [
        { label: t("common.allTransactions"), hint: t("common.confirmedTradesTermsPayment"), to: "/supplier/transactions", icon: Handshake },
        { label: t("common.termSheets"), hint: t("supplier.navigation.termsAgreedEachBuyer"), to: "/supplier/term-sheets", icon: FileSignature },
        { label: t("common.contracts"), hint: t("common.contractsConfirmAmendments"), to: "/supplier/contracts", icon: FileText },
      ],
    },
  ];
  // The verification pages are where the gate is lifted: no banner pointing to them.
  const onVerification = location.pathname.startsWith("/supplier/verification") || location.pathname.startsWith("/supplier/areas");

  return (
    <div className="producer-home buyer-area flex min-h-svh flex-col" id="top">
      <AreaShell
        area="supplier"
        audience="SUPPLIER"
        roleLabel={t("common.supplier")}
        nav={nav}
        menu={[
          { label: t("supplier.navigation.identityVerification"), to: "/supplier/verification", icon: ShieldCheck },
          { label: t("common.productionAreas"), to: "/supplier/areas", icon: MapPin },
        ]}
        notices={data.notices}
        onDismiss={dismissNotice}
        self={SELF}
      >
        <AnnouncementBanner audience="SUPPLIER" />
        {!onVerification && <SellingBanner />}
        <Outlet />
      </AreaShell>
      <PartyDrawer viewer={{ area: "supplier", self: SELF }} />
    </div>
  );
}

import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { FileSignature, FileText, Gavel, Handshake, LayoutDashboard, ListOrdered, MapPin, Megaphone, MessageSquare, Package, ShieldCheck, Sprout } from "lucide-react";
import { STATUS_LABEL } from "@/lib/verification/labels";
import { AreaTopBar, type NavItem } from "@/components/workspace/AreaTopBar";
import { AnnouncementBanner } from "@/components/notifications/AnnouncementBanner";
import { PartyDrawer } from "@/components/parties/PartyDrawer";
import { useMessageSimulation, useUnreadCount } from "@/lib/messageStore";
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
import "@/styles/scenes.css";
import { sceneOf } from "@/lib/scenes";

/** Shell for all supplier pages: top bar, banners, the selling gate, and the clocks that drive deadlines. */
export default function SupplierLayout() {
  const location = useLocation();
  const data = useSupplierData();
  const pending = pendingActions(data);
  const unread = useUnreadCount(SELF);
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
      label: "Overview",
      summary: {
        text: "Your workspace at a glance: today's tasks on the dashboard, and where your verification stands.",
        stats: [
          { label: "Identity", value: STATUS_LABEL[data.profile.status] ?? data.profile.status, alert: !verified },
          { label: "Areas verified", value: `${areasVerified} of ${data.areas.length}` },
        ],
        action: verified ? { label: "Open dashboard", to: "/supplier" } : { label: "Finish verification", to: "/supplier/verification" },
      },
      pages: [
        { label: "Dashboard", hint: "Tasks, figures and recent lots", to: "/supplier", end: true, icon: LayoutDashboard },
        { label: "Identity verification", hint: "Who you are, checked by a coordinator", to: "/supplier/verification", icon: ShieldCheck, count: pending.identity ? 1 : 0 },
        { label: "Production areas", hint: "The land you grow on, with its documents", to: "/supplier/areas", icon: MapPin, count: pending.areas.length },
      ],
    },
    {
      label: "Supply",
      summary: {
        text: "Plan what you grow, then offer the harvest as supply lots with quality and terms.",
        stats: [
          { label: "Lots on offer", value: onOffer },
          { label: "Drafts", value: pending.drafts.length, alert: pending.drafts.length > 0 },
        ],
        action: { label: "New supply lot", to: "/supplier/lots/new" },
      },
      pages: [
        { label: "Production plans", hint: "What you will grow, where and when", to: "/supplier/plans", icon: Sprout },
        { label: "Supply lots", hint: "The lots you offer, with quality and terms", to: "/supplier/lots", icon: Package, count: pending.drafts.length },
      ],
    },
    {
      label: "Sales",
      summary: {
        text: "Three ways to sell: answer a buyer's demand, auction a lot, or sell at the session price.",
        stats: [
          { label: "Open demands", value: openDemands },
          { label: "Live auctions", value: liveAuctions },
        ],
        action: { label: "Browse buyer demands", to: "/supplier/demands" },
      },
      pages: [
        { label: "Buyer demands", hint: "Send a proposal to a buyer's demand", to: "/supplier/demands", icon: Megaphone, count: pending.awards.length + pending.rounds.length },
        { label: "Auctions", hint: "Auction a lot to the highest bids", to: "/supplier/auctions", icon: Gavel, count: pending.toAllocate.length },
        { label: "Sell orders", hint: "Sell at the market price, matched by session", to: "/supplier/sell-orders", icon: ListOrdered, count: pending.matches.length },
      ],
    },
    {
      label: "Transactions",
      summary: {
        text: "Every confirmed trade, from the term sheet and contract to delivery and payment.",
        stats: [
          { label: "In progress", value: openTx },
          { label: "All trades", value: data.transactions.length },
        ],
        action: { label: "See transactions", to: "/supplier/transactions" },
      },
      pages: [
        { label: "All transactions", hint: "Confirmed trades, from terms to payment", to: "/supplier/transactions", icon: Handshake },
        { label: "Term sheets", hint: "The terms agreed with each buyer", to: "/supplier/term-sheets", icon: FileSignature },
        { label: "Contracts", hint: "Contracts to confirm and their amendments", to: "/supplier/contracts", icon: FileText },
      ],
    },
    { label: "Messages", to: "/supplier/messages", icon: MessageSquare, count: unread },
  ];
  // The verification pages are where the gate is lifted: no banner pointing to them.
  const onVerification = location.pathname.startsWith("/supplier/verification") || location.pathname.startsWith("/supplier/areas");

  return (
    <div className="producer-home buyer-area ws-scene" id="top" data-scene={sceneOf(location.pathname)}>
      <AreaTopBar
        area="supplier"
        audience="SUPPLIER"
        roleLabel="Supplier"
        nav={nav}
        menu={[
          { label: "Identity verification", to: "/supplier/verification", icon: ShieldCheck },
          { label: "Production areas", to: "/supplier/areas", icon: MapPin },
        ]}
        notices={data.notices}
        onDismiss={dismissNotice}
      />
      <AnnouncementBanner audience="SUPPLIER" />
      {!onVerification && <SellingBanner />}
      <Outlet />
      <PartyDrawer viewer={{ area: "supplier", self: SELF }} />
    </div>
  );
}

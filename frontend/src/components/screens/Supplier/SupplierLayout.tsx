import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { FileSignature, FileText, Gavel, Handshake, House, ListOrdered, MapPin, Megaphone, MessageSquare, Package, ShieldCheck, Sprout } from "lucide-react";
import { AreaTopBar, type NavItem } from "@/components/workspace/AreaTopBar";
import { AnnouncementBanner } from "@/components/notifications/AnnouncementBanner";
import { ProfileNudge } from "@/components/profile/ProfileNudge";
import { PartyDrawer } from "@/components/parties/PartyDrawer";
import { useMessageSimulation, useUnreadCount } from "@/lib/messageStore";
import { supplierApi } from "@/lib/verification/api";
import { startFulfilmentClock } from "@/lib/fulfilmentStore";
import { dismissNotice, pendingActions, syncVerification, SELF, startSupplierClock, useSupplierData } from "./model/store";
import { SellingBanner } from "./ui";
import "@/styles/workspace.css";
import "@/styles/supply.css";
import "../Buyer/styles/Buyer.css";
import "../Buyer/styles/BuyerFlow.css";
import "../Buyer/styles/BuyOrders.css";
import "@/components/lifecycle/TransactionLifecycle.css";
import "./Supplier.css";

/** Shell for all supplier pages: top bar, banners, the selling gate, and the clocks that drive deadlines. */
export default function SupplierLayout() {
  const location = useLocation();
  const data = useSupplierData();
  const pending = pendingActions(data);
  const unread = useUnreadCount(SELF);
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
      syncVerification(profile.status === "fulfilled" ? profile.value : null, areas.status === "fulfilled" ? areas.value : null);
    });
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

  const nav: NavItem[] = [
    { label: "Home", to: "/supplier", end: true, icon: House },
    {
      label: "Supply",
      pages: [
        { label: "Production plans", hint: "What you will grow, where and when", to: "/supplier/plans", icon: Sprout },
        { label: "Supply lots", hint: "The lots you offer, with quality and terms", to: "/supplier/lots", icon: Package, count: pending.drafts.length },
      ],
    },
    {
      label: "Sales",
      pages: [
        { label: "Buyer demands", hint: "Send a proposal to a buyer's demand", to: "/supplier/demands", icon: Megaphone, count: pending.awards.length + pending.rounds.length },
        { label: "Auctions", hint: "Auction a lot to the highest bids", to: "/supplier/auctions", icon: Gavel, count: pending.toAllocate.length },
        { label: "Sell orders", hint: "Sell at the market price, matched by session", to: "/supplier/sell-orders", icon: ListOrdered, count: pending.matches.length },
      ],
    },
    {
      label: "Transactions",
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
    <div className="producer-home buyer-area" id="top">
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
      <ProfileNudge area="supplier" />
      {!onVerification && <SellingBanner />}
      <Outlet />
      <PartyDrawer viewer={{ area: "supplier", self: SELF }} />
    </div>
  );
}

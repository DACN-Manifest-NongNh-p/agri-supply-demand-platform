import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { FileSignature, FileText, Gavel, Handshake, House, LayoutDashboard, ListOrdered, MapPin, Megaphone, MessageSquare, Package, ShieldCheck, Sprout, Store, UserRound, Wheat } from "lucide-react";
import { WorkspaceShell, type ShellSection } from "@/components/workspace/WorkspaceShell";
import { PartyDrawer } from "@/components/parties/PartyDrawer";
import { useMessageSimulation } from "@/lib/messageStore";
import { supplierApi } from "@/lib/verification/api";
import { startFulfilmentClock } from "@/lib/fulfilmentStore";
import { syncVerification, SELF, startSupplierClock } from "./model/store";
import { SellingBanner } from "./ui";
import "@/styles/workspace.css";
import "../Buyer/styles/Buyer.css";
import "../Buyer/styles/BuyerFlow.css";
import "../Buyer/styles/BuyOrders.css";
import "@/components/lifecycle/TransactionLifecycle.css";
import "./Supplier.css";

/** The supplier's areas of work (header) and their pages (sidebar). */
const SECTIONS: ShellSection[] = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard,
    description: "What needs you today",
    pages: [
      { label: "Home", to: "/supplier", end: true, icon: House },
      { label: "Messages", to: "/supplier/messages", icon: MessageSquare },
    ],
  },
  {
    id: "supply",
    label: "Supply",
    icon: Wheat,
    description: "Production plans and the lots you offer",
    pages: [
      { label: "Production plans", to: "/supplier/plans", icon: Sprout },
      { label: "Supply lots", to: "/supplier/lots", icon: Package },
    ],
  },
  {
    id: "sales",
    label: "Sales",
    icon: Store,
    description: "Where your lots are sold",
    pages: [
      { label: "Buyer demands", to: "/supplier/demands", icon: Megaphone },
      { label: "Auctions", to: "/supplier/auctions", icon: Gavel },
      { label: "Sell orders", to: "/supplier/sell-orders", icon: ListOrdered },
    ],
  },
  {
    id: "transactions",
    label: "Transactions",
    icon: Handshake,
    description: "Confirmed trades, term sheets and contracts",
    pages: [
      { label: "All transactions", to: "/supplier/transactions", icon: Handshake },
      { label: "Term sheets", to: "/supplier/term-sheets", icon: FileSignature },
      { label: "Contracts", to: "/supplier/contracts", icon: FileText },
    ],
  },
  {
    id: "account",
    label: "Account",
    icon: UserRound,
    description: "Identity, production areas and profile",
    pages: [
      { label: "Identity", to: "/supplier/verification", icon: ShieldCheck },
      { label: "Production areas", to: "/supplier/areas", icon: MapPin },
      { label: "Profile", to: "/supplier/profile", icon: UserRound },
    ],
  },
];

/** Shell for all supplier pages: header and sidebar, the selling gate, and the clocks that drive deadlines. */
export default function SupplierLayout() {
  const location = useLocation();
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

  useEffect(() => {
    const target = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0 });
  }, [location.pathname, location.hash]);

  return (
    <div className="producer-home buyer-area" id="top">
      <WorkspaceShell
        area="supplier"
        audience="SUPPLIER"
        roleLabel="Supplier"
        sections={SECTIONS}
        menu={[
          { label: "Identity verification", to: "/supplier/verification", icon: ShieldCheck },
          { label: "Production areas", to: "/supplier/areas", icon: MapPin },
        ]}
        banner={!location.pathname.startsWith("/supplier/verification") && !location.pathname.startsWith("/supplier/areas") ? <SellingBanner /> : null}
      >
        <Outlet />
      </WorkspaceShell>
      <PartyDrawer viewer={{ area: "supplier", self: SELF }} />
    </div>
  );
}

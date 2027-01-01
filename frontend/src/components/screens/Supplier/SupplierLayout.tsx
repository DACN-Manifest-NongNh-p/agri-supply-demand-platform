import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { ChartColumn, FileSignature, Gavel, LayoutGrid, MapPin, Megaphone, Package, ReceiptText, Scale, ShieldCheck, Sprout, Store, Truck, Wallet } from "lucide-react";
import { AreaShell } from "@/components/workspace/AreaShell";
import type { NavItem } from "@/components/workspace/nav";
import { AnnouncementBanner } from "@/components/notifications/AnnouncementBanner";
import { PartyDrawer } from "@/components/parties/PartyDrawer";
import { useMessageSimulation } from "@/lib/messageStore";
import { supplierApi } from "@/lib/verification/api";
import { startFulfilmentClock } from "@/lib/fulfilmentStore";
import { dismissNotice, syncProcurement, syncVerification, SELF, startSupplierClock, useSupplierData } from "./model/store";
import { syncSupplierDetails } from "@/components/profile/verifiedDetails";
import "@/styles/workspace.css";
import "@/styles/supply.css";
import "../Buyer/styles/Buyer.css";
import "../Buyer/styles/BuyerFlow.css";
import "../Buyer/styles/BuyOrders.css";
import "@/components/lifecycle/TransactionLifecycle.css";
import "./Supplier.css";
import { t } from "@/i18n";

/** Shell for all supplier pages: menu bar, announcements, and the clocks that drive deadlines. */
export default function SupplierLayout() {
  const location = useLocation();
  const data = useSupplierData();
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

  const verified = data.profile.status === "VERIFIED";
  const nav: NavItem[] = [
    { label: t("common.overview"), to: "/supplier", end: true, icon: LayoutGrid },
    ...(verified ? [] : [{ label: t("common.verification"), to: "/supplier/verification", icon: ShieldCheck, dot: true }]),
    {
      label: t("supplier.navigation.supply"),
      icon: Sprout,
      pages: [
        { label: t("supplier.navigation.areas"), to: "/supplier/areas", icon: MapPin },
        { label: t("supplier.navigation.plans"), to: "/supplier/plans", icon: Sprout },
        { label: t("supplier.navigation.lots"), to: "/supplier/lots", icon: Package },
      ],
    },
    {
      label: t("supplier.navigation.selling"),
      short: t("supplier.navigation.sellingShort"),
      icon: Store,
      pages: [
        { label: t("supplier.navigation.market"), to: "/supplier/market", icon: Store },
        { label: t("supplier.navigation.demands"), to: "/supplier/demands", icon: Megaphone },
        { label: t("supplier.navigation.auctions"), to: "/supplier/auctions", icon: Gavel },
        { label: t("supplier.navigation.sellOrders"), to: "/supplier/sell-orders", icon: ChartColumn },
      ],
    },
    {
      label: t("supplier.navigation.ordersPayment"),
      short: t("supplier.navigation.ordersPaymentShort"),
      icon: ReceiptText,
      pages: [
        { label: t("supplier.navigation.orders"), to: "/supplier/transactions", icon: ReceiptText },
        { label: t("supplier.navigation.contracts"), to: "/supplier/contracts", icon: FileSignature, match: ["/supplier/term-sheets"] },
        { label: t("supplier.navigation.transport"), to: "/supplier/transactions?stage=TRANSPORT", icon: Truck },
        { label: t("supplier.navigation.acceptance"), to: "/supplier/transactions?stage=ACCEPTANCE", icon: Scale },
        { label: t("supplier.navigation.settlement"), to: "/supplier/transactions?stage=SETTLEMENT", icon: Wallet },
      ],
    },
  ];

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
        <Outlet />
      </AreaShell>
      <PartyDrawer viewer={{ area: "supplier", self: SELF }} />
    </div>
  );
}

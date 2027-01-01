// The coordinator's area: verify the profiles of suppliers and buyers, and watch trading and operations.
// Same shell as the supplier and buyer areas.
import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { CalendarClock, ClipboardCheck, Handshake, LayoutGrid, ReceiptText, Truck } from "lucide-react";
import { AreaShell } from "@/components/workspace/AreaShell";
import type { NavItem } from "@/components/workspace/nav";
import { AnnouncementBanner } from "@/components/notifications/AnnouncementBanner";
import { PartyDrawer } from "@/components/parties/PartyDrawer";
import { isLate } from "@/lib/coordinator/home";
import { waits } from "@/lib/coordinator/queue";
import { useFulfilmentState } from "@/lib/fulfilmentStore";
import { useQueue } from "./verification/openQueue";
import type { Notice } from "@/components/notifications/NotificationBell";
import "@/styles/workspace.css";
import "../Buyer/styles/Buyer.css";
import "../Buyer/styles/BuyerFlow.css";
import "../Buyer/styles/BuyOrders.css";
import "./styles/Coordinator.css";
import "@/components/datagrid/datagrid.css";
import { t } from "@/i18n";

export const COORDINATOR_NAME = "Coordinator";


export default function CoordinatorLayout() {
  const location = useLocation();
  const queue = useQueue();
  const { records, cases } = useFulfilmentState();

  const waiting = (queue.items ?? []).filter(waits);
  const openCases = cases.filter((item) => item.status === "OPEN").length;
  const late = Object.values(records).some((record) => isLate(record));

  useEffect(() => {
    const target = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0 });
  }, [location.pathname, location.hash]);

  const notices: Notice[] = waiting.map((item) => ({
    id: `vp-${item.id}`,
    tone: "info" as const,
    title: t("coordinator.navigation.verifyTitle", { title: item.name }),
    detail: item.ownerName,
    link: { label: t("common.view"), to: `/coordinator/verification/${item.id}` },
  }));

  const nav: NavItem[] = [
    { label: t("common.overview"), to: "/coordinator", end: true, icon: LayoutGrid },
    { label: t("common.verification"), to: "/coordinator/verification", icon: ClipboardCheck, dot: waiting.length > 0 },
    { label: t("common.matchingSessions"), to: "/coordinator/sessions", icon: CalendarClock },
    { label: t("coordinator.navigation.orders"), to: "/coordinator/transactions", icon: ReceiptText, dot: late },
    {
      label: t("coordinator.navigation.casesAndTransport"),
      icon: Handshake,
      pages: [
        { label: t("coordinator.navigation.cases"), to: "/coordinator/cases", icon: Handshake, count: openCases },
        { label: t("coordinator.navigation.carriers"), to: "/coordinator/logistics", icon: Truck },
      ],
    },
  ];

  return (
    <div className="producer-home buyer-area co-area flex min-h-svh flex-col" id="top">
      <AreaShell area="coordinator" audience="COORDINATOR" roleLabel={t("common.coordinator")} nav={nav} menu={[]} notices={notices}>
        <AnnouncementBanner audience="COORDINATOR" />
        <Outlet />
      </AreaShell>
      <PartyDrawer viewer={{ area: "coordinator" }} />
    </div>
  );
}

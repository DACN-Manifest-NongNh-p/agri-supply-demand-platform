// The coordinator's area: verify suppliers, production areas and buyers (B0, B0-Buyer) and watch trading and
// operations. Sidebar shell (AreaSidebar), as in the admin area. No dark mode: the verification pages are light only.
import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { CalendarClock, Handshake, LayoutGrid, MapPin, TriangleAlert, Truck, UserCheck } from "lucide-react";
import { AreaSidebar } from "./sections/AreaSidebar";
import { PartyDrawer } from "@/components/parties/PartyDrawer";
import { PATH_OF } from "@/lib/verification/api";
import { SUBJECT_LABEL } from "@/lib/verification/labels";
import { useOpenQueue } from "./verification/openQueue";
import { inGroup } from "./verification/queueGroups";
import type { Notice } from "@/components/notifications/NotificationBell";
import "@/styles/workspace.css";
import "../Buyer/styles/Buyer.css";
import "../Buyer/styles/BuyerFlow.css";
import "../Buyer/styles/BuyOrders.css";
import "./styles/Coordinator.css";

export const COORDINATOR_NAME = "Coordinator";

export default function CoordinatorLayout() {
  const location = useLocation();
  const open = useOpenQueue();
  const waiting = open.filter((item) => item.status === "PENDING_VERIFICATION");
  const profiles = waiting.filter(inGroup("profiles")).length;
  const areas = waiting.filter(inGroup("areas")).length;

  useEffect(() => {
    const target = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0 });
  }, [location.pathname, location.hash]);

  const notices: Notice[] = waiting.map((item) => ({
      id: `vr-${item.subjectType}-${item.subjectId}`,
      tone: "info" as const,
      title: `Verify: ${item.title}`,
      detail: SUBJECT_LABEL[item.subjectType],
      link: { label: "Open", to: `/coordinator/verification/${PATH_OF[item.subjectType]}/${encodeURIComponent(item.subjectId)}` },
    }));

  return (
    <div className="producer-home buyer-area coordinator-area" id="top">
      <AreaSidebar
        home="/coordinator"
        roleLabel="Coordinator"
        fallbackName={COORDINATOR_NAME}
        notifications={notices}
        audience="COORDINATOR"
        pages={[
          { label: "Overview", to: "/coordinator", end: true, icon: LayoutGrid },
          { label: "Profiles", to: "/coordinator/verification/profiles", icon: UserCheck, count: profiles, match: ["/coordinator/verification/suppliers", "/coordinator/verification/buyers"] },
          { label: "Production areas", to: "/coordinator/verification/areas", icon: MapPin, count: areas },
          { label: "Matching sessions", to: "/coordinator/sessions", icon: CalendarClock },
          { label: "Transactions", to: "/coordinator/transactions", icon: Handshake },
          { label: "Cases", to: "/coordinator/cases", icon: TriangleAlert },
          { label: "Logistics directory", to: "/coordinator/logistics", icon: Truck },
        ]}
      />
      <div className="co-content">
        <Outlet />
        <PartyDrawer viewer={{ area: "coordinator" }} />
      </div>
    </div>
  );
}

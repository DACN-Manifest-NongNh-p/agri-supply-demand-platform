// The coordinator's area: verify suppliers, production areas and buyers (B0, B0-Buyer) and watch trading and
// operations. Same shell as the supplier and buyer areas: groups in the header, their pages in the sidebar.
import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Activity, CalendarClock, ClipboardCheck, Handshake, House, LayoutDashboard, MapPin, TriangleAlert, Truck, UserCheck } from "lucide-react";
import { WorkspaceShell, type ShellSection } from "@/components/workspace/WorkspaceShell";
import { PartyDrawer } from "@/components/parties/PartyDrawer";
import { PATH_OF } from "@/lib/verification/api";
import { SUBJECT_LABEL } from "@/lib/verification/labels";
import { useOpenQueue } from "./verification/openQueue";
import { inGroup } from "./verification/QueuePage";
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

  const sections: ShellSection[] = [
    {
      id: "overview",
      label: "Overview",
      icon: LayoutDashboard,
      description: "What needs you today",
      pages: [{ label: "Overview", to: "/coordinator", end: true, icon: House }],
    },
    {
      id: "verification",
      label: "Verification",
      icon: ClipboardCheck,
      description: "Suppliers, buyers and production areas",
      pages: [
        // A review page belongs to the queue it was opened from.
        { label: "Profiles", to: "/coordinator/verification/profiles", icon: UserCheck, count: profiles, match: ["/coordinator/verification/suppliers", "/coordinator/verification/buyers"] },
        { label: "Production areas", to: "/coordinator/verification/areas", icon: MapPin, count: areas },
      ],
    },
    {
      id: "trading",
      label: "Trading",
      icon: Activity,
      description: "Matching sessions and transactions",
      pages: [
        { label: "Matching sessions", to: "/coordinator/sessions", icon: CalendarClock },
        { label: "Transactions", to: "/coordinator/transactions", icon: Handshake },
      ],
    },
    {
      id: "operations",
      label: "Operations",
      icon: Truck,
      description: "Cases and the logistics directory",
      pages: [
        { label: "Cases", to: "/coordinator/cases", icon: TriangleAlert },
        { label: "Logistics directory", to: "/coordinator/logistics", icon: Truck },
      ],
    },
  ];

  return (
    <div className="producer-home buyer-area" id="top">
      <WorkspaceShell
        area="coordinator"
        audience="COORDINATOR"
        roleLabel="Coordinator"
        notices={notices}
        sections={sections}
        menu={[
          { label: "Profile verification", to: "/coordinator/verification/profiles", icon: UserCheck },
          { label: "Production area verification", to: "/coordinator/verification/areas", icon: MapPin },
        ]}
      >
        <Outlet />
      </WorkspaceShell>
      <PartyDrawer viewer={{ area: "coordinator" }} />
    </div>
  );
}

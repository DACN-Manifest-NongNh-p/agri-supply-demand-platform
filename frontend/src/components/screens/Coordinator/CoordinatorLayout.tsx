// The coordinator's area: verify suppliers, production areas and buyers (B0, B0-Buyer) and watch trading and
// operations. Same shell as the supplier and buyer areas: the workspace top bar with a panel per section.
import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AlarmClock, BadgeCheck, Banknote, CalendarClock, ChartLine, ClipboardCheck, FileClock, Handshake, LayoutDashboard, ListChecks, MapPin, TriangleAlert, Truck, Undo2, UserCheck } from "lucide-react";
import { AreaTopBar, type NavItem } from "@/components/workspace/AreaTopBar";
import { AnnouncementBanner } from "@/components/notifications/AnnouncementBanner";
import { PartyDrawer } from "@/components/parties/PartyDrawer";
import { PATH_OF } from "@/lib/verification/api";
import { SUBJECT_LABEL } from "@/lib/verification/labels";
import { getKeycloakSubject } from "@/lib/keycloak";
import { isOverdue, stageOf, useFulfilmentState } from "@/lib/fulfilmentStore";
import { useBuyerData } from "../Buyer/model/store";
import { useOpenQueue } from "./verification/openQueue";
import { inGroup } from "./verification/queueGroups";
import type { Notice } from "@/components/notifications/NotificationBell";
import "@/styles/workspace.css";
import "../Buyer/styles/Buyer.css";
import "../Buyer/styles/BuyerFlow.css";
import "../Buyer/styles/BuyOrders.css";
import "./styles/Coordinator.css";
import "@/components/datagrid/datagrid.css";
import "@/styles/scenes.css";
import { sceneOf } from "@/lib/scenes";

export const COORDINATOR_NAME = "Coordinator";


export default function CoordinatorLayout() {
  const location = useLocation();
  const me = getKeycloakSubject();
  const open = useOpenQueue();
  const { records, cases } = useFulfilmentState();
  const { sessions, matches } = useBuyerData();

  const waiting = open.filter((item) => item.status === "PENDING_VERIFICATION");
  const profiles = waiting.filter(inGroup("profiles")).length;
  const areas = waiting.filter(inGroup("areas")).length;
  const mine = open.filter((item) => item.status === "UNDER_REVIEW" && item.assignedCoordinatorId === me).length;
  const openCases = cases.filter((item) => item.status === "OPEN").length;
  const liveSessions = sessions.filter((session) => session.status === "COLLECTING" || session.status === "PROCESSING").length;
  const overdue = open.filter((item) => item.overdue).length;
  const pendingResults = matches.filter((match) => ["PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"].includes(match.status)).length;
  const inFlight = Object.values(records).filter((record) => stageOf(record) !== "COMPLETED" && !record.cancelled).length;
  const overduePayments = Object.values(records).filter((record) => record.obligations.some((item) => isOverdue(item))).length;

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

  const nav: NavItem[] = [
    { label: "Overview", to: "/coordinator", end: true, icon: LayoutDashboard },
    {
      label: "Verification",
      summary: {
        text: "Check who trades on Farmora: supplier identities, buyer businesses and each production area, longest waiting first.",
        stats: [
          { label: "Waiting", value: waiting.length, alert: waiting.length > 0 },
          { label: "In review by you", value: mine },
        ],
        action: { label: "Open the queue", to: "/coordinator/verification/profiles" },
      },
      pages: [
        { label: "Profiles", hint: "Supplier identities and buyer businesses", to: "/coordinator/verification/profiles", icon: UserCheck, count: profiles, match: ["/coordinator/verification/suppliers", "/coordinator/verification/buyers"] },
        { label: "Production areas", hint: "Each area checked on its own, with its PUC", to: "/coordinator/verification/areas", icon: MapPin, count: areas },
        { label: "In review by me", hint: "Requests you took and have not decided", to: "/coordinator/verification/profiles?status=mine", icon: ClipboardCheck, count: mine },
        { label: "Past the deadline", hint: "Open longer than the review rule allows", to: "/coordinator/verification/profiles?wait=overdue", icon: AlarmClock, count: overdue },
        { label: "Sent back to the party", hint: "Waiting for more information or papers", to: "/coordinator/verification/profiles?status=NEEDS_ADDITIONAL_INFORMATION", icon: Undo2 },
        { label: "Verified", hint: "Requests a coordinator verified", to: "/coordinator/verification/profiles?status=VERIFIED", icon: BadgeCheck },
      ],
    },
    {
      label: "Market",
      summary: {
        text: "Three order-matching sessions a day. Watch the book, the clearing prices and the results waiting for both sides.",
        stats: [
          { label: "Sessions running", value: liveSessions },
          { label: "Results to confirm", value: pendingResults, alert: pendingResults > 0 },
        ],
        action: { label: "Today's sessions", to: "/coordinator/sessions" },
      },
      pages: [
        { label: "Matching sessions", hint: "Today's three sessions and the order book", to: "/coordinator/sessions", icon: CalendarClock },
        { label: "Match results", hint: "Results and their confirmation deadline", to: "/coordinator/sessions#results", icon: ListChecks, count: pendingResults },
        { label: "Clearing prices", hint: "Prices the sessions cleared at, by zone", to: "/coordinator/sessions#prices", icon: ChartLine },
      ],
    },
    {
      label: "Fulfilment",
      summary: {
        text: "Every confirmed trade, from the term sheet and contract to transport, acceptance and payment.",
        stats: [
          { label: "In fulfilment", value: inFlight },
          { label: "Payments overdue", value: overduePayments, alert: overduePayments > 0 },
        ],
        action: { label: "All transactions", to: "/coordinator/transactions" },
      },
      pages: [
        { label: "Transactions", hint: "Every trade and the stage it is at", to: "/coordinator/transactions", icon: Handshake },
        { label: "Term sheets and contracts late", hint: "Past the review or signing time", to: "/coordinator/transactions?attention=sla", icon: FileClock },
        { label: "Payments overdue", hint: "A payment past its due date", to: "/coordinator/transactions?attention=overdue", icon: Banknote, count: overduePayments },
      ],
    },
    { label: "Cases", to: "/coordinator/cases", icon: TriangleAlert, count: openCases },
    { label: "Logistics", to: "/coordinator/logistics", icon: Truck },
  ];

  return (
    <div className="producer-home buyer-area co-area ws-scene" id="top" data-scene={sceneOf(location.pathname)}>
      <AreaTopBar area="coordinator" audience="COORDINATOR" roleLabel="Coordinator" nav={nav} menu={[]} notices={notices} />
      <AnnouncementBanner audience="COORDINATOR" />
      <Outlet />
      <PartyDrawer viewer={{ area: "coordinator" }} />
    </div>
  );
}

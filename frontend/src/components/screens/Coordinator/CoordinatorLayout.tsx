// The coordinator's area: verify suppliers, production areas and buyers (B0, B0-Buyer) and watch trading and
// operations. Same shell as the supplier and buyer areas: a menu bar with a panel per section.
import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AlarmClock, BadgeCheck, Banknote, CalendarClock, ChartLine, ClipboardCheck, FileClock, Handshake, House, ListChecks, MapPin, ShoppingBasket, TriangleAlert, Truck, Undo2, UserCheck } from "lucide-react";
import { AreaShell } from "@/components/workspace/AreaShell";
import type { NavItem } from "@/components/workspace/nav";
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
import { t } from "@/i18n";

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
    title: t("coordinator.navigation.verifyTitle", { title: item.title }),
    detail: SUBJECT_LABEL[item.subjectType],
    link: { label: t("common.view"), to: `/coordinator/verification/${PATH_OF[item.subjectType]}/${encodeURIComponent(item.subjectId)}` },
  }));

  const nav: NavItem[] = [
    { label: t("common.overview"), to: "/coordinator", end: true, icon: House },
    {
      label: t("common.verification"),
      icon: ClipboardCheck,
      summary: {
        stats: [
          { label: t("common.waiting"), value: waiting.length, alert: waiting.length > 0 },
          { label: t("coordinator.common.inReviewByYou"), value: mine },
        ],
        action: { label: t("coordinator.common.openTheQueue"), to: "/coordinator/verification/profiles" },
      },
      pages: [
        { label: t("coordinator.common.profiles"), hint: t("coordinator.navigation.supplierIdentitiesBuyerBusinesses"), to: "/coordinator/verification/profiles", icon: UserCheck, count: profiles, match: ["/coordinator/verification/suppliers", "/coordinator/verification/buyers"] },
        { label: t("common.productionAreas"), hint: t("coordinator.navigation.eachAreaCheckedOwnPuc"), to: "/coordinator/verification/areas", icon: MapPin, count: areas },
        { label: t("coordinator.common.inReviewByMe"), hint: t("coordinator.navigation.requestsTookNotDecided"), to: "/coordinator/verification/profiles?status=mine", icon: ClipboardCheck, count: mine },
        { label: t("coordinator.common.pastTheDeadline"), hint: t("coordinator.navigation.openLongerReviewRuleAllows"), to: "/coordinator/verification/profiles?wait=overdue", icon: AlarmClock, count: overdue },
        { label: t("coordinator.navigation.sentBackParty"), hint: t("coordinator.navigation.waitingMoreInformationPapers"), to: "/coordinator/verification/profiles?status=NEEDS_ADDITIONAL_INFORMATION", icon: Undo2 },
        { label: t("common.verified"), hint: t("coordinator.navigation.requestsACoordinatorVerified"), to: "/coordinator/verification/profiles?status=VERIFIED", icon: BadgeCheck },
      ],
    },
    {
      label: t("common.market"),
      icon: CalendarClock,
      summary: {
        stats: [
          { label: t("coordinator.navigation.sessionsRunning"), value: liveSessions },
          { label: t("common.resultsToConfirm"), value: pendingResults, alert: pendingResults > 0 },
        ],
        action: { label: t("coordinator.navigation.todaysSessions"), to: "/coordinator/sessions" },
      },
      pages: [
        { label: t("common.matchingSessions"), hint: t("coordinator.navigation.todaysThreeSessionsOrderBook"), to: "/coordinator/sessions", icon: CalendarClock },
        { label: t("common.matchResults"), hint: t("coordinator.navigation.resultsConfirmationDeadline"), to: "/coordinator/sessions#results", icon: ListChecks, count: pendingResults },
        { label: t("coordinator.common.clearingPrices"), hint: t("coordinator.navigation.pricesSessionsClearedZone"), to: "/coordinator/sessions#prices", icon: ChartLine },
      ],
    },
    {
      label: t("coordinator.navigation.fulfilment"),
      icon: ShoppingBasket,
      summary: {
        stats: [
          { label: t("coordinator.navigation.inFulfilment"), value: inFlight },
          { label: t("coordinator.navigation.paymentsOverdue"), value: overduePayments, alert: overduePayments > 0 },
        ],
        action: { label: t("common.allTransactions"), to: "/coordinator/transactions" },
      },
      pages: [
        { label: t("common.transactions"), hint: t("coordinator.navigation.everyTradeStage"), to: "/coordinator/transactions", icon: Handshake },
        { label: t("coordinator.navigation.termSheetsContractsLate"), hint: t("coordinator.navigation.pastReviewSigningTime"), to: "/coordinator/transactions?attention=sla", icon: FileClock },
        { label: t("coordinator.navigation.paymentsOverdue"), hint: t("coordinator.navigation.paymentPastDueDate"), to: "/coordinator/transactions?attention=overdue", icon: Banknote, count: overduePayments },
      ],
    },
    { label: t("coordinator.common.cases"), to: "/coordinator/cases", icon: TriangleAlert, count: openCases },
    { label: t("common.logistics"), to: "/coordinator/logistics", icon: Truck },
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

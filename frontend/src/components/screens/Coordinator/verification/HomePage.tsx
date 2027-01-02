// COO-01, the coordinator's home page: the apps in the order of the work, then orders, waiting profiles, carriers and
// today's sessions. Profiles come from the server; orders, sessions and carriers still live in this browser.
import type { ReactNode } from "react";
import { BookOpen, CalendarClock, ClipboardCheck, Handshake, ReceiptText, Truck } from "lucide-react";
import { Bars, DashCard, DashEmpty, DashHero, DashPage, SplitBars, StageColumns } from "@/components/dashboard/Dashboard";
import { CellPair, DataTable } from "@/components/farmora/data-table";
import { ListSkeleton, LoadError } from "@/components/farmora/display";
import { JourneyNav, type JourneySegment } from "@/components/farmora/journey-nav";
import { useNow } from "@/components/orders/useNow";
import { isLate, ordersByStep, sessionLines } from "@/lib/coordinator/home";
import { waitingBands, waits } from "@/lib/coordinator/queue";
import { formatKg, formatNumber } from "@/lib/format";
import { useFulfilmentState } from "@/lib/fulfilmentStore";
import { getKeycloakIdentity, getKeycloakUsername } from "@/lib/keycloak";
import { useLogisticsPartners } from "@/lib/logisticsDirectory";
import { useSite } from "@/lib/site";
import { ZONES } from "../../Buyer/model/catalog";
import { useBuyerData } from "../../Buyer/model/store";
import { formatTime, MINUTE, slotsOn, vnDate } from "../../Buyer/model/time";
import { useSupplierData } from "../../Supplier/model/store";
import { refreshQueue, useQueue } from "./openQueue";
import { t, translated } from "@/i18n";

const QUEUE = "/coordinator/verification";
const ORDERS = "/coordinator/transactions";

const STEP_LABEL: Record<string, string> = translated(() => ({
  terms: t("coordinator.home.stepTerms"),
  contract: t("common.contract"),
  transport: t("common.transportation"),
  acceptance: t("common.acceptance"),
  payment: t("coordinator.home.stepPayment"),
}));

const apps = (waiting: number, late: number, openCases: number): JourneySegment[] => [
  {
    kind: "line",
    apps: [
      { icon: ClipboardCheck, name: t("coordinator.queue.title"), to: QUEUE, count: waiting },
      { icon: CalendarClock, name: t("coordinator.navigation.sessions"), to: "/coordinator/sessions" },
      { icon: ReceiptText, name: t("coordinator.navigation.orders"), to: ORDERS, count: late },
      { icon: Handshake, name: t("coordinator.navigation.cases"), to: "/coordinator/cases", count: openCases },
    ],
  },
  {
    kind: "lookup",
    apps: [
      { icon: Truck, name: t("coordinator.navigation.carriers"), to: "/coordinator/logistics" },
      { icon: BookOpen, name: t("coordinator.navigation.rules"), to: "/guide" },
    ],
  },
];

const OPEN_ORDER = ["OPEN", "PARTIALLY_FILLED"];
const STATE_LABEL = translated(() => ({
  open: t("buyer.common.takingOrders"),
  closed: t("coordinator.home.sessionClosed"),
  matched: t("coordinator.home.sessionMatched"),
  none: t("coordinator.home.sessionNoResult"),
}));

export function CoordinatorHome() {
  const queue = useQueue();
  const { records, cases } = useFulfilmentState();
  const carriers = useLogisticsPartners().filter((partner) => partner.active);
  const buyer = useBuyerData();
  const supplier = useSupplierData();
  const now = useNow(MINUTE);
  const hours = useSite().rules.find((rule) => (rule.key as string) === "verificationTargetHours")?.value ?? 48;

  const orders = Object.values(records);
  const waiting = (queue.items ?? []).filter(waits);
  const bands = waitingBands(waiting);
  const sessions = sessionLines(
    slotsOn(vnDate(now)),
    buyer.sessions,
    [
      ...buyer.buyOrders.filter((order) => OPEN_ORDER.includes(order.status)).map((order) => ({ side: "BUY" as const, at: order.priorityTime })),
      ...supplier.sellOrders.filter((order) => OPEN_ORDER.includes(order.status)).map((order) => ({ side: "SELL" as const, at: order.priorityTime })),
      ...buyer.book.filter((order) => order.remaining > 0).map((order) => ({ side: order.side, at: order.priorityTime })),
    ],
    now,
  );
  const note = ({ state, cutoff, scheduled }: (typeof sessions)[number]) =>
    state === "closed" ? t("coordinator.home.matchesIn", { minutes: Math.max(1, Math.ceil((scheduled - now) / MINUTE)) }) : t("coordinator.home.closesAt", { time: formatTime(cutoff) });
  const count = (value: number | null): ReactNode => <span className="tabular">{value === null ? "–" : formatNumber(value)}</span>;

  return (
    <DashPage>
      <DashHero name={getKeycloakIdentity().name || getKeycloakUsername() || t("common.coordinator")} />
      <JourneyNav segments={apps(waiting.length, orders.filter((record) => isLate(record, now)).length, cases.filter((item) => item.status === "OPEN").length)} />

      <div className="db-grid">
        <DashCard title={t("coordinator.home.ordersTitle")} action={{ label: t("coordinator.navigation.orders"), to: ORDERS }} span={7}>
          <StageColumns
            legend={[t("coordinator.home.onTime"), t("coordinator.home.late")]}
            colours={["db-s2", "db-s3"]}
            columns={ordersByStep(orders, now).map(({ key, parts }) => ({ key, label: STEP_LABEL[key], parts }))}
          />
        </DashCard>

        <DashCard title={t("coordinator.home.waitingTitle")} action={{ label: t("coordinator.home.queue"), to: QUEUE }} span={5}>
          {queue.items ? (
            waiting.length === 0 ? (
              <DashEmpty>{t("coordinator.home.nothingWaits")}</DashEmpty>
            ) : (
              <SplitBars
                legend={[t("coordinator.queue.suppliers"), t("coordinator.queue.buyers")]}
                colours={["db-s1", "db-s2"]}
                rows={[
                  { key: "day", label: t("coordinator.home.underADay"), parts: bands.day },
                  { key: "late", label: t("coordinator.home.overADay", { hours }), parts: bands.late },
                  { key: "overdue", label: t("coordinator.home.pastDeadline", { hours }), parts: bands.overdue },
                ].map((row) => ({ ...row, text: t("coordinator.home.profiles", { count: row.parts[0] + row.parts[1] }), to: `${QUEUE}?status=PENDING_VERIFICATION${row.parts[0] === 0 && row.parts[1] > 0 ? "&role=BUYER" : ""}` }))}
              />
            )
          ) : queue.problem ? (
            <LoadError onRetry={() => void refreshQueue()} />
          ) : (
            <ListSkeleton />
          )}
        </DashCard>

        <DashCard title={t("coordinator.home.carriersTitle")} action={{ label: t("coordinator.home.directory"), to: "/coordinator/logistics" }} span={5}>
          <Bars
            unit={t("coordinator.home.activeCarriers")}
            rows={ZONES.map((zone) => ({ label: zone.label, value: carriers.filter((partner) => partner.serviceZones.includes(zone.code)).length, to: `/coordinator/logistics?zone=${zone.code}&active=yes` })).sort((a, b) => b.value - a.value)}
          />
        </DashCard>

        <DashCard title={t("coordinator.home.sessionsTitle")} action={{ label: t("coordinator.navigation.sessions"), to: "/coordinator/sessions" }} span={7}>
          <DataTable
            bare
            caption={t("coordinator.home.sessionsTitle")}
            rows={sessions}
            rowKey={(row) => row.code}
            columns={[
              { key: "time", header: t("coordinator.operations.session"), mobile: "title", cell: (row) => <span className="tabular font-semibold">{formatTime(row.scheduled)}</span> },
              { key: "state", header: t("common.status"), cell: (row) => <CellPair main={STATE_LABEL[row.state]} sub={note(row)} /> },
              { key: "buy", header: t("common.buyOrders"), align: "right", cell: (row) => count(row.buy) },
              { key: "sell", header: t("supplier.common.sellOrders"), align: "right", cell: (row) => count(row.sell) },
              { key: "matched", header: t("coordinator.home.matched"), align: "right", cell: (row) => <span className="tabular">{row.matchedKg === null ? "–" : formatKg(row.matchedKg)}</span> },
            ]}
          />
        </DashCard>
      </div>
    </DashPage>
  );
}

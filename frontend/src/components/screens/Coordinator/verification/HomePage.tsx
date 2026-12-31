// The coordinator's dashboard: every queue and operation at a glance, in a grid of cards. Figures link to
// the list they come from, already filtered. Charts are plain HTML: one colour per series in a fixed order
// (blue, orange, aqua) and one hue for magnitudes; every mark carries a tooltip and its value as text.
import { Link } from "react-router-dom";
import {
  AlarmClock,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  ClipboardCheck,
  Clock,
  Handshake,
  MapPin,
  MessageSquareWarning,
  ShieldX,
  TriangleAlert,
  Truck,
  UserCheck,
} from "lucide-react";
import { StatusPill } from "@/components/verification/VerificationKit";
import { coordinatorApi, PATH_OF, useResource } from "@/lib/verification/api";
import { formatWait, SUBJECT_LABEL } from "@/lib/verification/labels";
import type { QueueItem, Status, SubjectType } from "@/lib/verification/types";
import { getKeycloakIdentity, getKeycloakSubject, getKeycloakUsername } from "@/lib/keycloak";
import { CASE_KIND_LABEL, stageOf, STAGES, useFulfilmentState } from "@/lib/fulfilmentStore";
import { useLogisticsPartners } from "@/lib/logisticsDirectory";
import { Bars, DashCard, DashEmpty, DashHero, DashPage, Kpi, KpiRow } from "@/components/dashboard/Dashboard";
import { useBuyerData } from "../../Buyer/model/store";
import { SESSION_LABEL, SESSION_TYPE_LABEL, ZONES, zoneLabel } from "../../Buyer/model/catalog";
import { formatDateTime, formatTime, slotsOn, todayIso } from "../../Buyer/model/time";
import { kg, perKg } from "../../Buyer/ui/format";
import { kindLabel } from "./queueGroups";
import { dataLabel, t } from "@/i18n";

const ALL: Status[] = ["PENDING_VERIFICATION", "UNDER_REVIEW", "NEEDS_ADDITIONAL_INFORMATION", "VERIFIED", "REJECTED"];
const OPEN = (status: Status) => status === "PENDING_VERIFICATION" || status === "UNDER_REVIEW";
const reviewPath = (item: QueueItem) => `/coordinator/verification/${PATH_OF[item.subjectType]}/${encodeURIComponent(item.subjectId)}`;
const queuePath = (type: SubjectType) => (type === "PRODUCTION_AREA" ? "/coordinator/verification/areas" : "/coordinator/verification/profiles");

/** Verification pipeline: one stacked bar per party, split by review state. */
const PIPE = [
  { status: "PENDING_VERIFICATION" as Status, label: t("common.waiting"), slot: 1 },
  { status: "UNDER_REVIEW" as Status, label: t("common.inReview"), slot: 2 },
  { status: "NEEDS_ADDITIONAL_INFORMATION" as Status, label: t("common.actionNeeded"), slot: 3 },
];

function Pipeline({ items }: { items: QueueItem[] }) {
  const parties: SubjectType[] = ["SUPPLIER_IDENTITY", "BUYER", "PRODUCTION_AREA"];
  const rows = parties.map((type) => {
    const mine = items.filter((item) => item.subjectType === type);
    return { type, parts: PIPE.map((part) => ({ ...part, count: mine.filter((item) => item.status === part.status).length })) };
  });
  const max = Math.max(1, ...rows.map((row) => row.parts.reduce((sum, part) => sum + part.count, 0)));
  return (
    <>
      <ul className="db-legend" aria-label={t("coordinator.home.legend")}>
        {PIPE.map((part) => (
          <li key={part.status}>
            <span className={`db-swatch db-s${part.slot}`} /> {part.label}
          </li>
        ))}
      </ul>
      <ul className="db-stack">
        {rows.map((row) => {
          const total = row.parts.reduce((sum, part) => sum + part.count, 0);
          return (
            <li key={row.type}>
              <Link to={queuePath(row.type)} className="db-stack-name">
                {SUBJECT_LABEL[row.type]}
              </Link>
              <span className="db-stack-track">
                <span className="db-stack-bar" style={{ width: `${(total / max) * 100}%` }}>
                  {row.parts
                    .filter((part) => part.count > 0)
                    .map((part) => (
                      <span key={part.status} className={`db-seg db-s${part.slot}`} style={{ flexGrow: part.count }} title={`${SUBJECT_LABEL[row.type]} · ${part.label}: ${part.count}`} />
                    ))}
                </span>
              </span>
              <span className="db-stack-total">{total}</span>
            </li>
          );
        })}
      </ul>
      <table className="db-sr">
        <caption>{t("coordinator.home.verificationRequestsPartyState")}</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={row.type}>
              <th>{SUBJECT_LABEL[row.type]}</th>
              {row.parts.map((part) => (
                <td key={part.status}>
                  {part.label}: {part.count}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** How long the open requests have waited: one column per age band, one hue. */
const AGES = [
  { label: t("coordinator.home.under1Day"), max: 24, filter: "day" },
  { label: t("coordinator.home.days1To7"), max: 168, filter: "week" },
  { label: t("coordinator.home.days7To30"), max: 720, filter: "month" },
  { label: t("coordinator.home.over30Days"), max: Infinity, filter: "older" },
];

function WaitingChart({ items }: { items: QueueItem[] }) {
  const bands = AGES.map((band, index) => {
    const min = index === 0 ? 0 : AGES[index - 1].max;
    return { ...band, count: items.filter((item) => item.waitingHours >= min && item.waitingHours < band.max).length };
  });
  const max = Math.max(1, ...bands.map((band) => band.count));
  return (
    <div className="db-cols" role="list">
      {bands.map((band) => (
        <Link key={band.label} role="listitem" to={`/coordinator/verification/profiles?wait=${band.filter}`} className="db-col" title={t("coordinator.home.openRequests", { label: band.label, count: band.count })}>
          <span className="db-col-value">{band.count}</span>
          <span className="db-col-track">
            <span className="db-col-bar" style={{ height: `${(band.count / max) * 100}%` }} />
          </span>
          <span className="db-col-label">{band.label}</span>
        </Link>
      ))}
    </div>
  );
}

export function CoordinatorHome() {
  const me = getKeycloakSubject();
  const fullName = getKeycloakIdentity().name || getKeycloakUsername();
  const name = fullName ? fullName.split(" ").at(-1)! : t("common.coordinator");
  const queue = useResource(() => coordinatorApi.queue({ status: ALL }), []);
  const items = queue.data ?? [];
  const { records, cases } = useFulfilmentState();
  const partners = useLogisticsPartners();
  const buyer = useBuyerData();

  const open = items.filter((item) => OPEN(item.status));
  const waiting = open.filter((item) => item.status === "PENDING_VERIFICATION");
  const mine = open.filter((item) => item.status === "UNDER_REVIEW" && item.assignedCoordinatorId === me);
  const overdue = open.filter((item) => item.overdue);
  const actionNeeded = items.filter((item) => item.status === "NEEDS_ADDITIONAL_INFORMATION");
  const verified = items.filter((item) => item.status === "VERIFIED");
  const rejected = items.filter((item) => item.status === "REJECTED");
  const decided = verified.length + rejected.length;
  const openCases = cases.filter((item) => item.status === "OPEN");
  const trades = Object.values(records);
  const inFlight = trades.filter((record) => stageOf(record) !== "COMPLETED" && !record.cancelled);
  const next = [...mine, ...[...waiting].sort((a, b) => b.waitingHours - a.waitingHours)].slice(0, 6);
  const slots = slotsOn(todayIso());
  const latestPrices = [...buyer.prices].sort((a, b) => b.at - a.at).slice(0, 4);
  const activePartners = partners.filter((partner) => partner.active);

  return (
    <DashPage>
      <DashHero
        name={name}
        summary={t("coordinator.home.reviewWaitingCoordinatorOpen", { mine: mine.length, waiting: waiting.length, openCases: openCases.length, cases: openCases.length === 1 ? "case" : "cases" })}
        actions={[
          { label: t("coordinator.home.reviewProfiles"), to: "/coordinator/verification/profiles", icon: UserCheck },
          { label: t("common.productionAreas"), to: "/coordinator/verification/areas", icon: MapPin },
          { label: t("coordinator.common.cases"), to: "/coordinator/cases", icon: TriangleAlert },
        ]}
      />

      <KpiRow>
        <Kpi icon={UserCheck} value={waiting.filter((item) => item.subjectType !== "PRODUCTION_AREA").length} label={t("coordinator.home.profilesWaiting")} sub={t("coordinator.home.openInTotal", { open: open.filter((item) => item.subjectType !== "PRODUCTION_AREA").length })} to="/coordinator/verification/profiles?status=PENDING_VERIFICATION" />
        <Kpi icon={MapPin} value={waiting.filter((item) => item.subjectType === "PRODUCTION_AREA").length} label={t("coordinator.home.areasWaiting")} sub={t("coordinator.home.openInTotal", { open: open.filter((item) => item.subjectType === "PRODUCTION_AREA").length })} to="/coordinator/verification/areas?status=PENDING_VERIFICATION" />
        <Kpi icon={ClipboardCheck} value={mine.length} label={t("coordinator.common.inReviewByYou")} sub={t("coordinator.home.requestsYouTook")} to="/coordinator/verification/profiles?status=mine" />
        <Kpi icon={AlarmClock} todo value={overdue.length} label={t("coordinator.common.pastTheDeadline")} sub={t("coordinator.home.openLongerReviewRule")} to="/coordinator/verification/profiles?wait=overdue" />
        <Kpi icon={MessageSquareWarning} value={openCases.length} label={t("coordinator.home.openCases")} sub={t("coordinator.home.casesResolved", { cases: cases.length - openCases.length })} to="/coordinator/cases" />
        <Kpi icon={Handshake} value={inFlight.length} label={t("coordinator.home.tradesInFulfilment")} sub={t("coordinator.home.tradesInTotal", { trades: trades.length })} to="/coordinator/transactions" />
      </KpiRow>

      <div className="db-grid">
        <DashCard title={t("coordinator.home.verificationPipeline")} icon={ClipboardCheck} action={{ label: t("coordinator.home.allProfiles"), to: "/coordinator/verification/profiles?status=" }} span={7}>
          {queue.loading && !queue.data ? <p className="db-muted">{t("common.loading")}</p> : <Pipeline items={items} />}
        </DashCard>

        <DashCard title={t("coordinator.home.howLongRequestsWait")} icon={Clock} span={5}>
          <WaitingChart items={open} />
        </DashCard>

        <DashCard title={t("coordinator.home.upNext")} icon={ArrowRight} action={{ label: t("coordinator.common.openTheQueue"), to: "/coordinator/verification/profiles" }} span={7}>
          {next.length === 0 ? (
            <DashEmpty>{t("coordinator.home.nothingWaits")}</DashEmpty>
          ) : (
            <ul className="db-list">
              {next.map((item) => (
                <li key={`${item.subjectType}-${item.subjectId}`}>
                  <Link to={reviewPath(item)}>
                    <span className={`db-dot db-dot--${item.subjectType === "BUYER" ? "blue" : item.subjectType === "PRODUCTION_AREA" ? "teal" : "green"}`} aria-hidden="true" />
                    <span className="db-list-text">
                      <strong>{item.title}</strong>
                      <small>
                        {SUBJECT_LABEL[item.subjectType]} · {kindLabel(item)}
                      </small>
                    </span>
                    <span className={item.overdue ? "db-wait is-late" : "db-wait"}>
                      <Clock size={13} aria-hidden="true" /> {formatWait(item.waitingHours)}
                    </span>
                    <StatusPill status={item.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </DashCard>

        <DashCard title={t("coordinator.home.decisions")} icon={BadgeCheck} span={5}>
          <div className="db-outcomes">
            <Link to="/coordinator/verification/profiles?status=VERIFIED" className="db-outcome db-outcome--good">
              <BadgeCheck size={20} aria-hidden="true" />
              <strong>{verified.length}</strong>
              <span>{t("common.verified")}</span>
            </Link>
            <Link to="/coordinator/verification/profiles?status=NEEDS_ADDITIONAL_INFORMATION" className="db-outcome db-outcome--warn">
              <AlarmClock size={20} aria-hidden="true" />
              <strong>{actionNeeded.length}</strong>
              <span>{t("coordinator.home.sentBack")}</span>
            </Link>
            <Link to="/coordinator/verification/profiles?status=REJECTED" className="db-outcome db-outcome--bad">
              <ShieldX size={20} aria-hidden="true" />
              <strong>{rejected.length}</strong>
              <span>{t("common.rejected")}</span>
            </Link>
          </div>
          <p className="db-muted">{decided ? t("coordinator.home.requestsDecidedFarWereVerified", { verified: Math.round((verified.length / decided) * 100) }) : t("coordinator.home.noDecisionsYet")}</p>
        </DashCard>

        <DashCard title={t("coordinator.home.tradesByStage")} icon={Handshake} action={{ label: t("common.transactions"), to: "/coordinator/transactions" }} span={7}>
          <Bars unit={t("coordinator.home.trades")} rows={STAGES.map((stage) => ({ label: stage.label, value: trades.filter((record) => stageOf(record) === stage.id).length, to: `/coordinator/transactions?stage=${stage.id}` }))} />
        </DashCard>

        <DashCard title={t("coordinator.home.todaysMatchingSessions")} icon={CalendarClock} action={{ label: t("coordinator.home.sessions"), to: "/coordinator/sessions" }} span={5}>
          <ol className="db-slots">
            {slots.map((slot) => {
              const ran = buyer.sessions.find((item) => item.code === slot.code);
              return (
                <li key={slot.code} className={ran ? "is-done" : undefined}>
                  <strong>{formatTime(slot.scheduled)}</strong>
                  <span>{SESSION_TYPE_LABEL[slot.type]}</span>
                  <small>{ran ? SESSION_LABEL[ran.status] : t("common.cutOff", { cutoff: formatTime(slot.cutoff) })}</small>
                </li>
              );
            })}
          </ol>
          {latestPrices.length > 0 && (
            <ul className="db-prices">
              {latestPrices.map((item, index) => (
                <li key={`${item.sessionCode}-${index}`}>
                  <span>
                    {dataLabel(item.crop)}
                    {item.variety ? ` ${dataLabel(item.variety)}` : ""} <small>· {zoneLabel(item.zone)}</small>
                  </span>
                  <strong>{perKg(item.price)}</strong>
                  <small>{kg(item.volume)}</small>
                </li>
              ))}
            </ul>
          )}
        </DashCard>

        <DashCard title={t("coordinator.home.openCases")} icon={TriangleAlert} action={{ label: t("coordinator.home.allCases"), to: "/coordinator/cases" }} span={6}>
          {openCases.length === 0 ? (
            <DashEmpty>{t("coordinator.home.noCaseNeedsYou")}</DashEmpty>
          ) : (
            <ul className="db-list">
              {openCases.slice(0, 5).map((item) => (
                <li key={item.id}>
                  <Link to={`/coordinator/cases?open=${item.id}`}>
                    <span className="db-dot db-dot--rose" aria-hidden="true" />
                    <span className="db-list-text">
                      <strong>{item.title}</strong>
                      <small>
                        {CASE_KIND_LABEL[item.kind]} · {item.txCode}
                      </small>
                    </span>
                    <span className="db-wait">{formatDateTime(item.at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </DashCard>

        <DashCard title={t("coordinator.home.carrierCoverageByZone")} icon={Truck} action={{ label: t("coordinator.home.directory"), to: "/coordinator/logistics" }} span={6}>
          <Bars unit={t("coordinator.home.activeCarriers")} rows={ZONES.map((zone) => ({ label: zone.label, value: activePartners.filter((partner) => partner.serviceZones.includes(zone.code)).length, to: `/coordinator/logistics?zone=${zone.code}&active=yes` }))} />
        </DashCard>
      </div>
    </DashPage>
  );
}

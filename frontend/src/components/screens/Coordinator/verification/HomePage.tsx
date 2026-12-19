// The coordinator's dashboard: every queue and operation at a glance, in a grid of cards. Figures link to
// the list they come from, already filtered. Charts are plain HTML: one colour per series in a fixed order
// (blue, orange, aqua) and one hue for magnitudes; every mark carries a tooltip and its value as text.
import { Link } from "react-router-dom";
import {
  AlarmClock,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Handshake,
  MapPin,
  MessageSquareWarning,
  ShieldX,
  TriangleAlert,
  Truck,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import { StatusPill } from "@/components/verification/VerificationKit";
import { coordinatorApi, PATH_OF, useResource } from "@/lib/verification/api";
import { formatWait, SUBJECT_LABEL } from "@/lib/verification/labels";
import type { QueueItem, Status, SubjectType } from "@/lib/verification/types";
import { getKeycloakIdentity, getKeycloakSubject, getKeycloakUsername } from "@/lib/keycloak";
import { CASE_KIND_LABEL, stageOf, STAGES, useFulfilmentState } from "@/lib/fulfilmentStore";
import { useLogisticsPartners } from "@/lib/logisticsDirectory";
import { greeting } from "@/lib/format";
import { useBuyerData } from "../../Buyer/model/store";
import { SESSION_LABEL, SESSION_TYPE_LABEL, ZONES, zoneLabel } from "../../Buyer/model/catalog";
import { formatDateTime, formatTime, slotsOn, todayIso } from "../../Buyer/model/time";
import { kg, perKg } from "../../Buyer/ui/format";
import { kindLabel } from "./queueGroups";
import "./dashboard.css";

const ALL: Status[] = ["PENDING_VERIFICATION", "UNDER_REVIEW", "NEEDS_ADDITIONAL_INFORMATION", "VERIFIED", "REJECTED"];
const OPEN = (status: Status) => status === "PENDING_VERIFICATION" || status === "UNDER_REVIEW";
const reviewPath = (item: QueueItem) => `/coordinator/verification/${PATH_OF[item.subjectType]}/${encodeURIComponent(item.subjectId)}`;
const queuePath = (type: SubjectType) => (type === "PRODUCTION_AREA" ? "/coordinator/verification/areas" : "/coordinator/verification/profiles");

type Tone = "blue" | "teal" | "violet" | "orange" | "rose" | "green";

function Kpi({ icon: Icon, tone, value, label, sub, to }: { icon: LucideIcon; tone: Tone; value: number | string; label: string; sub: string; to: string }) {
  return (
    <Link to={to} className={`db-kpi db-kpi--${tone}`}>
      <span className="db-kpi-icon" aria-hidden="true">
        <Icon size={18} />
      </span>
      <strong>{value}</strong>
      <span className="db-kpi-label">{label}</span>
      <small>{sub}</small>
    </Link>
  );
}

function Card({ title, icon: Icon, action, className, children }: { title: string; icon: LucideIcon; action?: { label: string; to: string }; className?: string; children: React.ReactNode }) {
  return (
    <section className={`db-card ${className ?? ""}`}>
      <header className="db-card-head">
        <h2>
          <Icon size={17} aria-hidden="true" /> {title}
        </h2>
        {action && (
          <Link to={action.to} className="db-card-link">
            {action.label} <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

/** Verification pipeline: one stacked bar per party, split by review state. */
const PIPE = [
  { status: "PENDING_VERIFICATION" as Status, label: "Waiting", slot: 1 },
  { status: "UNDER_REVIEW" as Status, label: "In review", slot: 2 },
  { status: "NEEDS_ADDITIONAL_INFORMATION" as Status, label: "Action needed", slot: 3 },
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
      <ul className="db-legend" aria-label="Legend">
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
        <caption>Verification requests by party and state</caption>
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
  { label: "< 1 day", max: 24, filter: "day" },
  { label: "1–7 days", max: 168, filter: "week" },
  { label: "7–30 days", max: 720, filter: "month" },
  { label: "> 30 days", max: Infinity, filter: "older" },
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
        <Link key={band.label} role="listitem" to={`/coordinator/verification/profiles?wait=${band.filter}`} className="db-col" title={`${band.label}: ${band.count} open requests`}>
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

/** A labelled horizontal bar per row, one hue (magnitude). */
function Bars({ rows, unit }: { rows: { label: string; value: number; to?: string }[]; unit: string }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ul className="db-bars">
      {rows.map((row) => {
        const inner = (
          <>
            <span className="db-bar-name">{row.label}</span>
            <span className="db-bar-track">
              <span className="db-bar" style={{ width: `${(row.value / max) * 100}%` }} title={`${row.label}: ${row.value} ${unit}`} />
            </span>
            <span className="db-bar-value">{row.value}</span>
          </>
        );
        return <li key={row.label}>{row.to ? <Link to={row.to}>{inner}</Link> : <div>{inner}</div>}</li>;
      })}
    </ul>
  );
}

export function CoordinatorHome() {
  const me = getKeycloakSubject();
  const name = getKeycloakIdentity().name || getKeycloakUsername() || "Coordinator";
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
    <main className="ph-main db-page">
      <section className="db-hero">
        <div>
          <p>{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
          <h1>
            {greeting()}, {name.split(" ").at(-1)}
          </h1>
          <span>
            {mine.length} in review by you · {waiting.length} waiting for a coordinator · {openCases.length} open {openCases.length === 1 ? "case" : "cases"}
          </span>
        </div>
        <div className="db-hero-actions">
          <Link to="/coordinator/verification/profiles" className="db-btn db-btn--lime">
            <UserCheck size={16} /> Review profiles
          </Link>
          <Link to="/coordinator/verification/areas" className="db-btn">
            <MapPin size={16} /> Production areas
          </Link>
          <Link to="/coordinator/cases" className="db-btn">
            <TriangleAlert size={16} /> Cases
          </Link>
        </div>
      </section>

      <section className="db-kpis">
        <Kpi icon={UserCheck} tone="blue" value={waiting.filter((item) => item.subjectType !== "PRODUCTION_AREA").length} label="Profiles waiting" sub={`${open.filter((item) => item.subjectType !== "PRODUCTION_AREA").length} open in total`} to="/coordinator/verification/profiles?status=PENDING_VERIFICATION" />
        <Kpi icon={MapPin} tone="teal" value={waiting.filter((item) => item.subjectType === "PRODUCTION_AREA").length} label="Areas waiting" sub={`${open.filter((item) => item.subjectType === "PRODUCTION_AREA").length} open in total`} to="/coordinator/verification/areas?status=PENDING_VERIFICATION" />
        <Kpi icon={ClipboardCheck} tone="violet" value={mine.length} label="In review by you" sub="Requests you took" to="/coordinator/verification/profiles?status=mine" />
        <Kpi icon={AlarmClock} tone="orange" value={overdue.length} label="Past the deadline" sub="Open longer than the review rule" to="/coordinator/verification/profiles?wait=overdue" />
        <Kpi icon={MessageSquareWarning} tone="rose" value={openCases.length} label="Open cases" sub={`${cases.length - openCases.length} resolved`} to="/coordinator/cases" />
        <Kpi icon={Handshake} tone="green" value={inFlight.length} label="Trades in fulfilment" sub={`${trades.length} trades in total`} to="/coordinator/transactions" />
      </section>

      <div className="db-grid">
        <Card title="Verification pipeline" icon={ClipboardCheck} action={{ label: "All profiles", to: "/coordinator/verification/profiles?status=" }} className="db-span-7 db-photo-people">
          {queue.loading && !queue.data ? <p className="db-muted">Loading…</p> : <Pipeline items={items} />}
        </Card>

        <Card title="How long requests wait" icon={Clock} className="db-span-5 db-photo-fields">
          <WaitingChart items={open} />
        </Card>

        <Card title="Up next" icon={ArrowRight} action={{ label: "Open the queue", to: "/coordinator/verification/profiles" }} className="db-span-7 db-photo-harvest">
          {next.length === 0 ? (
            <p className="db-empty">
              <CheckCircle2 size={16} aria-hidden="true" /> Nothing waits.
            </p>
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
        </Card>

        <Card title="Decisions" icon={BadgeCheck} className="db-span-5 db-photo-greens">
          <div className="db-outcomes">
            <Link to="/coordinator/verification/profiles?status=VERIFIED" className="db-outcome db-outcome--good">
              <BadgeCheck size={20} aria-hidden="true" />
              <strong>{verified.length}</strong>
              <span>Verified</span>
            </Link>
            <Link to="/coordinator/verification/profiles?status=NEEDS_ADDITIONAL_INFORMATION" className="db-outcome db-outcome--warn">
              <AlarmClock size={20} aria-hidden="true" />
              <strong>{actionNeeded.length}</strong>
              <span>Sent back</span>
            </Link>
            <Link to="/coordinator/verification/profiles?status=REJECTED" className="db-outcome db-outcome--bad">
              <ShieldX size={20} aria-hidden="true" />
              <strong>{rejected.length}</strong>
              <span>Rejected</span>
            </Link>
          </div>
          <p className="db-muted">{decided ? `${Math.round((verified.length / decided) * 100)}% of the requests decided so far were verified.` : "No decisions yet."}</p>
        </Card>

        <Card title="Trades by stage" icon={Handshake} action={{ label: "Transactions", to: "/coordinator/transactions" }} className="db-span-7 db-photo-port">
          <Bars unit="trades" rows={STAGES.map((stage) => ({ label: stage.label, value: trades.filter((record) => stageOf(record) === stage.id).length, to: `/coordinator/transactions?stage=${stage.id}` }))} />
        </Card>

        <Card title="Today's matching sessions" icon={CalendarClock} action={{ label: "Sessions", to: "/coordinator/sessions" }} className="db-span-5 db-photo-market">
          <ol className="db-slots">
            {slots.map((slot) => {
              const ran = buyer.sessions.find((item) => item.code === slot.code);
              return (
                <li key={slot.code} className={ran ? "is-done" : undefined}>
                  <strong>{formatTime(slot.scheduled)}</strong>
                  <span>{SESSION_TYPE_LABEL[slot.type]}</span>
                  <small>{ran ? SESSION_LABEL[ran.status] : `Cut-off ${formatTime(slot.cutoff)}`}</small>
                </li>
              );
            })}
          </ol>
          {latestPrices.length > 0 && (
            <ul className="db-prices">
              {latestPrices.map((item, index) => (
                <li key={`${item.sessionCode}-${index}`}>
                  <span>
                    {item.crop}
                    {item.variety ? ` ${item.variety}` : ""} <small>· {zoneLabel(item.zone)}</small>
                  </span>
                  <strong>{perKg(item.price)}</strong>
                  <small>{kg(item.volume)}</small>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Open cases" icon={TriangleAlert} action={{ label: "All cases", to: "/coordinator/cases" }} className="db-span-6 db-photo-produce">
          {openCases.length === 0 ? (
            <p className="db-empty">
              <CheckCircle2 size={16} aria-hidden="true" /> No case needs you.
            </p>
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
        </Card>

        <Card title="Carrier coverage by zone" icon={Truck} action={{ label: "Directory", to: "/coordinator/logistics" }} className="db-span-6 db-photo-transport">
          <Bars unit="active carriers" rows={ZONES.map((zone) => ({ label: zone.label, value: activePartners.filter((partner) => partner.serviceZones.includes(zone.code)).length, to: `/coordinator/logistics?zone=${zone.code}&active=yes` }))} />
        </Card>
      </div>
    </main>
  );
}

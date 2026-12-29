// B0 / B0-Buyer: the coordinator's review queues. Profiles (supplier identities and buyer businesses) and
// production areas are verified differently, so each has its own page; both use the common table and the
// filter modal (status, type, category, assignee, waiting time, submission date, text).
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { MapPin, RefreshCw, UserCheck } from "lucide-react";
import { PageHead, Pill } from "../../Buyer/ui/parts";
import { LoadFailed, StatusPill } from "@/components/verification/VerificationKit";
import { DataTable, Cell, type Column } from "@/components/datagrid/DataTable";
import { FilterButton, FilterChips } from "@/components/datagrid/FilterModal";
import { fromKey, inDateRange, matchesText, toKey, useUrlFilters, type FilterDef, type Option } from "@/components/datagrid/filters";
import { coordinatorApi, PATH_OF, useResource } from "@/lib/verification/api";
import { formatDay, formatWait, STATUS_LABEL } from "@/lib/verification/labels";
import type { QueueItem, Status, SubjectType } from "@/lib/verification/types";
import { getKeycloakSubject } from "@/lib/keycloak";
import { inGroup, kindLabel, type QueueGroup } from "./queueGroups";

const ALL_STATUSES: Status[] = ["PENDING_VERIFICATION", "UNDER_REVIEW", "NEEDS_ADDITIONAL_INFORMATION", "VERIFIED", "REJECTED"];

/** The status list: the review states one by one, plus the two views a coordinator uses most. */
const STATUS_OPTIONS: Option[] = [
  { value: "open", label: "To review (waiting or in review)" },
  { value: "PENDING_VERIFICATION", label: "Waiting for a coordinator" },
  { value: "UNDER_REVIEW", label: "In review (any coordinator)" },
  { value: "mine", label: "In review by me" },
  { value: "NEEDS_ADDITIONAL_INFORMATION", label: "Waiting on the party (action needed)" },
  { value: "VERIFIED", label: "Verified" },
  { value: "REJECTED", label: "Rejected" },
];

const WAIT_OPTIONS: Option[] = [
  { value: "overdue", label: "Past the review deadline" },
  { value: "day", label: "Under 24 hours" },
  { value: "week", label: "1 to 7 days" },
  { value: "month", label: "7 to 30 days" },
  { value: "older", label: "Over 30 days" },
];

const TYPE_SHORT: Record<SubjectType, string> = { SUPPLIER_IDENTITY: "Supplier", PRODUCTION_AREA: "Area", BUYER: "Buyer" };
const OPEN = (status: Status) => status === "PENDING_VERIFICATION" || status === "UNDER_REVIEW";

function waitBucket(item: QueueItem, value: string) {
  const hours = item.waitingHours;
  if (value === "overdue") return item.overdue;
  if (value === "day") return hours < 24;
  if (value === "week") return hours >= 24 && hours < 168;
  if (value === "month") return hours >= 168 && hours < 720;
  return hours >= 720;
}

const options = (values: (string | null | undefined)[], label: (value: string) => string = (value) => value): Option[] =>
  [...new Set(values.filter((value): value is string => !!value))].map((value) => ({ value, label: label(value) })).sort((a, b) => a.label.localeCompare(b.label, "vi"));

export function VerificationQueuePage({ group }: { group: QueueGroup }) {
  const navigate = useNavigate();
  const areas = group === "areas";
  const me = getKeycloakSubject();
  const list = useResource(() => coordinatorApi.queue({ type: areas ? "PRODUCTION_AREA" : undefined, status: ALL_STATUSES }), [group]);
  const items = useMemo(() => (list.data ?? []).filter(inGroup(group)), [list.data, group]);

  const defs: FilterDef[] = useMemo(
    () => [
      { kind: "search", key: "q", label: "Search", placeholder: areas ? "Area name, code or supplier" : "Name, category or person" },
      { kind: "select", key: "status", label: "Status", options: STATUS_OPTIONS, all: "All statuses" },
      ...(areas
        ? [{ kind: "select" as const, key: "identity", label: "Supplier identity", options: ALL_STATUSES.map((status) => ({ value: status, label: STATUS_LABEL[status] })), all: "Any identity state" }]
        : [
            { kind: "select" as const, key: "type", label: "Party", options: [{ value: "SUPPLIER_IDENTITY", label: "Suppliers" }, { value: "BUYER", label: "Buyers" }], all: "Suppliers and buyers" },
            { kind: "select" as const, key: "category", label: "Category", options: options(items.map((item) => item.kind), (kind) => kindLabel(items.find((item) => item.kind === kind)!)), all: "Every category" },
          ]),
      {
        kind: "select",
        key: "assignee",
        label: "Coordinator",
        options: [{ value: "me", label: "Me" }, { value: "none", label: "Nobody yet" }, ...options(items.filter((item) => item.assignedCoordinatorId && item.assignedCoordinatorId !== me).map((item) => item.assignedCoordinatorName))],
        all: "Anyone",
      },
      { kind: "select", key: "wait", label: "Waiting time", options: WAIT_OPTIONS, all: "Any time" },
      { kind: "date-range", key: "submitted", label: "Submitted between" },
    ],
    [areas, items, me],
  );
  const { values, apply, defaults } = useUrlFilters(defs, { status: "open" });

  const rows = useMemo(() => {
    const status = values.status;
    return items.filter((item) => {
      if (status === "open" && !OPEN(item.status)) return false;
      if (status === "mine" && !(item.status === "UNDER_REVIEW" && item.assignedCoordinatorId === me)) return false;
      if (status && status !== "open" && status !== "mine" && item.status !== status) return false;
      if (values.type && item.subjectType !== values.type) return false;
      if (values.category && item.kind !== values.category) return false;
      if (values.identity && item.identityStatus !== values.identity) return false;
      if (values.assignee === "me" && item.assignedCoordinatorId !== me) return false;
      if (values.assignee === "none" && item.assignedCoordinatorId) return false;
      if (values.assignee && !["me", "none"].includes(values.assignee) && item.assignedCoordinatorName !== values.assignee) return false;
      if (values.wait && !(OPEN(item.status) && waitBucket(item, values.wait))) return false;
      if (!inDateRange(item.submittedAt, values[fromKey("submitted")], values[toKey("submitted")])) return false;
      return matchesText(values.q, item.title, item.ownerName, item.kind, kindLabel(item), item.assignedCoordinatorName);
    });
  }, [items, values, me]);

  const open = items.filter((item) => OPEN(item.status));
  const mine = open.filter((item) => item.assignedCoordinatorId === me).length;
  const overdue = open.filter((item) => item.overdue).length;

  const columns: Column<QueueItem>[] = [
    {
      key: "title",
      header: areas ? "Production area" : "Request",
      render: (item) => <Cell main={item.title || "Untitled"} sub={areas ? item.kind : kindLabel(item)} />,
      sort: (item) => item.title,
    },
    areas
      ? { key: "owner", header: "Supplier", render: (item) => item.ownerName ?? "—", sort: (item) => item.ownerName }
      : { key: "type", header: "Party", render: (item) => <Pill tone={item.subjectType === "BUYER" ? "info" : "good"}>{TYPE_SHORT[item.subjectType]}</Pill>, sort: (item) => item.subjectType },
    areas
      ? { key: "identity", header: "Supplier identity", render: (item) => <StatusPill status={item.identityStatus} />, sort: (item) => item.identityStatus, optional: true }
      : { key: "owner", header: "Submitted by", render: (item) => <span className="dg-muted">{item.ownerName ?? "—"}</span>, sort: (item) => item.ownerName, optional: true },
    { key: "submitted", header: "Submitted", render: (item) => <span className="dg-muted">{formatDay(item.submittedAt) || "—"}</span>, sort: (item) => item.submittedAt, optional: true },
    {
      key: "wait",
      header: "Waiting",
      align: "right",
      render: (item) => (OPEN(item.status) ? <span className={item.overdue ? "dg-late" : undefined}>{formatWait(item.waitingHours)}</span> : <span className="dg-muted">—</span>),
      sort: (item) => (OPEN(item.status) ? item.waitingHours : -1),
    },
    { key: "round", header: "Round", align: "center", render: (item) => item.reviewRound || "—", sort: (item) => item.reviewRound, optional: true },
    {
      key: "assignee",
      header: "Coordinator",
      render: (item) => (item.assignedCoordinatorId === me ? <Pill tone="info">You</Pill> : <span className="dg-muted">{item.assignedCoordinatorName ?? "—"}</span>),
      sort: (item) => item.assignedCoordinatorName,
      optional: true,
    },
    { key: "status", header: "Status", render: (item) => <StatusPill status={item.status} />, sort: (item) => item.status },
  ];

  const title = areas ? "Production areas" : "Profiles";
  return (
    <main className="ph-main bf-page vf-page">
      <PageHead
        icon={areas ? MapPin : UserCheck}
        title={title}
        summary={`${open.length} to review · ${mine} in review by you${overdue ? ` · ${overdue} past the deadline` : ""}`}
        actions={
          <>
            <FilterButton title={title} defs={defs} values={values} defaults={defaults} onApply={apply} />
            <button type="button" className="ph-btn ph-btn--icon" onClick={() => void list.reload()} aria-label="Refresh" title="Refresh">
              <RefreshCw size={16} />
            </button>
          </>
        }
        below={<FilterChips defs={defs} values={values} defaults={defaults} onApply={apply} />}
      />

      {list.error ? (
        <section className="ph-card">
          <LoadFailed problem={list.error} onRetry={list.reload} />
        </section>
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(item) => `${item.subjectType}-${item.subjectId}`}
          loading={list.loading && !list.data}
          initialSort={{ key: "wait", dir: "desc" }}
          rowClass={(item) => (OPEN(item.status) && item.overdue ? "is-alert" : undefined)}
          noun={areas ? ["area", "areas"] : ["request", "requests"]}
          onRowClick={(item) => navigate(`/coordinator/verification/${PATH_OF[item.subjectType]}/${encodeURIComponent(item.subjectId)}`)}
        />
      )}
    </main>
  );
}

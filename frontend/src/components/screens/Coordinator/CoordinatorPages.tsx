// Coordinator pages. Each reads the stores the supplier and buyer areas write to, so a decision here
// reaches the other side (after it reloads, or straight away in another tab). Every list uses the common
// table (named columns, sorting, paging) and the filter modal next to the title.
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarClock, Handshake, Plus, TriangleAlert, Truck } from "lucide-react";
import { savePartner, setPartnerActive, useLogisticsPartners, VEHICLE_TYPES, type LogisticsPartner, type PartnerDraft } from "@/lib/logisticsDirectory";
import {
  ACCEPTANCE_LABEL,
  cancelTransactionInB4,
  CASE_KIND_LABEL,
  isOverdue,
  netAmount,
  nextStep,
  resolveCase,
  stageOf,
  STAGES,
  useFulfilmentState,
  type Fulfilment,
  type SupportCase,
} from "@/lib/fulfilmentStore";
import { computeSlaAlert } from "@/lib/contract/document";
import { CONTRACT_STATUS_LABEL, TERM_SHEET_STATUS_LABEL } from "@/lib/contract/labels";
import { RULES } from "@/lib/site";
import { DataTable, Cell, type Column } from "@/components/datagrid/DataTable";
import { FilterButton, FilterChips } from "@/components/datagrid/FilterModal";
import { SideDrawer } from "@/components/datagrid/SideDrawer";
import { fromKey, inDateRange, matchesText, toKey, useUrlFilters, type FilterDef, type Option } from "@/components/datagrid/filters";
import { Facts, Field, PageHead, Pill } from "../Buyer/ui/parts";
import { kg, perKg, vnd } from "../Buyer/ui/format";
import { MATCH_LABEL, MECHANISM_LABEL, SESSION_LABEL, SESSION_TYPE_LABEL, ZONES, zoneLabel } from "../Buyer/model/catalog";
import { formatDateTime, formatTime, slotsOn, todayIso } from "../Buyer/model/time";
import { MATCH_TONE } from "../Buyer/ui/tones";
import { useBuyerData } from "../Buyer/model/store";
import { useSupplierData } from "../Supplier/model/store";
import type { MatchStatus } from "../Buyer/model/types";
import { COORDINATOR_NAME } from "./CoordinatorLayout";

// ── B0 / B0-Buyer verification: see verification/ ─────────────────────────

export { VerificationQueuePage } from "./verification/QueuePage";
export { CoordinatorHome } from "./verification/HomePage";
export { VerificationReviewPage } from "./verification/ReviewPage";

const toOptions = (values: (string | undefined | null)[]): Option[] =>
  [...new Set(values.filter((value): value is string => !!value))].sort((a, b) => a.localeCompare(b, "vi")).map((value) => ({ value, label: value }));

const range = (values: Record<string, string>, key: string) => [values[fromKey(key)], values[toKey(key)]] as const;

// ── B3.3 matching session monitor ──────────────────────────────────────────

type ResultRow = { code: string; session: string; buyer: string; supplier: string; crop: string; quantity: number; price: number; total: number; status: MatchStatus; deadline: number };

export function SessionsPage() {
  const buyer = useBuyerData();
  const supplier = useSupplierData();
  const today = slotsOn(todayIso());
  const results: ResultRow[] = useMemo(
    () => [
      ...buyer.matches.map((item) => ({ code: item.code, session: item.sessionCode, buyer: "You (buyer demo)", supplier: item.supplier, crop: `${item.crop} ${item.variety}`, quantity: item.quantity, price: item.clearingPrice, total: item.quantity * item.clearingPrice, status: item.status, deadline: item.deadline })),
      ...supplier.matches.map((item) => ({ code: item.code, session: item.sessionCode, buyer: item.buyer, supplier: "Supplier demo", crop: `${item.crop} ${item.variety}`, quantity: item.quantity, price: item.clearingPrice, total: item.quantity * item.clearingPrice, status: item.status, deadline: item.deadline })),
    ],
    [buyer.matches, supplier.matches],
  );
  const prices = buyer.prices;
  const book = buyer.book.filter((item) => item.remaining > 0);
  const sellOpen = supplier.sellOrders.filter((item) => ["OPEN", "PARTIALLY_FILLED"].includes(item.status)).length;

  const defs: FilterDef[] = [
    { kind: "search", key: "q", label: "Search", placeholder: "Result, product, buyer or supplier" },
    { kind: "select", key: "session", label: "Session", options: toOptions([...results.map((item) => item.session), ...prices.map((item) => item.sessionCode)]), all: "Every session" },
    { kind: "select", key: "status", label: "Result status", options: (Object.keys(MATCH_LABEL) as MatchStatus[]).map((value) => ({ value, label: MATCH_LABEL[value] })), all: "Every status" },
    { kind: "select", key: "zone", label: "Price zone", options: ZONES.map((item) => ({ value: item.code, label: item.label })), all: "Every zone" },
    { kind: "date-range", key: "at", label: "Confirmation deadline or price time" },
  ];
  const { values, apply, defaults } = useUrlFilters(defs);
  const [from, to] = range(values, "at");

  const shownResults = results.filter(
    (item) => (!values.session || item.session === values.session) && (!values.status || item.status === values.status) && inDateRange(item.deadline, from, to) && matchesText(values.q, item.code, item.crop, item.buyer, item.supplier),
  );
  const shownPrices = prices.filter(
    (item) => (!values.session || item.sessionCode === values.session) && (!values.zone || item.zone === values.zone) && inDateRange(item.at, from, to) && matchesText(values.q, item.crop, item.variety, item.sessionCode),
  );

  const resultColumns: Column<ResultRow>[] = [
    { key: "code", header: "Result", render: (item) => <Cell main={item.code} sub={item.session} />, sort: (item) => item.code },
    { key: "crop", header: "Product", render: (item) => item.crop, sort: (item) => item.crop },
    { key: "supplier", header: "Supplier", render: (item) => item.supplier, sort: (item) => item.supplier, optional: true },
    { key: "buyer", header: "Buyer", render: (item) => item.buyer, sort: (item) => item.buyer, optional: true },
    { key: "qty", header: "Quantity", align: "right", render: (item) => kg(item.quantity), sort: (item) => item.quantity },
    { key: "price", header: "Clearing price", align: "right", render: (item) => perKg(item.price), sort: (item) => item.price },
    { key: "total", header: "Value", align: "right", render: (item) => vnd(item.total), sort: (item) => item.total, optional: true },
    { key: "deadline", header: "Confirm by", render: (item) => <span className="dg-muted">{formatDateTime(item.deadline)}</span>, sort: (item) => item.deadline, optional: true },
    { key: "status", header: "Status", render: (item) => <Pill tone={MATCH_TONE[item.status]}>{MATCH_LABEL[item.status]}</Pill>, sort: (item) => item.status },
  ];
  const priceColumns: Column<(typeof prices)[number]>[] = [
    { key: "session", header: "Session", render: (item) => item.sessionCode, sort: (item) => item.sessionCode },
    { key: "crop", header: "Product", render: (item) => `${item.crop}${item.variety ? ` ${item.variety}` : ""}`, sort: (item) => item.crop },
    { key: "grade", header: "Grade", align: "center", render: (item) => item.grade, sort: (item) => item.grade },
    { key: "zone", header: "Zone", render: (item) => zoneLabel(item.zone), sort: (item) => item.zone, optional: true },
    { key: "price", header: "Price", align: "right", render: (item) => perKg(item.price), sort: (item) => item.price },
    { key: "volume", header: "Volume", align: "right", render: (item) => kg(item.volume), sort: (item) => item.volume },
    { key: "at", header: "Cleared at", render: (item) => <span className="dg-muted">{formatDateTime(item.at)}</span>, sort: (item) => item.at, optional: true },
  ];

  return (
    <main className="ph-main bf-page">
      <PageHead
        icon={CalendarClock}
        title="Matching sessions"
        summary="Three sessions a day. The engine matches; you watch the book, the clearing prices and the results waiting for confirmation."
        help={`Orders placed before the cut-off join the session. Results must be confirmed by both sides within ${RULES.confirmationHours} h; expired or rejected kilograms return to the orders. The coordinator does not change results.`}
        actions={<FilterButton title="Matching sessions" defs={defs} values={values} defaults={defaults} onApply={apply} />}
        below={<FilterChips defs={defs} values={values} defaults={defaults} onApply={apply} />}
      />

      <section className="co-strip">
        {today.map((slot) => {
          const ran = buyer.sessions.find((item) => item.code === slot.code);
          return (
            <div key={slot.code} className={ran ? "co-strip-item is-done" : "co-strip-item"}>
              <small>{SESSION_TYPE_LABEL[slot.type]}</small>
              <strong>{formatTime(slot.scheduled)}</strong>
              <span>{ran ? `${SESSION_LABEL[ran.status]}${ran.matchedQuantity !== undefined ? ` · ${kg(ran.matchedQuantity)}` : ""}` : `Cut-off ${formatTime(slot.cutoff)}`}</span>
            </div>
          );
        })}
        <div className="co-strip-item co-strip-item--book">
          <small>Order book</small>
          <strong>{book.filter((item) => item.side === "BUY").length + book.filter((item) => item.side === "SELL").length + sellOpen}</strong>
          <span>
            {book.filter((item) => item.side === "BUY").length} buy · {book.filter((item) => item.side === "SELL").length + sellOpen} sell open
          </span>
        </div>
      </section>

      <section className="co-block" id="results">
        <h2>Match results</h2>
        <DataTable rows={shownResults} columns={resultColumns} rowKey={(item) => item.code} initialSort={{ key: "deadline", dir: "desc" }} noun={["result", "results"]} empty="No results for these filters." />
      </section>

      <section className="co-block" id="prices">
        <h2>Clearing prices</h2>
        <DataTable rows={shownPrices} columns={priceColumns} rowKey={(item) => `${item.sessionCode}-${item.crop}-${item.variety ?? ""}-${item.grade}-${item.zone}`} initialSort={{ key: "at", dir: "desc" }} noun={["price", "prices"]} empty="No prices for these filters." />
      </section>
    </main>
  );
}

// ── Transactions monitor (B4–B8) ───────────────────────────────────────────

export function TransactionsMonitorPage() {
  const { records } = useFulfilmentState();
  const [params, setParams] = useSearchParams();
  const all = useMemo(() => Object.values(records), [records]);
  const selected = records[params.get("open") ?? ""];

  const defs: FilterDef[] = [
    { kind: "search", key: "q", label: "Search", placeholder: "Code, product, supplier or buyer" },
    { kind: "select", key: "stage", label: "Stage", options: STAGES.map((stage) => ({ value: stage.id, label: `${stage.label} (${stage.brd})` })), all: "Every stage" },
    { kind: "select", key: "mechanism", label: "Formed by", options: Object.entries(MECHANISM_LABEL).map(([value, label]) => ({ value, label })), all: "Every mechanism" },
    { kind: "select", key: "attention", label: "Needs attention", options: [{ value: "overdue", label: "Payment overdue" }, { value: "sla", label: "Term sheet or contract late" }, { value: "cancelled", label: "Cancelled" }], all: "No condition" },
    { kind: "date-range", key: "created", label: "Formed between" },
  ];
  const { values, apply, defaults } = useUrlFilters(defs);
  const [from, to] = range(values, "created");

  const rows = all.filter((record) => {
    if (values.stage && stageOf(record) !== values.stage) return false;
    if (values.mechanism && record.tx.mechanism !== values.mechanism) return false;
    if (values.attention === "overdue" && !record.obligations.some((item) => isOverdue(item))) return false;
    if (values.attention === "sla" && !computeSlaAlert(record.termSheet, record.contract)?.overdue) return false;
    if (values.attention === "cancelled" && !record.cancelled) return false;
    if (!inDateRange(record.tx.createdAt, from, to)) return false;
    return matchesText(values.q, record.tx.code, record.tx.crop, record.tx.variety, record.tx.supplier, record.tx.buyer, record.tx.lotCode);
  });
  const inProgress = all.filter((record) => stageOf(record) !== "COMPLETED").length;

  const columns: Column<Fulfilment>[] = [
    { key: "code", header: "Transaction", render: (record) => <Cell main={record.tx.code} sub={MECHANISM_LABEL[record.tx.mechanism]} />, sort: (record) => record.tx.code },
    { key: "crop", header: "Product", render: (record) => <Cell main={record.tx.crop} sub={record.tx.variety} />, sort: (record) => record.tx.crop },
    { key: "supplier", header: "Supplier", render: (record) => record.tx.supplier, sort: (record) => record.tx.supplier, optional: true },
    { key: "buyer", header: "Buyer", render: (record) => record.tx.buyer, sort: (record) => record.tx.buyer, optional: true },
    { key: "qty", header: "Quantity", align: "right", render: (record) => kg(record.tx.quantity), sort: (record) => record.tx.quantity },
    { key: "value", header: "Value", align: "right", render: (record) => vnd(record.tx.quantity * record.tx.price), sort: (record) => record.tx.quantity * record.tx.price, optional: true },
    { key: "created", header: "Formed", render: (record) => <span className="dg-muted">{formatDateTime(record.tx.createdAt)}</span>, sort: (record) => record.tx.createdAt, optional: true },
    {
      key: "stage",
      header: "Stage",
      render: (record) => <Pill tone={record.cancelled ? "muted" : stageOf(record) === "COMPLETED" ? "good" : "info"}>{record.cancelled ? "Cancelled" : STAGES.find((item) => item.id === stageOf(record))?.label}</Pill>,
      sort: (record) => STAGES.findIndex((item) => item.id === stageOf(record)),
    },
    { key: "next", header: "Next step", render: (record) => <span className="dg-muted">{nextStep(record).text}</span> },
  ];

  const openRecord = (code: string | null) => {
    const next = new URLSearchParams(params);
    if (code) next.set("open", code);
    else next.delete("open");
    setParams(next, { replace: true });
  };

  return (
    <main className="ph-main bf-page">
      <PageHead
        icon={Handshake}
        title="Transactions"
        summary={`${inProgress} in fulfilment · ${all.length} in total`}
        help="Follow each transaction from term sheet to payment. You step in only through cases the sides raise."
        actions={<FilterButton title="Transactions" defs={defs} values={values} defaults={defaults} onApply={apply} />}
        below={<FilterChips defs={defs} values={values} defaults={defaults} onApply={apply} />}
      />
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(record) => record.tx.code}
        selectedKey={selected?.tx.code}
        onRowClick={(record) => openRecord(record.tx.code)}
        rowClass={(record) => (record.obligations.some((item) => isOverdue(item)) ? "is-alert" : undefined)}
        initialSort={{ key: "created", dir: "desc" }}
        noun={["transaction", "transactions"]}
      />
      <SideDrawer open={!!selected} title={selected?.tx.code} onClose={() => openRecord(null)}>
        {selected && <RecordPanel record={selected} />}
      </SideDrawer>
    </main>
  );
}

// ── Cases (B4, B6, B7, B8) ─────────────────────────────────────────────────

export function CasesPage() {
  const { cases, records } = useFulfilmentState();
  const [params, setParams] = useSearchParams();
  const current = cases.find((item) => item.id === params.get("open"));

  const defs: FilterDef[] = [
    { kind: "search", key: "q", label: "Search", placeholder: "Case, transaction or what they say" },
    { kind: "select", key: "status", label: "Status", options: [{ value: "OPEN", label: "Open" }, { value: "RESOLVED", label: "Resolved" }], all: "Open and resolved" },
    { kind: "select", key: "kind", label: "Kind", options: Object.entries(CASE_KIND_LABEL).map(([value, label]) => ({ value, label })), all: "Every kind" },
    { kind: "select", key: "by", label: "Raised by", options: [{ value: "SUPPLIER", label: "Supplier" }, { value: "BUYER", label: "Buyer" }], all: "Either side" },
    { kind: "date-range", key: "opened", label: "Opened between" },
  ];
  const { values, apply, defaults } = useUrlFilters(defs, { status: "OPEN" });
  const [from, to] = range(values, "opened");
  const rows = cases.filter(
    (item) =>
      (!values.status || item.status === values.status) &&
      (!values.kind || item.kind === values.kind) &&
      (!values.by || item.openedBy === values.by) &&
      inDateRange(item.at, from, to) &&
      matchesText(values.q, item.id, item.txCode, item.title, item.detail),
  );
  const openCount = cases.filter((item) => item.status === "OPEN").length;

  const columns: Column<SupportCase>[] = [
    { key: "id", header: "Case", render: (item) => <Cell main={item.title} sub={item.id} />, sort: (item) => item.title },
    { key: "kind", header: "Kind", render: (item) => CASE_KIND_LABEL[item.kind], sort: (item) => item.kind },
    { key: "tx", header: "Transaction", render: (item) => <span className="dg-mono">{item.txCode}</span>, sort: (item) => item.txCode },
    { key: "by", header: "Raised by", render: (item) => <span className="dg-muted">{item.openedBy.toLowerCase()}</span>, sort: (item) => item.openedBy, optional: true },
    { key: "at", header: "Opened", render: (item) => <span className="dg-muted">{formatDateTime(item.at)}</span>, sort: (item) => item.at, optional: true },
    { key: "resolved", header: "Resolved", render: (item) => <span className="dg-muted">{item.resolvedAt ? formatDateTime(item.resolvedAt) : "—"}</span>, sort: (item) => item.resolvedAt, optional: true },
    { key: "status", header: "Status", render: (item) => <Pill tone={item.status === "OPEN" ? "warn" : "good"}>{item.status === "OPEN" ? "Open" : "Resolved"}</Pill>, sort: (item) => item.status },
  ];

  const openCase = (id: string | null) => {
    const next = new URLSearchParams(params);
    if (id) next.set("open", id);
    else next.delete("open");
    setParams(next, { replace: true });
  };

  return (
    <main className="ph-main bf-page">
      <PageHead
        icon={TriangleAlert}
        title="Cases"
        summary={`${openCount} open · ${cases.length - openCount} resolved`}
        help="Cases come from a side asking for help with the contract, an escalated transport incident, a disputed acceptance or a disputed settlement. Your outcome is recorded on the transaction and both sides see it."
        actions={<FilterButton title="Cases" defs={defs} values={values} defaults={defaults} onApply={apply} />}
        below={<FilterChips defs={defs} values={values} defaults={defaults} onApply={apply} />}
      />
      <DataTable rows={rows} columns={columns} rowKey={(item) => item.id} selectedKey={current?.id} onRowClick={(item) => openCase(item.id)} initialSort={{ key: "at", dir: "desc" }} noun={["case", "cases"]} />
      <SideDrawer open={!!current} title={current?.id} onClose={() => openCase(null)}>
        {current && <CasePanel key={current.id + current.status} item={current} record={records[current.txCode]} />}
      </SideDrawer>
    </main>
  );
}

// ── B5 logistics partner directory ─────────────────────────────────────────

const emptyPartner = (): PartnerDraft => ({ name: "", serviceZones: [], vehicleTypes: [], capacityTonnes: 0, contactName: "", phone: "", email: "", website: "", note: "", active: true });

export function LogisticsDirectoryPage() {
  const partners = useLogisticsPartners();
  const [editing, setEditing] = useState<{ id?: string; draft: PartnerDraft } | null>(null);

  const defs: FilterDef[] = [
    { kind: "search", key: "q", label: "Search", placeholder: "Carrier, contact or phone" },
    { kind: "select", key: "zone", label: "Zone served", options: ZONES.map((item) => ({ value: item.code, label: item.label })), all: "Every zone" },
    { kind: "select", key: "vehicle", label: "Vehicle", options: VEHICLE_TYPES.map((value) => ({ value, label: value })), all: "Any vehicle" },
    { kind: "select", key: "capacity", label: "Largest load", options: [{ value: "5", label: "5 t or more" }, { value: "10", label: "10 t or more" }, { value: "20", label: "20 t or more" }], all: "Any load" },
    { kind: "select", key: "active", label: "Status", options: [{ value: "yes", label: "Active" }, { value: "no", label: "Inactive" }], all: "Active and inactive" },
    { kind: "date-range", key: "updated", label: "Updated between" },
  ];
  const { values, apply, defaults } = useUrlFilters(defs);
  const [from, to] = range(values, "updated");
  const rows = partners.filter(
    (item) =>
      (!values.zone || item.serviceZones.includes(values.zone)) &&
      (!values.vehicle || item.vehicleTypes.includes(values.vehicle)) &&
      (!values.capacity || item.capacityTonnes >= Number(values.capacity)) &&
      (!values.active || item.active === (values.active === "yes")) &&
      inDateRange(item.updatedAt, from, to) &&
      matchesText(values.q, item.name, item.contactName, item.phone, item.email, item.note),
  );

  const columns: Column<LogisticsPartner>[] = [
    { key: "name", header: "Carrier", render: (item) => <Cell main={item.name} sub={item.note} />, sort: (item) => item.name },
    { key: "vehicles", header: "Vehicles", render: (item) => <span className="dg-muted">{item.vehicleTypes.join(", ")}</span>, optional: true },
    { key: "capacity", header: "Largest load", align: "right", render: (item) => `${item.capacityTonnes} t`, sort: (item) => item.capacityTonnes },
    { key: "zones", header: "Zones served", render: (item) => <span className="dg-muted">{item.serviceZones.map(zoneLabel).join(", ")}</span>, optional: true },
    { key: "contact", header: "Contact", render: (item) => <Cell main={item.contactName} sub={item.email} />, sort: (item) => item.contactName },
    { key: "phone", header: "Phone", render: (item) => <span className="dg-mono">{item.phone}</span>, optional: true },
    { key: "updated", header: "Updated", render: (item) => <Cell main={formatDateTime(item.updatedAt)} sub={item.updatedBy} />, sort: (item) => item.updatedAt, optional: true },
    { key: "status", header: "Status", render: (item) => <Pill tone={item.active ? "good" : "muted"}>{item.active ? "Active" : "Inactive"}</Pill>, sort: (item) => (item.active ? 0 : 1) },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (item) => (
        <span className="lc-inline-actions" onClick={(event) => event.stopPropagation()}>
          <button type="button" className="ph-btn" onClick={() => setEditing({ id: item.id, draft: toDraft(item) })}>
            Edit
          </button>
          <button type="button" className="ph-link-btn" onClick={() => setPartnerActive(item.id, !item.active, COORDINATOR_NAME)}>
            {item.active ? "Deactivate" : "Activate"}
          </button>
        </span>
      ),
    },
  ];

  return (
    <main className="ph-main bf-page">
      <PageHead
        icon={Truck}
        title="Logistics directory"
        summary={`${partners.filter((item) => item.active).length} active carriers · ${partners.length} listed`}
        help="Suppliers and buyers pick a carrier from this list for their transportation plan and contact it themselves. Carriers have no Farmora account; Farmora does not book, price or dispatch them."
        actions={
          <>
            <FilterButton title="Carriers" defs={defs} values={values} defaults={defaults} onApply={apply} />
            <button type="button" className="ph-btn ph-btn--primary" onClick={() => setEditing({ draft: emptyPartner() })}>
              <Plus size={15} /> Add carrier
            </button>
          </>
        }
        below={<FilterChips defs={defs} values={values} defaults={defaults} onApply={apply} />}
      />
      <DataTable rows={rows} columns={columns} rowKey={(item) => item.id} initialSort={{ key: "name", dir: "asc" }} noun={["carrier", "carriers"]} />
      <SideDrawer open={!!editing} title={editing?.id ? `Edit ${editing.draft.name}` : "Add a carrier"} onClose={() => setEditing(null)}>
        {editing && <PartnerForm key={editing.id ?? "new"} id={editing.id} initial={editing.draft} onDone={() => setEditing(null)} />}
      </SideDrawer>
    </main>
  );
}

function RecordPanel({ record }: { record: Fulfilment }) {
  const [cancelReason, setCancelReason] = useState("");
  const [cancelError, setCancelError] = useState<string | null>(null);
  const overdue = record.obligations.filter((item) => isOverdue(item));
  const sla = computeSlaAlert(record.termSheet, record.contract);
  const canCancelPreActive = !record.cancelled && record.contract?.status !== "ACTIVE" && record.termSheet.status !== "CANCELLED";
  return (
    <section className="ph-card bf-sticky">
      <h2>{record.tx.code}</h2>
      {sla?.overdue && (
        <p className="bf-callout bf-callout--warn">
          <strong>SLA overdue:</strong> {sla.label} (due {formatDateTime(sla.dueAt)}).
        </p>
      )}
      <Facts
        items={[
          ["Parties", `${record.tx.supplier} → ${record.tx.buyer}`],
          ["Trade", `${kg(record.tx.quantity)} at ${perKg(record.tx.price)}`],
          ["Term sheet", `${record.termSheet.termSheetCode} · v${record.termSheet.versionNumber} · ${TERM_SHEET_STATUS_LABEL[record.termSheet.status]}`],
          ["Contract", record.contract ? `${record.contract.contractCode} · ${CONTRACT_STATUS_LABEL[record.contract.status]}` : undefined],
          ["Transport", record.plan ? `${record.plan.carrierName} · ${record.plan.status.toLowerCase()}` : undefined],
          ["Shipment", record.shipment.status.toLowerCase()],
          ["Incidents", record.shipment.incidents.length ? record.shipment.incidents.map((item) => `${item.type.toLowerCase()} (${item.status.toLowerCase()})`).join(", ") : undefined],
          ["Acceptance", record.acceptance ? `${ACCEPTANCE_LABEL[record.acceptance.result]} · ${kg(record.acceptance.acceptedQty)}` : undefined],
          ["Settlement", record.settlement ? `${vnd(netAmount(record.settlement))} · ${record.settlement.status.toLowerCase().replace(/_/g, " ")}` : undefined],
          ["Payments", record.obligations.length ? `${record.obligations.filter((item) => item.status === "PAID").length} of ${record.obligations.length} paid${overdue.length ? ` · ${overdue.length} overdue` : ""}` : undefined],
        ]}
      />
      {canCancelPreActive && (
        <div className="lc-form lc-inset">
          <Field label="Cancel transaction (exception before ACTIVE)" error={cancelError ?? undefined}>
            <input
              value={cancelReason}
              placeholder="Reason for cancellation (releases lot quantity)"
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </Field>
          <div className="bf-actions">
            <button
              type="button"
              className="ph-btn"
              onClick={() => {
                const err = cancelTransactionInB4(record.tx.code, "COORDINATOR", cancelReason);
                setCancelError(err);
                if (!err) setCancelReason("");
              }}
            >
              Cancel transaction
            </button>
          </div>
        </div>
      )}
      <h2>History</h2>
      <ol className="lc-timeline">
        {[...record.history].reverse().slice(0, 12).map((entry, index) => (
          <li key={index}>
            <time>{formatDateTime(entry.at)}</time>
            <span>
              <strong>{entry.by.toLowerCase()}</strong> · {entry.action}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function CasePanel({ item, record }: { item: SupportCase; record?: Fulfilment }) {
  const [resolution, setResolution] = useState("");
  const [qty, setQty] = useState(record?.acceptance?.acceptedQty ?? 0);
  const [problem, setProblem] = useState<string | null>(null);
  const incident = item.ref ? record?.shipment.incidents.find((entry) => entry.id === item.ref) : undefined;
  return (
    <section className="ph-card bf-sticky">
      <h2>{item.title}</h2>
      <p className="ph-muted">
        {CASE_KIND_LABEL[item.kind]} · <Link to={`/coordinator/transactions?open=${item.txCode}`}>{item.txCode}</Link>
      </p>
      <Facts
        items={[
          ["Raised by", item.openedBy.toLowerCase()],
          ["When", formatDateTime(item.at)],
          ["What they say", item.detail],
          ["Incident", incident ? `${incident.type.toLowerCase()} · ${incident.severity.toLowerCase()} · evidence: ${incident.evidence.join(", ") || "none"}` : undefined],
          ["Acceptance", record?.acceptance ? `${kg(record.acceptance.deliveredQty)} delivered · ${kg(record.acceptance.acceptedQty)} accepted by the buyer · ${record.acceptance.discrepancies.map((d) => d.description).join("; ")} · supplier: ${record.acceptance.supplierNote ?? "—"}` : undefined],
          ["Settlement", record?.settlement ? `${vnd(netAmount(record.settlement))} (gross ${vnd(record.settlement.gross)})` : undefined],
          ["Outcome", item.resolution],
        ]}
      />
      {item.status === "OPEN" && (
        <div className="lc-form">
          {item.kind === "ACCEPTANCE" && record?.acceptance && (
            <Field label="Accepted quantity you set (kg)" hint={`Between 0 and ${kg(record.acceptance.deliveredQty)}`}>
              <input type="number" value={qty} onChange={(e) => setQty(Number(e.target.value))} />
            </Field>
          )}
          <Field label="Outcome (both sides see it)">
            <textarea rows={3} value={resolution} onChange={(e) => setResolution(e.target.value)} />
          </Field>
          {problem && <p className="bf-form-error">{problem}</p>}
          <div className="bf-actions">
            <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(resolveCase(item.id, resolution, item.kind === "ACCEPTANCE" ? { acceptedQty: qty } : {}))}>
              Resolve case
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

const toDraft = (partner: LogisticsPartner): PartnerDraft => {
  const draft: Partial<LogisticsPartner> = { ...partner };
  delete draft.id;
  delete draft.updatedAt;
  delete draft.updatedBy;
  return draft as PartnerDraft;
};

function PartnerForm({ id, initial, onDone }: { id?: string; initial: PartnerDraft; onDone: () => void }) {
  const [draft, setDraft] = useState<PartnerDraft>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof PartnerDraft>(key: K, value: PartnerDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const toggle = (key: "serviceZones" | "vehicleTypes", value: string) => set(key, draft[key].includes(value) ? draft[key].filter((item) => item !== value) : [...draft[key], value]);
  return (
    <form
      className="ph-card bf-section lc-form"
      onSubmit={(event) => {
        event.preventDefault();
        const result = savePartner(draft, COORDINATOR_NAME, id);
        if (result) setErrors(result);
        else onDone();
      }}
    >
      <h2>{id ? `Edit ${initial.name}` : "Add a carrier"}</h2>
      <div className="bf-grid">
        <Field label="Name" error={errors.name}>
          <input value={draft.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Largest load (t)" error={errors.capacityTonnes}>
          <input type="number" min={0} value={draft.capacityTonnes || ""} onChange={(e) => set("capacityTonnes", Number(e.target.value))} />
        </Field>
        <Field label="Zones served" error={errors.serviceZones} wide group>
          <div className="bf-checks">
            {ZONES.map((item) => (
              <label key={item.code}>
                <input type="checkbox" checked={draft.serviceZones.includes(item.code)} onChange={() => toggle("serviceZones", item.code)} /> {item.label}
              </label>
            ))}
          </div>
        </Field>
        <Field label="Vehicles" error={errors.vehicleTypes} wide group>
          <div className="bf-checks">
            {VEHICLE_TYPES.map((item) => (
              <label key={item}>
                <input type="checkbox" checked={draft.vehicleTypes.includes(item)} onChange={() => toggle("vehicleTypes", item)} /> {item}
              </label>
            ))}
          </div>
        </Field>
        <Field label="Contact person">
          <input value={draft.contactName} onChange={(e) => set("contactName", e.target.value)} />
        </Field>
        <Field label="Phone" error={errors.phone}>
          <input value={draft.phone} onChange={(e) => set("phone", e.target.value)} />
        </Field>
        <Field label="Email" error={errors.email}>
          <input value={draft.email} onChange={(e) => set("email", e.target.value)} />
        </Field>
        <Field label="Website">
          <input value={draft.website ?? ""} onChange={(e) => set("website", e.target.value)} />
        </Field>
        <Field label="Note" wide>
          <input value={draft.note ?? ""} onChange={(e) => set("note", e.target.value)} />
        </Field>
      </div>
      <div className="bf-actions">
        <button type="button" className="ph-btn" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="ph-btn ph-btn--primary">
          Save
        </button>
      </div>
    </form>
  );
}

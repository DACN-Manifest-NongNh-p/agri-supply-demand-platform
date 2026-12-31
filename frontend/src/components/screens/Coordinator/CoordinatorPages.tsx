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
import { codeLabel, dataLabel, t } from "@/i18n";

// ── B0 / B0-Buyer verification: see verification/ ─────────────────────────

export { VerificationQueuePage } from "./verification/QueuePage";
export { CoordinatorHome } from "./verification/HomePage";
export { VerificationReviewPage } from "./verification/ReviewPage";

const toOptions = (values: (string | undefined | null)[]): Option[] =>
  [...new Set(values.filter((value): value is string => !!value))].sort((a, b) => a.localeCompare(b, "vi")).map((value) => ({ value, label: dataLabel(value) }));

const range = (values: Record<string, string>, key: string) => [values[fromKey(key)], values[toKey(key)]] as const;

// ── B3.3 matching session monitor ──────────────────────────────────────────

type ResultRow = { code: string; session: string; buyer: string; supplier: string; crop: string; quantity: number; price: number; total: number; status: MatchStatus; deadline: number };

export function SessionsPage() {
  const buyer = useBuyerData();
  const supplier = useSupplierData();
  const today = slotsOn(todayIso());
  const results: ResultRow[] = useMemo(
    () => [
      ...buyer.matches.map((item) => ({ code: item.code, session: item.sessionCode, buyer: t("coordinator.operations.youBuyerDemo"), supplier: item.supplier, crop: `${dataLabel(item.crop)} ${dataLabel(item.variety)}`, quantity: item.quantity, price: item.clearingPrice, total: item.quantity * item.clearingPrice, status: item.status, deadline: item.deadline })),
      ...supplier.matches.map((item) => ({ code: item.code, session: item.sessionCode, buyer: item.buyer, supplier: t("coordinator.operations.supplierDemo"), crop: `${dataLabel(item.crop)} ${dataLabel(item.variety)}`, quantity: item.quantity, price: item.clearingPrice, total: item.quantity * item.clearingPrice, status: item.status, deadline: item.deadline })),
    ],
    [buyer.matches, supplier.matches],
  );
  const prices = buyer.prices;
  const book = buyer.book.filter((item) => item.remaining > 0);
  const sellOpen = supplier.sellOrders.filter((item) => ["OPEN", "PARTIALLY_FILLED"].includes(item.status)).length;

  const defs: FilterDef[] = [
    { kind: "search", key: "q", label: t("common.search"), placeholder: t("coordinator.operations.resultProductBuyerSupplier") },
    { kind: "select", key: "session", label: t("coordinator.operations.session"), options: toOptions([...results.map((item) => item.session), ...prices.map((item) => item.sessionCode)]), all: t("coordinator.operations.everySession") },
    { kind: "select", key: "status", label: t("coordinator.operations.resultStatus"), options: (Object.keys(MATCH_LABEL) as MatchStatus[]).map((value) => ({ value, label: MATCH_LABEL[value] })), all: t("coordinator.operations.everyStatus") },
    { kind: "select", key: "zone", label: t("coordinator.operations.priceZone"), options: ZONES.map((item) => ({ value: item.code, label: item.label })), all: t("coordinator.operations.everyZone") },
    { kind: "date-range", key: "at", label: t("coordinator.operations.confirmationDeadlinePriceTime") },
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
    { key: "code", header: t("common.result"), render: (item) => <Cell main={item.code} sub={item.session} />, sort: (item) => item.code },
    { key: "crop", header: t("common.product"), render: (item) => item.crop, sort: (item) => item.crop },
    { key: "supplier", header: t("common.supplier"), render: (item) => item.supplier, sort: (item) => item.supplier, optional: true },
    { key: "buyer", header: t("common.buyer"), render: (item) => item.buyer, sort: (item) => item.buyer, optional: true },
    { key: "qty", header: t("common.quantity"), align: "right", render: (item) => kg(item.quantity), sort: (item) => item.quantity },
    { key: "price", header: t("common.clearingPrice"), align: "right", render: (item) => perKg(item.price), sort: (item) => item.price },
    { key: "total", header: t("common.value"), align: "right", render: (item) => vnd(item.total), sort: (item) => item.total, optional: true },
    { key: "deadline", header: t("common.confirmBy"), render: (item) => <span className="dg-muted">{formatDateTime(item.deadline)}</span>, sort: (item) => item.deadline, optional: true },
    { key: "status", header: t("common.status"), render: (item) => <Pill tone={MATCH_TONE[item.status]}>{MATCH_LABEL[item.status]}</Pill>, sort: (item) => item.status },
  ];
  const priceColumns: Column<(typeof prices)[number]>[] = [
    { key: "session", header: t("coordinator.operations.session"), render: (item) => item.sessionCode, sort: (item) => item.sessionCode },
    { key: "crop", header: t("common.product"), render: (item) => `${dataLabel(item.crop)}${item.variety ? ` ${dataLabel(item.variety)}` : ""}`, sort: (item) => item.crop },
    { key: "grade", header: t("common.grade"), align: "center", render: (item) => item.grade, sort: (item) => item.grade },
    { key: "zone", header: t("common.zone"), render: (item) => zoneLabel(item.zone), sort: (item) => item.zone, optional: true },
    { key: "price", header: t("common.price"), align: "right", render: (item) => perKg(item.price), sort: (item) => item.price },
    { key: "volume", header: t("coordinator.common.volume"), align: "right", render: (item) => kg(item.volume), sort: (item) => item.volume },
    { key: "at", header: t("coordinator.operations.clearedAt"), render: (item) => <span className="dg-muted">{formatDateTime(item.at)}</span>, sort: (item) => item.at, optional: true },
  ];

  return (
    <main className="ph-main bf-page">
      <PageHead
        icon={CalendarClock}
        title={t("common.matchingSessions")}
        summary={t("coordinator.operations.threeSessionsDayEngineMatchesWatch")}
        help={t("coordinator.operations.ordersPlacedBeforeCutOffJoin", { confirmationHours: RULES.confirmationHours })}
        actions={<FilterButton title={t("common.matchingSessions")} defs={defs} values={values} defaults={defaults} onApply={apply} />}
        below={<FilterChips defs={defs} values={values} defaults={defaults} onApply={apply} />}
      />

      <section className="co-strip">
        {today.map((slot) => {
          const ran = buyer.sessions.find((item) => item.code === slot.code);
          return (
            <div key={slot.code} className={ran ? "co-strip-item is-done" : "co-strip-item"}>
              <small>{SESSION_TYPE_LABEL[slot.type]}</small>
              <strong>{formatTime(slot.scheduled)}</strong>
              <span>{ran ? `${SESSION_LABEL[ran.status]}${ran.matchedQuantity !== undefined ? ` · ${kg(ran.matchedQuantity)}` : ""}` : t("common.cutOff", { cutoff: formatTime(slot.cutoff) })}</span>
            </div>
          );
        })}
        <div className="co-strip-item co-strip-item--book">
          <small>{t("coordinator.operations.orderBook")}</small>
          <strong>{book.filter((item) => item.side === "BUY").length + book.filter((item) => item.side === "SELL").length + sellOpen}</strong>
          <span>
            {t("coordinator.operations.buySellOpen", { buyOrders: book.filter((item) => item.side === "BUY").length, sellOrders: book.filter((item) => item.side === "SELL").length + sellOpen })}
          </span>
        </div>
      </section>

      <section className="co-block" id="results">
        <h2>{t("common.matchResults")}</h2>
        <DataTable rows={shownResults} columns={resultColumns} rowKey={(item) => item.code} initialSort={{ key: "deadline", dir: "desc" }} noun={[t("coordinator.operations.result"), t("coordinator.operations.results")]} empty={t("coordinator.operations.noResultsFilters")} />
      </section>

      <section className="co-block" id="prices">
        <h2>{t("coordinator.common.clearingPrices")}</h2>
        <DataTable rows={shownPrices} columns={priceColumns} rowKey={(item) => `${item.sessionCode}-${item.crop}-${item.variety ?? ""}-${item.grade}-${item.zone}`} initialSort={{ key: "at", dir: "desc" }} noun={[t("coordinator.operations.price"), t("coordinator.operations.prices")]} empty={t("coordinator.operations.noPricesFilters")} />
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
    { kind: "search", key: "q", label: t("common.search"), placeholder: t("coordinator.operations.codeProductSupplierBuyer") },
    { kind: "select", key: "stage", label: t("common.stage"), options: STAGES.map((stage) => ({ value: stage.id, label: `${stage.label} (${stage.brd})` })), all: t("coordinator.operations.everyStage") },
    { kind: "select", key: "mechanism", label: t("coordinator.operations.formedBy"), options: Object.entries(MECHANISM_LABEL).map(([value, label]) => ({ value, label })), all: t("coordinator.operations.everyMechanism") },
    { kind: "select", key: "attention", label: t("coordinator.operations.needsAttention"), options: [{ value: "overdue", label: t("coordinator.operations.paymentOverdue") }, { value: "sla", label: t("coordinator.operations.termSheetContractLate") }, { value: "cancelled", label: t("common.cancelled") }], all: t("coordinator.operations.noCondition") },
    { kind: "date-range", key: "created", label: t("coordinator.operations.formedBetween") },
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
    { key: "code", header: t("common.transaction"), render: (record) => <Cell main={record.tx.code} sub={MECHANISM_LABEL[record.tx.mechanism]} />, sort: (record) => record.tx.code },
    { key: "crop", header: t("common.product"), render: (record) => <Cell main={dataLabel(record.tx.crop)} sub={dataLabel(record.tx.variety)} />, sort: (record) => record.tx.crop },
    { key: "supplier", header: t("common.supplier"), render: (record) => record.tx.supplier, sort: (record) => record.tx.supplier, optional: true },
    { key: "buyer", header: t("common.buyer"), render: (record) => record.tx.buyer, sort: (record) => record.tx.buyer, optional: true },
    { key: "qty", header: t("common.quantity"), align: "right", render: (record) => kg(record.tx.quantity), sort: (record) => record.tx.quantity },
    { key: "value", header: t("common.value"), align: "right", render: (record) => vnd(record.tx.quantity * record.tx.price), sort: (record) => record.tx.quantity * record.tx.price, optional: true },
    { key: "created", header: t("coordinator.operations.formed"), render: (record) => <span className="dg-muted">{formatDateTime(record.tx.createdAt)}</span>, sort: (record) => record.tx.createdAt, optional: true },
    {
      key: "stage",
      header: t("common.stage"),
      render: (record) => <Pill tone={record.cancelled ? "muted" : stageOf(record) === "COMPLETED" ? "good" : "info"}>{record.cancelled ? t("common.cancelled") : STAGES.find((item) => item.id === stageOf(record))?.label}</Pill>,
      sort: (record) => STAGES.findIndex((item) => item.id === stageOf(record)),
    },
    { key: "next", header: t("coordinator.operations.nextStep"), render: (record) => <span className="dg-muted">{nextStep(record).text}</span> },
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
        title={t("common.transactions")}
        summary={t("coordinator.operations.inFulfilmentInTotal", { inProgress, all: all.length })}
        help={t("coordinator.operations.followEachTransactionTermSheetPayment")}
        actions={<FilterButton title={t("common.transactions")} defs={defs} values={values} defaults={defaults} onApply={apply} />}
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
        noun={[t("coordinator.operations.transaction"), t("coordinator.operations.transactions")]}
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
    { kind: "search", key: "q", label: t("common.search"), placeholder: t("coordinator.operations.caseTransactionSay") },
    { kind: "select", key: "status", label: t("common.status"), options: [{ value: "OPEN", label: t("common.open") }, { value: "RESOLVED", label: t("coordinator.operations.resolved") }], all: t("coordinator.operations.openAndResolved") },
    { kind: "select", key: "kind", label: t("common.kind"), options: Object.entries(CASE_KIND_LABEL).map(([value, label]) => ({ value, label })), all: t("coordinator.operations.everyKind") },
    { kind: "select", key: "by", label: t("coordinator.operations.raisedBy"), options: [{ value: "SUPPLIER", label: t("common.supplier") }, { value: "BUYER", label: t("common.buyer") }], all: t("coordinator.operations.eitherSide") },
    { kind: "date-range", key: "opened", label: t("coordinator.operations.openedBetween") },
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
    { key: "id", header: t("coordinator.operations.case"), render: (item) => <Cell main={item.title} sub={item.id} />, sort: (item) => item.title },
    { key: "kind", header: t("common.kind"), render: (item) => CASE_KIND_LABEL[item.kind], sort: (item) => item.kind },
    { key: "tx", header: t("common.transaction"), render: (item) => <span className="dg-mono">{item.txCode}</span>, sort: (item) => item.txCode },
    { key: "by", header: t("coordinator.operations.raisedBy"), render: (item) => <span className="dg-muted">{codeLabel(item.openedBy)}</span>, sort: (item) => item.openedBy, optional: true },
    { key: "at", header: t("common.opened"), render: (item) => <span className="dg-muted">{formatDateTime(item.at)}</span>, sort: (item) => item.at, optional: true },
    { key: "resolved", header: t("coordinator.operations.resolved"), render: (item) => <span className="dg-muted">{item.resolvedAt ? formatDateTime(item.resolvedAt) : "—"}</span>, sort: (item) => item.resolvedAt, optional: true },
    { key: "status", header: t("common.status"), render: (item) => <Pill tone={item.status === "OPEN" ? "warn" : "good"}>{item.status === "OPEN" ? t("common.open") : t("coordinator.operations.resolved")}</Pill>, sort: (item) => item.status },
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
        title={t("coordinator.common.cases")}
        summary={t("coordinator.operations.openResolved", { openCount, cases: cases.length - openCount })}
        help={t("coordinator.operations.casesComeSideAskingHelpContract")}
        actions={<FilterButton title={t("coordinator.common.cases")} defs={defs} values={values} defaults={defaults} onApply={apply} />}
        below={<FilterChips defs={defs} values={values} defaults={defaults} onApply={apply} />}
      />
      <DataTable rows={rows} columns={columns} rowKey={(item) => item.id} selectedKey={current?.id} onRowClick={(item) => openCase(item.id)} initialSort={{ key: "at", dir: "desc" }} noun={[t("coordinator.operations.caseInline"), t("coordinator.operations.cases")]} />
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
    { kind: "search", key: "q", label: t("common.search"), placeholder: t("coordinator.operations.carrierContactOrPhone") },
    { kind: "select", key: "zone", label: t("coordinator.operations.zoneServed"), options: ZONES.map((item) => ({ value: item.code, label: item.label })), all: t("coordinator.operations.everyZone") },
    { kind: "select", key: "vehicle", label: t("common.vehicle"), options: VEHICLE_TYPES.map((value) => ({ value, label: dataLabel(value) })), all: t("coordinator.operations.anyVehicle") },
    { kind: "select", key: "capacity", label: t("coordinator.operations.largestLoad"), options: [{ value: "5", label: t("coordinator.operations.atLeast5Tonnes") }, { value: "10", label: t("coordinator.operations.atLeast10Tonnes") }, { value: "20", label: t("coordinator.operations.atLeast20Tonnes") }], all: t("coordinator.operations.anyLoad") },
    { kind: "select", key: "active", label: t("common.status"), options: [{ value: "yes", label: t("common.active") }, { value: "no", label: t("coordinator.operations.inactive") }], all: t("coordinator.operations.activeAndInactive") },
    { kind: "date-range", key: "updated", label: t("coordinator.operations.updatedBetween") },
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
    { key: "name", header: t("common.carrier"), render: (item) => <Cell main={item.name} sub={item.note} />, sort: (item) => item.name },
    { key: "vehicles", header: t("coordinator.operations.vehicles"), render: (item) => <span className="dg-muted">{item.vehicleTypes.map((type) => dataLabel(type)).join(", ")}</span>, optional: true },
    { key: "capacity", header: t("coordinator.operations.largestLoad"), align: "right", render: (item) => t("coordinator.operations.countT", { count: item.capacityTonnes }), sort: (item) => item.capacityTonnes },
    { key: "zones", header: t("coordinator.operations.zonesServed"), render: (item) => <span className="dg-muted">{item.serviceZones.map(zoneLabel).join(", ")}</span>, optional: true },
    { key: "contact", header: t("common.contact"), render: (item) => <Cell main={item.contactName} sub={item.email} />, sort: (item) => item.contactName },
    { key: "phone", header: t("common.phone"), render: (item) => <span className="dg-mono">{item.phone}</span>, optional: true },
    { key: "updated", header: t("coordinator.operations.updated"), render: (item) => <Cell main={formatDateTime(item.updatedAt)} sub={item.updatedBy} />, sort: (item) => item.updatedAt, optional: true },
    { key: "status", header: t("common.status"), render: (item) => <Pill tone={item.active ? "good" : "muted"}>{item.active ? t("common.active") : t("coordinator.operations.inactive")}</Pill>, sort: (item) => (item.active ? 0 : 1) },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (item) => (
        <span className="lc-inline-actions" onClick={(event) => event.stopPropagation()}>
          <button type="button" className="ph-btn" onClick={() => setEditing({ id: item.id, draft: toDraft(item) })}>
            {t("common.edit")}
          </button>
          <button type="button" className="ph-link-btn" onClick={() => setPartnerActive(item.id, !item.active, COORDINATOR_NAME)}>
            {item.active ? t("coordinator.operations.deactivate") : t("coordinator.operations.activate")}
          </button>
        </span>
      ),
    },
  ];

  return (
    <main className="ph-main bf-page">
      <PageHead
        icon={Truck}
        title={t("coordinator.operations.logisticsDirectory")}
        summary={t("coordinator.operations.activeCarriersListed", { active: partners.filter((item) => item.active).length, total: partners.length })}
        help={t("coordinator.operations.suppliersBuyersPickCarrierListTransportation")}
        actions={
          <>
            <FilterButton title={t("coordinator.operations.carriers")} defs={defs} values={values} defaults={defaults} onApply={apply} />
            <button type="button" className="ph-btn ph-btn--primary" onClick={() => setEditing({ draft: emptyPartner() })}>
              <Plus size={15} /> {t("coordinator.operations.addCarrier")}
            </button>
          </>
        }
        below={<FilterChips defs={defs} values={values} defaults={defaults} onApply={apply} />}
      />
      <DataTable rows={rows} columns={columns} rowKey={(item) => item.id} initialSort={{ key: "name", dir: "asc" }} noun={[t("coordinator.operations.carrier"), t("coordinator.operations.carriersInline")]} />
      <SideDrawer open={!!editing} title={editing?.id ? t("coordinator.operations.editName", { name: editing.draft.name }) : t("coordinator.operations.addACarrier")} onClose={() => setEditing(null)}>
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
          <strong>{t("coordinator.operations.slaOverdue")}</strong> {t("coordinator.operations.labelDueDueAt", { label: sla.label, dueAt: formatDateTime(sla.dueAt) })}
        </p>
      )}
      <Facts
        items={[
          [t("coordinator.operations.parties"), `${record.tx.supplier} → ${record.tx.buyer}`],
          [t("common.trade"), t("common.quantityAtPrice", { quantity: kg(record.tx.quantity), price: perKg(record.tx.price) })],
          [t("common.termSheet"), `${record.termSheet.termSheetCode} · v${record.termSheet.versionNumber} · ${TERM_SHEET_STATUS_LABEL[record.termSheet.status]}`],
          [t("common.contract"), record.contract ? `${record.contract.contractCode} · ${CONTRACT_STATUS_LABEL[record.contract.status]}` : undefined],
          [t("common.transport"), record.plan ? `${record.plan.carrierName} · ${codeLabel(record.plan.status)}` : undefined],
          [t("common.shipment"), codeLabel(record.shipment.status)],
          [t("coordinator.operations.incidents"), record.shipment.incidents.length ? record.shipment.incidents.map((item) => `${codeLabel(item.type)} (${codeLabel(item.status)})`).join(", ") : undefined],
          [t("common.acceptance"), record.acceptance ? `${ACCEPTANCE_LABEL[record.acceptance.result]} · ${kg(record.acceptance.acceptedQty)}` : undefined],
          [t("common.settlement"), record.settlement ? `${vnd(netAmount(record.settlement))} · ${codeLabel(record.settlement.status)}` : undefined],
          [t("coordinator.operations.payments"), record.obligations.length ? t("coordinator.operations.ofPaid", { paid: record.obligations.filter((item) => item.status === "PAID").length, total: record.obligations.length, overdueNote: overdue.length ? t("coordinator.operations.overdue", { overdue: overdue.length }) : "" }) : undefined],
        ]}
      />
      {canCancelPreActive && (
        <div className="lc-form lc-inset">
          <Field label={t("coordinator.operations.cancelTransactionExceptionBeforeActive")} error={cancelError ?? undefined}>
            <input
              value={cancelReason}
              placeholder={t("coordinator.operations.reasonCancellationReleasesLotQuantity")}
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
              {t("coordinator.operations.cancelTransaction")}
            </button>
          </div>
        </div>
      )}
      <h2>{t("common.history")}</h2>
      <ol className="lc-timeline">
        {[...record.history].reverse().slice(0, 12).map((entry, index) => (
          <li key={index}>
            <time>{formatDateTime(entry.at)}</time>
            <span>
              <strong>{codeLabel(entry.by)}</strong> · {dataLabel(entry.action)}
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
          [t("coordinator.operations.raisedBy"), codeLabel(item.openedBy)],
          [t("common.when"), formatDateTime(item.at)],
          [t("coordinator.operations.whatTheySay"), item.detail],
          [t("coordinator.operations.incident"), incident ? t("coordinator.operations.typeSeverityEvidence", { type: codeLabel(incident.type), severity: codeLabel(incident.severity), evidence: incident.evidence.join(", ") || t("coordinator.operations.none") }) : undefined],
          [t("common.acceptance"), record?.acceptance ? t("coordinator.operations.deliveredAcceptedBuyerSupplier", { deliveredQty: kg(record.acceptance.deliveredQty), acceptedQty: kg(record.acceptance.acceptedQty), discrepancies: record.acceptance.discrepancies.map((d) => d.description).join("; "), supplierNote: record.acceptance.supplierNote ?? "—" }) : undefined],
          [t("common.settlement"), record?.settlement ? t("coordinator.operations.settlementGross", { settlement: vnd(netAmount(record.settlement)), gross: vnd(record.settlement.gross) }) : undefined],
          [t("coordinator.operations.outcome"), item.resolution],
        ]}
      />
      {item.status === "OPEN" && (
        <div className="lc-form">
          {item.kind === "ACCEPTANCE" && record?.acceptance && (
            <Field label={t("coordinator.operations.acceptedQuantitySetKg")} hint={t("coordinator.operations.between0And", { deliveredQty: kg(record.acceptance.deliveredQty) })}>
              <input type="number" value={qty} onChange={(e) => setQty(Number(e.target.value))} />
            </Field>
          )}
          <Field label={t("coordinator.operations.outcomeBothSidesSee")}>
            <textarea rows={3} value={resolution} onChange={(e) => setResolution(e.target.value)} />
          </Field>
          {problem && <p className="bf-form-error">{problem}</p>}
          <div className="bf-actions">
            <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(resolveCase(item.id, resolution, item.kind === "ACCEPTANCE" ? { acceptedQty: qty } : {}))}>
              {t("coordinator.operations.resolveCase")}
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
      <h2>{id ? t("coordinator.operations.editName", { name: initial.name }) : t("coordinator.operations.addACarrier")}</h2>
      <div className="bf-grid">
        <Field label={t("coordinator.common.name")} error={errors.name}>
          <input value={draft.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label={t("coordinator.operations.largestLoadT")} error={errors.capacityTonnes}>
          <input type="number" min={0} value={draft.capacityTonnes || ""} onChange={(e) => set("capacityTonnes", Number(e.target.value))} />
        </Field>
        <Field label={t("coordinator.operations.zonesServed")} error={errors.serviceZones} wide group>
          <div className="bf-checks">
            {ZONES.map((item) => (
              <label key={item.code}>
                <input type="checkbox" checked={draft.serviceZones.includes(item.code)} onChange={() => toggle("serviceZones", item.code)} /> {item.label}
              </label>
            ))}
          </div>
        </Field>
        <Field label={t("coordinator.operations.vehicles")} error={errors.vehicleTypes} wide group>
          <div className="bf-checks">
            {VEHICLE_TYPES.map((item) => (
              <label key={item}>
                <input type="checkbox" checked={draft.vehicleTypes.includes(item)} onChange={() => toggle("vehicleTypes", item)} /> {dataLabel(item)}
              </label>
            ))}
          </div>
        </Field>
        <Field label={t("common.contactPerson")}>
          <input value={draft.contactName} onChange={(e) => set("contactName", e.target.value)} />
        </Field>
        <Field label={t("common.phone")} error={errors.phone}>
          <input value={draft.phone} onChange={(e) => set("phone", e.target.value)} />
        </Field>
        <Field label={t("common.email")} error={errors.email}>
          <input value={draft.email} onChange={(e) => set("email", e.target.value)} />
        </Field>
        <Field label={t("common.website")}>
          <input value={draft.website ?? ""} onChange={(e) => set("website", e.target.value)} />
        </Field>
        <Field label={t("common.note")} wide>
          <input value={draft.note ?? ""} onChange={(e) => set("note", e.target.value)} />
        </Field>
      </div>
      <div className="bf-actions">
        <button type="button" className="ph-btn" onClick={onDone}>
          {t("common.cancel")}
        </button>
        <button type="submit" className="ph-btn ph-btn--primary">
          {t("common.save")}
        </button>
      </div>
    </form>
  );
}

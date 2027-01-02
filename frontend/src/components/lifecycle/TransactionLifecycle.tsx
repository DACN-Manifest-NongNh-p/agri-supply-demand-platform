// What both sides see on a transaction after B3 (BRDs 4–8): term sheet → contract → transportation
// plan → shipment and incidents → delivery and acceptance → settlement → payment. The same component
// serves the buyer and the supplier; `side` decides which actions are offered. Farmora records each
// step; money and trucks move outside it.
import { useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Flag, PackageCheck, Plus, Receipt, Trash2, Truck, Wallet } from "lucide-react";
import { useNow } from "@/components/orders/useNow";
import { useLogisticsPartners } from "@/lib/logisticsDirectory";
import { RULES } from "@/lib/site";
import {
  ACCEPTANCE_LABEL,
  answerAcceptance,
  answerAdjustment,
  answerPlan,
  CARRIER_SOURCE_LABEL,
  confirmPayment,
  confirmSettlement,
  declarePayment,
  DISCREPANCY_LABEL,
  disputeSettlement,
  escalateIncident,
  INCIDENT_LABEL,
  isOverdue,
  netAmount,
  nextStep,
  PLAN_LABEL,
  proposeAdjustment,
  proposePlan,
  recordAcceptance,
  recordEvent,
  reportIncident,
  resolveIncident,
  SHIPMENT_LABEL,
  stageOf,
  STAGES,
  useFulfilment,
  type AcceptanceDraft,
  type AcceptanceResult,
  type Actor,
  type CarrierSource,
  type DiscrepancyType,
  type Fulfilment,
  type IncidentType,
  type PlanDraft,
  type Side,
} from "@/lib/fulfilmentStore";
import { ContractSummaryCard, TermSheetSummaryCard } from "./contract/ContractSummaryCards";
import { Facts, Field, Pill, ReasonDialog, Steps, type Tone } from "@/components/screens/Buyer/ui/parts";
import { formatDateTime } from "@/components/screens/Buyer/model/time";
import "./TransactionLifecycle.css";
import { codeLabel, dataLabel, LOCALE, t } from "@/i18n";

const kg = (value: number) => t("common.quantityInKg", { value: value.toLocaleString(LOCALE) });
const vnd = (value: number) => `${Math.round(value).toLocaleString(LOCALE)} ₫`;
const toInput = (ms: number) => new Date(ms - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const fromInput = (value: string) => (value ? new Date(value).getTime() : 0);

type Ask = { title: string; text: string; label: string; danger?: boolean; noReason?: boolean; run: (reason: string) => string | null };

/** One stage on its own, as the order page opens it. */
export type LifecyclePart = "TRANSPORT" | "ACCEPTANCE" | "PAYMENT";

export function TransactionLifecycle({ code, side, part }: { code: string; side: Side; part?: LifecyclePart }) {
  const record = useFulfilment(code);
  const [ask, setAsk] = useState<Ask | null>(null);
  if (!record) return <p className="ph-empty">{t("fulfilment.preparingTheTermSheet")}</p>;
  const stage = stageOf(record);
  const index = STAGES.findIndex((item) => item.id === stage);
  const step = nextStep(record);
  const mine = step.who === side;

  return (
    <div className="lc">
      {!part && (
      <section className="ph-card bf-verify">
        <Steps steps={STAGES.map((item) => item.label)} current={stage === "COMPLETED" ? STAGES.length : index} />
        <p className={mine ? "lc-next lc-next--you" : "lc-next"} role="status">
          {stage === "COMPLETED" ? <CheckCircle2 size={16} aria-hidden="true" /> : <Flag size={16} aria-hidden="true" />}
          <span>
            <strong>{stage === "COMPLETED" ? t("common.completed") : mine ? t("common.yourTurn") : step.who === "COORDINATOR" ? t("fulfilment.withTheCoordinator") : step.who ? t("fulfilment.waitingForThe", { who: codeLabel(step.who) }) : t("common.next")}:</strong> {step.text}
          </span>
        </p>
      </section>
      )}

      {!part && <TermSheetSummaryCard record={record} side={side} />}
      {!part && record.contract && <ContractSummaryCard record={record} side={side} />}
      {(!part || part === "TRANSPORT") && record.contract?.status === "ACTIVE" && <PlanPanel record={record} side={side} setAsk={setAsk} />}
      {(!part || part === "TRANSPORT") && record.plan?.status === "CONFIRMED" && <ShipmentPanel record={record} side={side} setAsk={setAsk} />}
      {(!part || part === "ACCEPTANCE") && record.shipment.status === "ARRIVED" && <AcceptancePanel record={record} side={side} setAsk={setAsk} />}
      {(!part || part === "PAYMENT") && record.settlement && <SettlementPanel record={record} side={side} setAsk={setAsk} />}
      {(!part || part === "PAYMENT") && record.obligations.length > 0 && <PaymentPanel record={record} side={side} setAsk={setAsk} />}
      {!part && <LifecycleHistory record={record} side={side} />}

      <ReasonDialog
        open={!!ask}
        title={ask?.title ?? ""}
        text={ask?.text ?? ""}
        confirmLabel={ask?.label ?? t("common.confirm")}
        danger={ask?.danger}
        noReason={ask?.noReason}
        onClose={() => setAsk(null)}
        onConfirm={(reason) => {
          const error = ask?.run(reason);
          return error ? { reason: error, form: ask?.noReason ? error : "" } : null;
        }}
      />
    </div>
  );
}

type PanelProps = { record: Fulfilment; side: Side; setAsk: (ask: Ask) => void };

function Panel({ icon, title, brd, status, children }: { icon: ReactNode; title: string; brd: string; status?: ReactNode; children: ReactNode }) {
  return (
    <section className="ph-card bf-section lc-panel">
      <header className="lc-head">
        <h2>
          {icon} {title} <small>{brd}</small>
        </h2>
        {status}
      </header>
      {children}
    </section>
  );
}

function Problem({ text }: { text: string | null }) {
  return text ? (
    <p className="bf-form-error" role="alert">
      <AlertTriangle size={15} aria-hidden="true" /> <span>{text}</span>
    </p>
  ) : null;
}

const tone = (value: string): Tone =>
  ["ACTIVE", "CONFIRMED", "CONFIRMED_WITH_DISPUTE", "ARRIVED", "PAID", "RESOLVED", "ACCEPTED", "FULLY_ACCEPTED"].includes(value)
    ? "good"
    : ["REVISION_REQUESTED", "DISPUTED", "DISCREPANCY_PROCESSING", "IN_PROGRESS", "OVERDUE", "REJECTED"].includes(value)
      ? "bad"
      : value === "DRAFT" || value === "PLANNED"
        ? "muted"
        : "info";

// ── B5 transportation plan ─────────────────────────────────────────────────

function PlanForm({ record, side, onDone }: { record: Fulfilment; side: Side; onDone?: () => void }) {
  const partners = useLogisticsPartners().filter((item) => item.active);
  const [draft, setDraft] = useState<PlanDraft>(() => {
    const start = Date.now() + 24 * 3_600_000;
    return record.plan
      ? { carrierSource: record.plan.carrierSource, carrierName: record.plan.carrierName, vehicle: record.plan.vehicle, driverContact: record.plan.driverContact, pickupLocation: record.plan.pickupLocation, pickupAt: record.plan.pickupAt, deliveryLocation: record.plan.deliveryLocation, etaAt: record.plan.etaAt, note: record.plan.note }
      : { carrierSource: side === "BUYER" ? "BUYER" : "THIRD_PARTY", carrierName: "", vehicle: "", driverContact: "", pickupLocation: side === "SUPPLIER" ? t("fulfilment.packhouseOf", { supplier: record.tx.supplier }) : "", pickupAt: start, deliveryLocation: record.termSheet.additionalTerms.transportation.deliveryLocation, etaAt: start + 8 * 3_600_000 };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof PlanDraft>(key: K, value: PlanDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const chosen = partners.find((item) => item.name === draft.carrierName);
  return (
    <form
      className="lc-form"
      onSubmit={(event) => {
        event.preventDefault();
        const result = proposePlan(record.tx.code, side, draft);
        setErrors(result ?? {});
        if (!result) onDone?.();
      }}
    >
      <div className="bf-grid">
        <Field label={t("fulfilment.whoCarriesTheGoods")} wide>
          <select value={draft.carrierSource} onChange={(e) => setDraft({ ...draft, carrierSource: e.target.value as CarrierSource, carrierName: e.target.value === "THIRD_PARTY" ? "" : e.target.value === "SUPPLIER" ? record.tx.supplier : record.tx.buyer })}>
            {Object.entries(CARRIER_SOURCE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        {draft.carrierSource === "THIRD_PARTY" ? (
          <Field label={t("common.carrier")} error={errors.carrierName} wide hint={chosen ? t("fulfilment.upTBookDirectlyFarmoraDoes", { contactName: chosen.contactName, phone: chosen.phone, vehicleTypes: chosen.vehicleTypes.map((type) => dataLabel(type)).join(", "), capacityTonnes: chosen.capacityTonnes }) : t("fulfilment.listedFarmoraCoordinatorsContactBookCarrier")}>
            <select value={draft.carrierName} onChange={(e) => set("carrierName", e.target.value)}>
              <option value="">{t("fulfilment.chooseACarrier")}</option>
              {partners.map((item) => <option key={item.id} value={item.name}>{item.name} · {item.serviceZones.join(", ")}</option>)}
            </select>
          </Field>
        ) : (
          <Field label={t("fulfilment.carrierName")} error={errors.carrierName} wide>
            <input value={draft.carrierName} onChange={(e) => set("carrierName", e.target.value)} />
          </Field>
        )}
        <Field label={t("common.vehicle")} error={errors.vehicle}>
          <input value={draft.vehicle} placeholder={t("fulfilment.typeAndPlate")} onChange={(e) => set("vehicle", e.target.value)} />
        </Field>
        <Field label={t("fulfilment.contactOnTheDay")} error={errors.driverContact}>
          <input value={draft.driverContact} placeholder={t("fulfilment.namePhone")} onChange={(e) => set("driverContact", e.target.value)} />
        </Field>
        <Field label={t("fulfilment.pickupLocation")} error={errors.pickupLocation}>
          <input value={draft.pickupLocation} onChange={(e) => set("pickupLocation", e.target.value)} />
        </Field>
        <Field label={t("fulfilment.pickupTime")}>
          <input type="datetime-local" value={toInput(draft.pickupAt)} onChange={(e) => set("pickupAt", fromInput(e.target.value))} />
        </Field>
        <Field label={t("common.deliveryLocation")} error={errors.deliveryLocation}>
          <input value={draft.deliveryLocation} onChange={(e) => set("deliveryLocation", e.target.value)} />
        </Field>
        <Field label={t("fulfilment.expectedArrival")} error={errors.etaAt}>
          <input type="datetime-local" value={toInput(draft.etaAt)} onChange={(e) => set("etaAt", fromInput(e.target.value))} />
        </Field>
        <Field label={t("common.note")} wide>
          <input value={draft.note ?? ""} onChange={(e) => set("note", e.target.value)} />
        </Field>
      </div>
      <Problem text={errors.form ?? null} />
      <div className="bf-actions">
        <span className="ph-muted">{t("fulfilment.otherSideHConfirm", { transportPlanConfirmHours: RULES.transportPlanConfirmHours })}</span>
        <button type="submit" className="ph-btn ph-btn--primary">
          {t("fulfilment.proposeThePlan")}
        </button>
      </div>
    </form>
  );
}

function PlanPanel({ record, side, setAsk }: PanelProps) {
  const plan = record.plan;
  const [problem, setProblem] = useState<string | null>(null);
  const canPropose = !plan || (plan.status === "REVISION_REQUESTED" && plan.proposedBy === side);
  return (
    <Panel icon={<Truck size={18} />} title={plan ? t("fulfilment.transportationPlanV", { version: plan.version }) : t("fulfilment.transportationPlan")} brd="B5" status={plan && <Pill tone={tone(plan.status)}>{PLAN_LABEL[plan.status]}</Pill>}>
      {plan?.requestNote && plan.status === "REVISION_REQUESTED" && <p className="bf-callout bf-callout--warn">{t("fulfilment.actorAskedRequestNote", { actor: actorName(plan.proposedBy === "BUYER" ? "SUPPLIER" : "BUYER", side), requestNote: plan.requestNote })}</p>}
      {plan && !canPropose && (
        <Facts
          items={[
            [t("fulfilment.proposedBy"), actorName(plan.proposedBy, side)],
            [t("common.carrier"), `${plan.carrierName} (${CARRIER_SOURCE_LABEL[plan.carrierSource].toLowerCase()})`],
            [t("common.vehicle"), plan.vehicle],
            [t("common.contact"), plan.driverContact],
            [t("fulfilment.pickup"), `${plan.pickupLocation}, ${formatDateTime(plan.pickupAt)}`],
            [t("common.delivery"), t("fulfilment.deliveryLocationExpectedEtaAt", { deliveryLocation: plan.deliveryLocation, etaAt: formatDateTime(plan.etaAt) })],
            [t("common.note"), plan.note],
          ]}
        />
      )}
      {canPropose && (
        <>
          {!plan && <p className="ph-muted">{t("fulfilment.eitherSideProposesHowGoodsTravel")}</p>}
          <PlanForm key={plan?.version ?? 0} record={record} side={side} />
        </>
      )}
      {plan?.status === "PENDING_CONFIRMATION" && plan.proposedBy !== side && (
        <div className="bf-actions">
          <button type="button" className="ph-btn" onClick={() => setAsk({ title: t("fulfilment.askForChanges"), text: t("fulfilment.sayShouldChangePlan"), label: t("common.send"), run: (note) => answerPlan(record.tx.code, side, false, note) })}>
            {t("fulfilment.askForChanges")}
          </button>
          <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(answerPlan(record.tx.code, side, true))}>
            {t("fulfilment.confirmThePlan")}
          </button>
        </div>
      )}
      {plan?.status === "PENDING_CONFIRMATION" && plan.proposedBy === side && <p className="ph-muted">{t("fulfilment.waitingOtherSideConfirm")}</p>}
      <Problem text={problem} />
    </Panel>
  );
}

// ── B6 tracking and incidents ──────────────────────────────────────────────

function ShipmentPanel({ record, side, setAsk }: PanelProps) {
  const s = record.shipment;
  const [problem, setProblem] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [incident, setIncident] = useState<{ type: IncidentType; severity: "LOW" | "MEDIUM" | "HIGH"; description: string; evidence: string }>({ type: "DELIVERY_DELAY", severity: "MEDIUM", description: "", evidence: "" });
  const now = useNow(30_000);
  const late = s.status === "DEPARTED" && record.plan && now > record.plan.etaAt;
  return (
    <Panel icon={<Truck size={18} />} title={t("common.shipment")} brd="B6" status={<Pill tone={late ? "bad" : tone(s.status)}>{late ? t("fulfilment.pastExpectedArrival") : SHIPMENT_LABEL[s.status]}</Pill>}>
      <p className="ph-muted">{t("fulfilment.updatesEnteredTwoSidesFarmoraDoes")}</p>
      {s.events.length > 0 && (
        <ol className="lc-timeline">
          {s.events.map((item) => (
            <li key={item.id} className={`lc-ev lc-ev--${item.kind.toLowerCase()}`}>
              <time>{formatDateTime(item.at)}</time>
              <span>
                <strong>{actorName(item.by, side)}</strong> · {item.note}
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="bf-actions">
        {side === "SUPPLIER" && s.status === "PLANNED" && (
          <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(recordEvent(record.tx.code, side, "DEPARTED", t("fulfilment.loadedAndDeparted")))}>
            {t("fulfilment.recordDeparture")}
          </button>
        )}
        {s.status === "DEPARTED" && (
          <>
            <button type="button" className="ph-btn" onClick={() => setAsk({ title: t("fulfilment.progressUpdate"), text: t("fulfilment.whereShipmentBothSidesSee"), label: t("fulfilment.addUpdate"), run: (note) => recordEvent(record.tx.code, side, "IN_TRANSIT", note) })}>
              {t("fulfilment.addUpdate")}
            </button>
            {side === "BUYER" && (
              <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(recordEvent(record.tx.code, side, "ARRIVED", t("fulfilment.arrivedDeliveryPoint")))}>
                {t("fulfilment.recordArrival")}
              </button>
            )}
          </>
        )}
        {s.status !== "ARRIVED" && (
          <button type="button" className="ph-btn" onClick={() => setReporting(!reporting)}>
            <AlertTriangle size={14} /> {t("fulfilment.reportAnIncident")}
          </button>
        )}
      </div>
      {reporting && (
        <form
          className="lc-form lc-inset"
          onSubmit={(event) => {
            event.preventDefault();
            const error = reportIncident(record.tx.code, side, { type: incident.type, severity: incident.severity, description: incident.description, evidence: incident.evidence ? [incident.evidence] : [] });
            setProblem(error);
            if (!error) {
              setReporting(false);
              setIncident({ type: "DELIVERY_DELAY", severity: "MEDIUM", description: "", evidence: "" });
            }
          }}
        >
          <div className="bf-grid">
            <Field label={t("common.type")}>
              <select value={incident.type} onChange={(e) => setIncident({ ...incident, type: e.target.value as IncidentType })}>
                {Object.entries(INCIDENT_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
            <Field label={t("fulfilment.severity")}>
              <select value={incident.severity} onChange={(e) => setIncident({ ...incident, severity: e.target.value as "LOW" })}>
                <option value="LOW">{t("fulfilment.low")}</option>
                <option value="MEDIUM">{t("fulfilment.medium")}</option>
                <option value="HIGH">{t("fulfilment.high")}</option>
              </select>
            </Field>
            <Field label={t("fulfilment.whatHappened")} wide>
              <textarea rows={2} value={incident.description} onChange={(e) => setIncident({ ...incident, description: e.target.value })} />
            </Field>
            <Field label={t("fulfilment.evidenceFileName")} hint={t("fulfilment.photosDocumentsUpMbEach", { maxEvidenceFileSizeMb: RULES.maxEvidenceFileSizeMb })} wide>
              <input type="file" onChange={(e) => setIncident({ ...incident, evidence: e.target.files?.[0]?.name ?? "" })} />
            </Field>
          </div>
          <div className="bf-actions">
            <button type="button" className="ph-btn" onClick={() => setReporting(false)}>
              {t("common.cancel")}
            </button>
            <button type="submit" className="ph-btn ph-btn--primary">
              {t("common.report")}
            </button>
          </div>
        </form>
      )}
      {s.incidents.length > 0 && (
        <ul className="lc-items">
          {s.incidents.map((item) => (
            <li key={item.id}>
              <Pill tone={tone(item.status)}>{codeLabel(item.status)}</Pill> <strong>{INCIDENT_LABEL[item.type]}</strong> ({codeLabel(item.severity)}) · {actorName(item.by, side)}, {formatDateTime(item.at)}
              <p>{item.description}</p>
              {item.evidence.length > 0 && <small>{t("fulfilment.evidence", { evidence: item.evidence.join(", ") })}</small>}
              {item.resolution && <small> {t("fulfilment.outcomeResolution", { resolution: item.resolution })}</small>}
              {item.status === "OPEN" && (
                <span className="lc-inline-actions">
                  <button type="button" className="ph-link-btn" onClick={() => setAsk({ title: t("fulfilment.markAsHandled"), text: t("fulfilment.howWasItHandled"), label: t("fulfilment.resolve"), run: (note) => resolveIncident(record.tx.code, item.id, side, note) })}>
                    {t("fulfilment.markHandled")}
                  </button>
                  <button type="button" className="ph-link-btn" onClick={() => setProblem(escalateIncident(record.tx.code, item.id, side))}>
                    {t("fulfilment.escalateToCoordinator")}
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <Problem text={problem} />
    </Panel>
  );
}

// ── B7 delivery and acceptance ─────────────────────────────────────────────

function AcceptanceForm({ record }: { record: Fulfilment }) {
  const criteria = record.termSheet.additionalTerms.acceptance.criteria.filter((item) => item.trim());
  const [draft, setDraft] = useState<AcceptanceDraft>({ deliveredQty: record.tx.quantity, checks: criteria.map((criterion) => ({ criterion, passed: true })), result: "FULLY_ACCEPTED", acceptedQty: record.tx.quantity, discrepancies: [], evidence: [], note: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof AcceptanceDraft>(key: K, value: AcceptanceDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  return (
    <form
      className="lc-form"
      onSubmit={(event) => {
        event.preventDefault();
        setErrors(recordAcceptance(record.tx.code, draft) ?? {});
      }}
    >
      <p className="ph-muted">{t("fulfilment.checkGoodsAgainstContractsAcceptanceCriteria", { acceptanceWindowHours: RULES.acceptanceWindowHours, tolerancePercent: record.termSheet.additionalTerms.acceptance.tolerancePercent, toleranceQuantity: kg(Math.floor((record.termSheet.additionalTerms.acceptance.tolerancePercent / 100) * record.tx.quantity)) })}</p>
      <div className="bf-grid">
        <Field label={t("fulfilment.quantityDeliveredKg")} error={errors.deliveredQty}>
          <input type="number" min={0} value={draft.deliveredQty} onChange={(e) => set("deliveredQty", Number(e.target.value))} />
        </Field>
        <Field label={t("common.result")} error={errors.result}>
          <select
            value={draft.result}
            onChange={(e) => {
              const result = e.target.value as AcceptanceResult;
              setDraft({ ...draft, result, acceptedQty: result === "FULLY_ACCEPTED" ? draft.deliveredQty : result === "REJECTED" ? 0 : draft.acceptedQty });
            }}
          >
            {Object.entries(ACCEPTANCE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <Field label={t("fulfilment.quantityAcceptedKg")} error={errors.acceptedQty}>
          <input type="number" min={0} value={draft.acceptedQty} disabled={draft.result !== "PARTIALLY_ACCEPTED"} onChange={(e) => set("acceptedQty", Number(e.target.value))} />
        </Field>
        <Field label={t("common.acceptanceCriteria")} wide group>
          <div className="bf-checks">
            {draft.checks.map((item, i) => (
              <label key={item.criterion}>
                <input type="checkbox" checked={item.passed} onChange={(e) => set("checks", draft.checks.map((x, j) => (j === i ? { ...x, passed: e.target.checked } : x)))} /> {item.criterion}
              </label>
            ))}
          </div>
        </Field>
        <Field label={t("fulfilment.discrepancies")} error={errors.discrepancies} wide group>
          <div className="lc-rows">
            {draft.discrepancies.map((item, i) => (
              <div key={i} className="lc-row">
                <select aria-label={t("common.type")} value={item.type} onChange={(e) => set("discrepancies", draft.discrepancies.map((x, j) => (j === i ? { ...x, type: e.target.value as DiscrepancyType } : x)))}>
                  {Object.entries(DISCREPANCY_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                <input aria-label={t("common.quantityKg")} type="number" min={0} value={item.quantity} onChange={(e) => set("discrepancies", draft.discrepancies.map((x, j) => (j === i ? { ...x, quantity: Number(e.target.value) } : x)))} />
                <span>{t("common.kg")}</span>
                <input aria-label={t("common.description")} value={item.description} placeholder={t("fulfilment.whatIsWrong")} onChange={(e) => set("discrepancies", draft.discrepancies.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
                <button type="button" className="ph-btn ph-btn--icon" aria-label={t("fulfilment.remove")} onClick={() => set("discrepancies", draft.discrepancies.filter((_, j) => j !== i))}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <button type="button" className="ph-link-btn" onClick={() => set("discrepancies", [...draft.discrepancies, { type: "QUANTITY_DISCREPANCY", quantity: 0, description: "" }])}>
              <Plus size={14} /> {t("fulfilment.addDiscrepancy")}
            </button>
          </div>
        </Field>
        <Field label={t("common.evidence")} error={errors.evidence} hint={draft.evidence.length ? draft.evidence.join(", ") : t("fulfilment.photosSignedDeliveryNoteUpMb", { maxEvidenceFileSizeMb: RULES.maxEvidenceFileSizeMb })} wide>
          <input type="file" multiple onChange={(e) => set("evidence", [...draft.evidence, ...Array.from(e.target.files ?? []).map((file) => file.name)])} />
        </Field>
        <Field label={t("common.note")} wide>
          <input value={draft.note ?? ""} onChange={(e) => set("note", e.target.value)} />
        </Field>
      </div>
      <Problem text={errors.form ?? null} />
      <div className="bf-actions">
        <button type="submit" className="ph-btn ph-btn--primary">
          {t("fulfilment.recordAcceptance")}
        </button>
      </div>
    </form>
  );
}

function AcceptancePanel({ record, side, setAsk }: PanelProps) {
  const a = record.acceptance;
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Panel icon={<PackageCheck size={18} />} title={t("fulfilment.deliveryAndAcceptance")} brd="B7" status={a && <Pill tone={tone(a.status === "INSPECTED" ? "SUBMITTED" : a.status)}>{a.status === "INSPECTED" ? t("fulfilment.waitingForTheSupplier") : a.status === "CONFIRMED" ? t("fulfilment.agreed") : a.status === "DISCREPANCY_PROCESSING" ? t("fulfilment.disputed") : t("fulfilment.resolvedByCoordinator")}</Pill>}>
      {!a && side === "BUYER" && <AcceptanceForm record={record} />}
      {!a && side === "SUPPLIER" && <p className="ph-muted">{t("fulfilment.goodsArrivedBuyerChecksRecordsResult")}</p>}
      {a && (
        <>
          <Facts
            items={[
              [t("common.received"), formatDateTime(a.receivedAt)],
              [t("common.delivered"), kg(a.deliveredQty)],
              [t("common.result"), t("fulfilment.acceptanceAcceptedQtyAccepted", { acceptance: ACCEPTANCE_LABEL[a.result], acceptedQty: kg(a.acceptedQty) })],
              [t("common.criteria"), <ul key="c" className="lc-list">{a.checks.map((item) => <li key={item.criterion} className={item.passed ? undefined : "lc-fail"}>{item.passed ? "✓" : "✗"} {item.criterion}</li>)}</ul>],
              [t("fulfilment.discrepancies"), a.discrepancies.length ? <ul key="d" className="lc-list">{a.discrepancies.map((item, i) => <li key={i}>{DISCREPANCY_LABEL[item.type]}: {kg(item.quantity)} · {item.description}</li>)}</ul> : t("common.none")],
              [t("common.evidence"), a.evidence.join(", ")],
              [t("fulfilment.buyersNote"), a.note],
              [t("fulfilment.suppliersAnswer"), a.supplierNote],
              [t("fulfilment.coordinatorsDecision"), a.resolution],
            ]}
          />
          {side === "SUPPLIER" && a.status === "INSPECTED" && (
            <div className="bf-actions">
              <span className="ph-muted">{t("fulfilment.answerWithinH", { discrepancyResponseHours: RULES.discrepancyResponseHours })}</span>
              <button type="button" className="ph-btn" onClick={() => setAsk({ title: t("fulfilment.disputeTheResult"), text: t("fulfilment.coordinatorReviewsBothSidesEvidenceSets"), label: t("fulfilment.dispute"), danger: true, run: (note) => answerAcceptance(record.tx.code, false, note) })}>
                {t("fulfilment.dispute")}
              </button>
              <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(answerAcceptance(record.tx.code, true))}>
                {t("fulfilment.agreeWithTheResult")}
              </button>
            </div>
          )}
        </>
      )}
      <Problem text={problem} />
    </Panel>
  );
}

// ── B8 settlement ──────────────────────────────────────────────────────────

function SettlementPanel({ record, side, setAsk }: PanelProps) {
  const s = record.settlement!;
  const [problem, setProblem] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [adj, setAdj] = useState<{ kind: "DEDUCTION" | "ADDITION"; amount: number; reason: string }>({ kind: "DEDUCTION", amount: 0, reason: "" });
  const mineConfirmed = side === "BUYER" ? s.buyerConfirmedAt : s.supplierConfirmedAt;
  return (
    <Panel icon={<Receipt size={18} />} title={t("common.settlement")} brd="B8" status={<Pill tone={tone(s.status)}>{s.status === "PENDING_CONFIRMATION" ? t("fulfilment.waitingForConfirmation") : s.status === "CONFIRMED" ? t("common.confirmed") : t("fulfilment.disputed")}</Pill>}>
      <table className="at-table lc-money">
        <tbody>
          <tr>
            <td>
              {t("fulfilment.acceptedPerKg", { acceptedQty: kg(s.acceptedQty), unitPrice: s.unitPrice.toLocaleString(LOCALE) })}
            </td>
            <td className="at-num">{vnd(s.gross)}</td>
          </tr>
          {s.adjustments.map((item) => (
            <tr key={item.id} className={item.status === "REJECTED" ? "lc-struck" : undefined}>
              <td>
                {item.kind === "DEDUCTION" ? t("fulfilment.deduction") : t("fulfilment.addition")}: {item.reason} <small>({actorName(item.by, side)}, {codeLabel(item.status)})</small>
                {item.status === "PROPOSED" && item.by !== side && (
                  <span className="lc-inline-actions">
                    <button type="button" className="ph-link-btn" onClick={() => setProblem(answerAdjustment(record.tx.code, item.id, side, true))}>
                      {t("common.accept")}
                    </button>
                    <button type="button" className="ph-link-btn" onClick={() => setProblem(answerAdjustment(record.tx.code, item.id, side, false))}>
                      {t("common.reject")}
                    </button>
                  </span>
                )}
              </td>
              <td className="at-num">
                {item.kind === "DEDUCTION" ? "−" : "+"}
                {vnd(item.amount)}
              </td>
            </tr>
          ))}
          <tr className="lc-total">
            <td>
              <strong>{t("fulfilment.amountDue")}</strong>
            </td>
            <td className="at-num">
              <strong>{vnd(netAmount(s))}</strong>
            </td>
          </tr>
        </tbody>
      </table>
      <Facts
        items={[
          [t("fulfilment.buyerConfirmed"), s.buyerConfirmedAt ? formatDateTime(s.buyerConfirmedAt) : t("fulfilment.notYet")],
          [t("common.supplierConfirmed"), s.supplierConfirmedAt ? formatDateTime(s.supplierConfirmedAt) : t("fulfilment.notYet")],
        ]}
      />
      {s.status === "PENDING_CONFIRMATION" && (
        <>
          <div className="bf-actions">
            <button type="button" className="ph-btn" onClick={() => setAdding(!adding)}>
              <Plus size={14} /> {t("fulfilment.proposeAnAdjustment")}
            </button>
            <button type="button" className="ph-btn" onClick={() => setAsk({ title: t("fulfilment.disputeTheSettlement"), text: t("fulfilment.coordinatorReviewsAmountBothSides"), label: t("fulfilment.dispute"), danger: true, run: (note) => disputeSettlement(record.tx.code, side, note) })}>
              {t("fulfilment.dispute")}
            </button>
            {!mineConfirmed && (
              <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(confirmSettlement(record.tx.code, side))}>
                {t("fulfilment.confirmAmount", { amount: vnd(netAmount(s)) })}
              </button>
            )}
          </div>
          {adding && (
            <form
              className="lc-form lc-inset"
              onSubmit={(event) => {
                event.preventDefault();
                const error = proposeAdjustment(record.tx.code, side, adj);
                setProblem(error);
                if (!error) {
                  setAdding(false);
                  setAdj({ kind: "DEDUCTION", amount: 0, reason: "" });
                }
              }}
            >
              <div className="bf-grid">
                <Field label={t("common.kind")}>
                  <select value={adj.kind} onChange={(e) => setAdj({ ...adj, kind: e.target.value as "DEDUCTION" })}>
                    <option value="DEDUCTION">{t("fulfilment.deduction")}</option>
                    <option value="ADDITION">{t("fulfilment.addition")}</option>
                  </select>
                </Field>
                <Field label={t("fulfilment.amountInDong")}>
                  <input type="number" min={0} value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: Number(e.target.value) })} />
                </Field>
                <Field label={t("fulfilment.reasonEGPenaltyClauseExtra")} wide>
                  <input value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })} />
                </Field>
              </div>
              <div className="bf-actions">
                <button type="submit" className="ph-btn ph-btn--primary">
                  {t("common.propose")}
                </button>
              </div>
            </form>
          )}
          <p className="ph-muted">{t("fulfilment.bothSidesConfirmWithinHNew", { settlementConfirmHours: RULES.settlementConfirmHours })}</p>
        </>
      )}
      <Problem text={problem} />
    </Panel>
  );
}

// ── B8 payment ─────────────────────────────────────────────────────────────

function PaymentPanel({ record, side, setAsk }: PanelProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const [declaring, setDeclaring] = useState<string | null>(null);
  const [form, setForm] = useState(() => ({ reference: "", evidence: "", paidAt: toInput(Date.now()) }));
  const now = useNow(60_000);
  const paid = record.obligations.filter((item) => item.status === "PAID").reduce((sum, item) => sum + item.amount, 0);
  const total = record.obligations.reduce((sum, item) => sum + item.amount, 0);
  return (
    <Panel icon={<Wallet size={18} />} title={t("common.payment")} brd="B8" status={<Pill tone={paid === total ? "good" : "info"}>{t("fulfilment.ofPaid", { paid: vnd(paid), total: vnd(total) })}</Pill>}>
      <p className="ph-muted">{t("fulfilment.buyerPaysOutsideFarmoraDeclaresEach", { paymentReminderDays: RULES.paymentReminderDays })}</p>
      <table className="at-table">
        <thead>
          <tr>
            <th>{t("fulfilment.obligation")}</th>
            <th>{t("common.due")}</th>
            <th className="at-num">{t("fulfilment.amount")}</th>
            <th>{t("common.status")}</th>
            <th aria-label={t("common.action")} />
          </tr>
        </thead>
        <tbody>
          {record.obligations.map((item) => {
            const overdue = isOverdue(item, now);
            return (
              <tr key={item.id}>
                <td>
                  <strong>{item.label}</strong>
                  {item.declaration && (
                    <small className="lc-block">
                      {t("fulfilment.declaredRef", { paidAt: formatDateTime(item.declaration.paidAt), reference: item.declaration.reference, evidence: item.declaration.evidence })}
                    </small>
                  )}
                </td>
                <td>{formatDateTime(item.dueAt)}</td>
                <td className="at-num">{vnd(item.amount)}</td>
                <td>
                  <Pill tone={overdue ? "bad" : tone(item.status)}>{overdue ? t("common.overdue") : item.status === "PAID" ? t("fulfilment.paid") : item.declaration ? t("fulfilment.declared") : t("fulfilment.toPay")}</Pill>
                </td>
                <td className="at-action">
                  {side === "BUYER" && item.status === "PENDING" && (
                    <button type="button" className="ph-btn ph-btn--primary" onClick={() => setDeclaring(declaring === item.id ? null : item.id)}>
                      {t("fulfilment.declarePayment")}
                    </button>
                  )}
                  {side === "SUPPLIER" && item.status === "PENDING" && item.declaration && (
                    <span className="lc-inline-actions">
                      <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(confirmPayment(record.tx.code, item.id, true))}>
                        {t("fulfilment.confirmReceived")}
                      </button>
                      <button type="button" className="ph-link-btn" onClick={() => setAsk({ title: t("fulfilment.paymentNotReceived"), text: t("fulfilment.tellBuyerDoesNotMatchDeclare"), label: t("common.send"), danger: true, run: (note) => confirmPayment(record.tx.code, item.id, false, note) })}>
                        {t("fulfilment.notReceived")}
                      </button>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {declaring && (
        <form
          className="lc-form lc-inset"
          onSubmit={(event) => {
            event.preventDefault();
            const item = record.obligations.find((entry) => entry.id === declaring)!;
            const error = declarePayment(record.tx.code, declaring, { amount: item.amount, paidAt: fromInput(form.paidAt), reference: form.reference, evidence: form.evidence });
            setProblem(error);
            if (!error) {
              setDeclaring(null);
              setForm({ reference: "", evidence: "", paidAt: toInput(Date.now()) });
            }
          }}
        >
          <div className="bf-grid">
            <Field label={t("fulfilment.paidOn")}>
              <input type="datetime-local" value={form.paidAt} onChange={(e) => setForm({ ...form, paidAt: e.target.value })} />
            </Field>
            <Field label={t("fulfilment.bankReference")}>
              <input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
            </Field>
            <Field label={t("fulfilment.transferSlip")} hint={form.evidence || undefined} wide>
              <input type="file" onChange={(e) => setForm({ ...form, evidence: e.target.files?.[0]?.name ?? "" })} />
            </Field>
          </div>
          <div className="bf-actions">
            <button type="button" className="ph-btn" onClick={() => setDeclaring(null)}>
              {t("common.cancel")}
            </button>
            <button type="submit" className="ph-btn ph-btn--primary">
              {t("fulfilment.declareAmount", { amount: vnd(record.obligations.find((entry) => entry.id === declaring)?.amount ?? 0) })}
            </button>
          </div>
        </form>
      )}
      <Problem text={problem} />
    </Panel>
  );
}

// ── history ────────────────────────────────────────────────────────────────

function actorName(by: Actor, side: Side) {
  if (by === side) return t("common.you");
  return { BUYER: t("common.buyer"), SUPPLIER: t("common.supplier"), COORDINATOR: t("common.coordinator"), SYSTEM: t("common.farmora") }[by];
}

function LifecycleHistory({ record, side }: { record: Fulfilment; side: Side }) {
  return (
    <section className="ph-card bf-history" aria-label={t("fulfilment.transactionHistory")}>
      <h2>{t("common.history")}</h2>
      <ol>
        {[...record.history].reverse().map((entry, index) => (
          <li key={`${entry.at}-${index}`}>
            <time>{formatDateTime(entry.at)}</time>
            <span>
              <strong>{actorName(entry.by, side)}</strong> · {dataLabel(entry.action)}
              {entry.note && <small>{entry.note}</small>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

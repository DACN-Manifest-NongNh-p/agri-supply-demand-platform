// B3.1 buyer-led procurement, supplier side: browse published demands, submit a proposal from a lot,
// answer the buyer's negotiation rounds and confirm (or decline) an award within the window.
import { useState } from "react";
import { useNow } from "@/components/orders/useNow";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Megaphone } from "lucide-react";
import { Facts, Field, History, PageHead, Pill, ReasonDialog, TimeLeft } from "../Buyer/ui/parts";
import { kg, perKg } from "../Buyer/ui/format";
import { CRITERIA_LABEL } from "../Buyer/model/catalog";
import { formatDate, formatDateTime } from "../Buyer/model/time";
import {
  answerAward,
  answerRound,
  counterRound,
  DELIVERY_METHODS,
  submitProposal,
  useSupplierData,
  withdrawProposal,
  type ProposalDraft,
} from "./model/store";
import type { MyProposal, OpenDemand } from "./model/types";
import { FormProblem, SellingGate } from "./ui";
import { proposalState } from "./labels";
import { lotApi } from "@/lib/supply/api";
import { useResource } from "@/lib/verification/api";
import { codeLabel, dataLabel, t } from "@/i18n";

export function DemandsPage() {
  const data = useSupplierData();
  const mine = (code: string) => data.proposals.find((item) => item.demandCode === code && item.status !== "WITHDRAWN");
  const mineLots = useResource(() => lotApi.list(), []);
  const crops = new Set((mineLots.data ?? []).filter((lot) => lot.offering).map((lot) => lot.productName));
  return (
    <main className="ph-main bf-page">
      <PageHead
        icon={Megaphone}
        title={t("supplier.demands.demandsFromBuyers")}
        summary={t("supplier.demands.openProposalsSubmitted", { demands: data.demands.filter((demand) => demand.status === "PUBLISHED").length, proposals: data.proposals.filter((item) => item.status === "SUBMITTED").length })}
        help={t("supplier.demands.buyersPublishNeedQuantityDeliveryWindow")}
      />
      <section className="ph-card bo-panel">
        {data.demands.length === 0 ? (
          <p className="ph-empty">{t("supplier.demands.noDemandsRightNow")}</p>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>{t("common.demand")}</th>
                  <th>{t("common.buyer")}</th>
                  <th className="at-num">{t("common.quantity")}</th>
                  <th>{t("common.delivery")}</th>
                  <th>{t("supplier.common.deadline")}</th>
                  <th>{t("supplier.demands.yourProposal")}</th>
                </tr>
              </thead>
              <tbody>
                {data.demands.map((demand) => {
                  const proposal = mine(demand.code);
                  const state = proposal && proposalState(proposal);
                  return (
                    <tr key={demand.code}>
                      <td>
                        <Link to={`/supplier/demands/${demand.code}`} className="at-product">
                          <strong>{demand.title}</strong>
                          <span>
                            {demand.code} · {dataLabel(demand.crop)}
                            {demand.variety ? ` · ${dataLabel(demand.variety)}` : ""}
                            {demand.grade ? t("supplier.demands.grade", { grade: demand.grade }) : ""}
                            {crops.has(demand.crop) ? t("supplier.demands.matchingLot") : ""}
                          </span>
                        </Link>
                      </td>
                      <td className="at-plain">{demand.buyer}</td>
                      <td className="at-num">{kg(demand.quantity)}</td>
                      <td className="at-plain">
                        {formatDate(demand.deliveryFrom, false)} – {formatDate(demand.deliveryTo, false)}
                      </td>
                      <td className="at-plain">{demand.status === "PUBLISHED" ? <TimeLeft until={demand.deadline} passed={t("common.closed")} /> : codeLabel(demand.status)}</td>
                      <td>{state ? <Pill tone={state.tone}>{state.label}</Pill> : demand.status === "PUBLISHED" ? <Link to={`/supplier/demands/${demand.code}`}>{t("common.propose")}</Link> : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export function DemandDetailPage() {
  const { code } = useParams();
  const data = useSupplierData();
  const demand = data.demands.find((item) => item.code === code);
  const now = useNow(30_000);
  const proposal = data.proposals.find((item) => item.demandCode === code && item.status !== "WITHDRAWN");
  if (!demand) {
    return (
      <main className="ph-main">
        <Link to="/supplier/demands" className="ph-back">
          <ArrowLeft size={16} /> {t("common.demands")}
        </Link>
        <p className="ph-empty">{t("common.demand")} {code} {t("common.wasNotFound")}</p>
      </main>
    );
  }
  const open = demand.status === "PUBLISHED" && now < demand.deadline;
  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/demands" className="ph-back">
        <ArrowLeft size={16} /> {t("common.demands")}
      </Link>
      <PageHead eyebrow={t("supplier.demands.demandCodeBuyer", { code: demand.code, buyer: demand.buyer })} title={demand.title} summary={t("supplier.demands.quantityCropToDeliveryLocation", { quantity: kg(demand.quantity), crop: dataLabel(demand.crop).toLowerCase(), deliveryLocation: demand.deliveryLocation })} actions={open ? <Pill tone="info">{t("supplier.demands.open")} <TimeLeft until={demand.deadline} /></Pill> : <Pill tone="muted">{codeLabel(demand.status)}</Pill>} />
      <div className="bf-columns">
        <div className="bf-col-main">
          {proposal ? <ProposalCard demand={demand} proposal={proposal} open={open} /> : open ? <ProposalForm demand={demand} /> : <p className="ph-empty">{t("supplier.demands.demandNoLongerTakesProposals")}</p>}
        </div>
        <aside className="bf-col-side">
          <section className="ph-card bf-sticky">
            <h2>{t("supplier.demands.whatTheBuyerNeeds")}</h2>
            <Facts
              items={[
                [t("common.product"), `${dataLabel(demand.crop)}${demand.variety ? ` · ${dataLabel(demand.variety)}` : ""}${demand.grade ? t("supplier.demands.gradeOrBetter", { grade: demand.grade }) : ""}`],
                [t("common.quantity"), kg(demand.quantity)],
                [t("common.delivery"), `${demand.deliveryLocation}, ${formatDate(demand.deliveryFrom, false)} – ${formatDate(demand.deliveryTo, false)}`],
                [t("common.certifications"), demand.certifications.join(", ")],
                [t("common.evaluation"), demand.criteria.map((item) => `${CRITERIA_LABEL[item.type]} ${item.weight} %`).join(" · ")],
                [t("supplier.common.deadline"), formatDateTime(demand.deadline)],
                [t("common.notes"), demand.notes],
              ]}
            />
          </section>
        </aside>
      </div>
    </main>
  );
}

function ProposalForm({ demand, proposal }: { demand: OpenDemand; proposal?: MyProposal }) {
  // The supplier's own lots of this product that are on offer, from the backend.
  const mine = useResource(() => lotApi.list(), []);
  const lots = (mine.data ?? []).filter((lot) => lot.offering && lot.productName === demand.crop && (!demand.variety || lot.varietyName === demand.variety));
  const [draft, setDraft] = useState<ProposalDraft>(proposal ? { lotId: proposal.lotId ?? "", quantity: proposal.quantity, price: proposal.price, deliveryDate: proposal.deliveryDate, deliveryMethod: proposal.deliveryMethod, terms: proposal.terms } : { lotId: "", quantity: 0, price: 0, deliveryDate: demand.deliveryFrom, deliveryMethod: "SUPPLIER_DELIVERY", terms: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ProposalDraft>(key: K, value: ProposalDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const lot = lots.find((item) => item.id === draft.lotId);
  return (
    <form
      className="ph-card bf-section lc-form"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        const result = await submitProposal(demand.code, draft);
        setBusy(false);
        setErrors(result.ok ? {} : result.errors);
        setSent(result.ok);
      }}
    >
      <h2>{proposal ? t("supplier.demands.editYourProposal") : t("supplier.demands.yourProposal")}</h2>
      <SellingGate />
      {mine.data && lots.length === 0 && <p className="bf-callout bf-callout--warn">{t("supplier.demands.noPublishedLotFreeKilograms", { crop: dataLabel(demand.crop).toLowerCase(), variety: demand.variety ? ` (${dataLabel(demand.variety)})` : "" })}</p>}
      <div className="bf-grid">
        <Field label={t("supplier.demands.fromLot")} error={errors.lotCode}>
          <select value={draft.lotId} onChange={(e) => set("lotId", e.target.value)}>
            <option value="">{t("common.choose")}</option>
            {lots.map((item) => <option key={item.id} value={item.id}>{t("supplier.demands.lotCodeVarietyNameGradeAvailableQuantityFree", { lotCode: item.lotCode, varietyName: dataLabel(item.varietyName), grade: item.gradeName ? ` · ${item.gradeName}` : "", availableQuantity: kg(Number(item.availableQuantity)) })}</option>)}
          </select>
        </Field>
        <Field label={t("common.quantityKg")} error={errors.quantity} hint={lot ? t("supplier.demands.freeBuyerAsks", { availableQuantity: kg(Number(lot.availableQuantity)), quantity: kg(demand.quantity) }) : undefined}>
          <input type="number" min={0} value={draft.quantity || ""} onChange={(e) => set("quantity", Number(e.target.value))} />
        </Field>
        <Field label={t("supplier.demands.pricePerKg")} error={errors.price}>
          <input type="number" min={0} value={draft.price || ""} onChange={(e) => set("price", Number(e.target.value))} />
        </Field>
        <Field label={t("supplier.demands.deliveryDate")} error={errors.deliveryDate}>
          <input type="date" min={demand.deliveryFrom} max={demand.deliveryTo} value={draft.deliveryDate} onChange={(e) => set("deliveryDate", e.target.value)} />
        </Field>
        <Field label={t("common.deliveryMethod")}>
          <select value={draft.deliveryMethod} onChange={(e) => set("deliveryMethod", e.target.value as ProposalDraft["deliveryMethod"])}>
            {DELIVERY_METHODS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </Field>
        <Field label={t("supplier.demands.otherTermsOptional")} wide>
          <input value={draft.terms ?? ""} onChange={(e) => set("terms", e.target.value)} />
        </Field>
      </div>
      <FormProblem errors={errors} />
      <div className="bf-actions">
        {sent && <span className="ph-muted">{t("supplier.demands.savedEditUntilDeadline")}</span>}
        <button type="submit" className="ph-btn ph-btn--primary" disabled={busy}>
          {busy ? t("supplier.demands.sending") : proposal ? t("common.saveChanges") : t("common.submitProposal")}
        </button>
      </div>
    </form>
  );
}

function ProposalCard({ demand, proposal, open }: { demand: OpenDemand; proposal: MyProposal; open: boolean }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [counter, setCounter] = useState<{ price: number; quantity: number; note: string } | null>(null);
  const state = proposalState(proposal);
  const round = proposal.rounds.at(-1);
  const result = (call: Promise<{ ok: boolean; errors?: Record<string, string> }>) => void call.then((r) => setErrors(r.ok ? {} : r.errors ?? {}));
  if (editing) return <ProposalForm demand={demand} proposal={proposal} />;
  return (
    <>
      <section className="ph-card bf-section">
        <header className="lc-head">
          <h2>{t("supplier.demands.yourProposalCode", { code: proposal.code })}</h2>
          <Pill tone={state.tone}>{state.label}</Pill>
        </header>
        <Facts
          items={[
            [t("common.lot"), <Link key="l" to={`/supplier/lots/${proposal.lotId ?? proposal.lotCode}`}>{proposal.lotCode}</Link>],
            [t("common.quantity"), kg(proposal.quantity)],
            [t("common.price"), perKg(proposal.price)],
            [t("common.delivery"), `${formatDate(proposal.deliveryDate)} · ${DELIVERY_METHODS.find((item) => item.value === proposal.deliveryMethod)?.label}`],
            [t("common.otherTerms"), proposal.terms],
            [t("common.submitted"), formatDateTime(proposal.submittedAt)],
          ]}
        />
        {proposal.status === "SUBMITTED" && open && !proposal.award && (
          <div className="bf-actions">
            <button type="button" className="ph-btn" onClick={() => result(withdrawProposal(proposal.code))}>
              {t("common.withdraw")}
            </button>
            <button type="button" className="ph-btn" onClick={() => setEditing(true)}>
              {t("common.edit")}
            </button>
          </div>
        )}
        <FormProblem errors={errors} />
      </section>

      {proposal.award && (
        <section className="ph-card bf-section">
          <h2>{t("common.award")}</h2>
          <Facts
            items={[
              [t("common.awarded"), t("common.quantityAtPrice", { quantity: kg(proposal.award.quantity), price: perKg(proposal.award.price) })],
              [t("common.status"), proposal.award.status === "PENDING_SUPPLIER_CONFIRMATION" ? <TimeLeft key="t" until={proposal.award.deadline} prefix={t("supplier.demands.confirmWithin")} passed={t("common.expired")} /> : codeLabel(proposal.award.status)],
              [t("common.reason"), proposal.award.reason],
            ]}
          />
          {proposal.award.status === "PENDING_SUPPLIER_CONFIRMATION" && (
            <div className="bf-actions">
              <button type="button" className="ph-btn" onClick={() => setDeclining(true)}>
                {t("common.decline")}
              </button>
              <button type="button" className="ph-btn ph-btn--primary" onClick={() => result(answerAward(proposal.code, "CONFIRM"))}>
                {t("common.confirmAward")}
              </button>
            </div>
          )}
          {proposal.award.status === "CONFIRMED" && (
            <p className="ph-muted">
              {t("supplier.demands.confirmedTransactionCreated")} <Link to="/supplier/transactions">{t("common.transactions")}</Link>
            </p>
          )}
        </section>
      )}

      {proposal.rounds.length > 0 && (
        <section className="ph-card bf-section">
          <h2>{t("common.negotiation")}</h2>
          <ol className="lc-items">
            {proposal.rounds.map((item) => (
              <li key={item.round}>
                <strong>{t("supplier.demands.round", { round: item.round })}</strong> {t("supplier.demands.actorProposedPriceQuantity", { actor: item.by === "BUYER" ? t("common.buyer") : t("common.you"), price: item.price ? perKg(item.price) : "", quantity: item.quantity ? kg(item.quantity) : "" })} <Pill tone={item.status === "PENDING" ? "warn" : item.status === "ACCEPTED" ? "good" : "muted"}>{codeLabel(item.status)}</Pill>
                {item.note && <p>{item.note}</p>}
              </li>
            ))}
          </ol>
          {round?.by === "BUYER" && round.status === "PENDING" && !counter && (
            <div className="bf-actions">
              <button type="button" className="ph-btn" onClick={() => result(answerRound(proposal.code, "REJECT"))}>
                {t("supplier.demands.keepMyTerms")}
              </button>
              <button type="button" className="ph-btn" onClick={() => setCounter({ price: round.price ?? proposal.price, quantity: round.quantity ?? proposal.quantity, note: "" })}>
                {t("supplier.demands.proposeOtherTerms")}
              </button>
              <button type="button" className="ph-btn ph-btn--primary" onClick={() => result(answerRound(proposal.code, "ACCEPT"))}>
                {t("supplier.demands.acceptBuyersTerms")}
              </button>
            </div>
          )}
          {counter && (
            <form
              className="lc-form lc-inset"
              onSubmit={async (event) => {
                event.preventDefault();
                const r = await counterRound(proposal.code, { price: counter.price, quantity: counter.quantity, note: counter.note || undefined });
                setErrors(r.ok ? {} : r.errors);
                if (r.ok) setCounter(null);
              }}
            >
              <div className="bf-grid">
                <Field label={t("supplier.demands.pricePerKg")} error={errors.price}>
                  <input type="number" value={counter.price} onChange={(e) => setCounter({ ...counter, price: Number(e.target.value) })} />
                </Field>
                <Field label={t("common.quantityKg")}>
                  <input type="number" value={counter.quantity} onChange={(e) => setCounter({ ...counter, quantity: Number(e.target.value) })} />
                </Field>
                <Field label={t("common.note")} wide>
                  <input value={counter.note} onChange={(e) => setCounter({ ...counter, note: e.target.value })} />
                </Field>
              </div>
              <div className="bf-actions">
                <button type="button" className="ph-btn" onClick={() => setCounter(null)}>
                  {t("common.back")}
                </button>
                <button type="submit" className="ph-btn ph-btn--primary">
                  {t("common.send")}
                </button>
              </div>
            </form>
          )}
        </section>
      )}
      <History entries={proposal.history} self="SUPPLIER" />
      <ReasonDialog
        open={declining}
        title={t("supplier.demands.declineTheAward")}
        text={t("supplier.demands.kilogramsGoBackLotBuyerSees")}
        confirmLabel={t("common.decline")}
        danger
        onClose={() => setDeclining(false)}
        onConfirm={async (reason) => {
          const r = await answerAward(proposal.code, "DECLINE", reason);
          return r.ok ? null : r.errors;
        }}
      />
    </>
  );
}

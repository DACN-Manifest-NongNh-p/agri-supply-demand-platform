// Overview · Home: what needs the supplier now, the main figures, recent lots, the setup progress and
// the transactions in progress. Built from the shared dashboard kit.
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Circle, ClipboardCheck, Clock, Gavel, Handshake, ListChecks, ListOrdered, Megaphone, Package, PackagePlus, ShieldCheck, Sprout } from "lucide-react";
import { nextStep, useFulfilmentState } from "@/lib/fulfilmentStore";
import { Bars, DashCard, DashEmpty, DashHero, DashPage, DashRow, Kpi, type DotTone } from "@/components/dashboard/Dashboard";
import { useNow } from "@/components/orders/useNow";
import { MessagesPage } from "@/components/messages/MessagesPage";
import { lotApi, planApi } from "@/lib/supply/api";
import { cropName, day, LOT_STATUS_LABEL, LOT_STATUS_TONE, qty } from "@/lib/supply/labels";
import type { LotStatus } from "@/lib/supply/types";
import { useResource } from "@/lib/verification/api";
import { Pill } from "../Buyer/ui/parts";
import { kg } from "../Buyer/ui/format";
import { TRANSACTION_LABEL } from "../Buyer/model/catalog";
import { pendingActions, SELF, useSupplierData, verifiedAreas } from "./model/store";
import { useTxStatus } from "./labels";

type Task = { key: string; tone: DotTone; title: string; kind: string; to: string; due?: number };

/** The lot states shown as bars: a lot still on its way to a buyer, or sold. */
const LOT_BARS: LotStatus[] = ["DRAFT", "PUBLISHED", "PARTIALLY_RESERVED", "FULLY_RESERVED", "IN_TRANSACTION", "COMPLETED"];

/** "Due in 3h", "Due in 2 days", "Overdue". */
function dueLabel(at: number, now: number) {
  const hours = Math.round((at - now) / 3_600_000);
  if (hours < 0) return "Overdue";
  if (hours < 1) return "Due within the hour";
  if (hours < 48) return `Due in ${hours}h`;
  return `Due in ${Math.round(hours / 24)} days`;
}

export default function SupplierHome() {
  const navigate = useNavigate();
  const data = useSupplierData();
  const pending = pendingActions(data);
  const { records } = useFulfilmentState();
  const status = useTxStatus();
  const lots = useResource(() => lotApi.list(), []);
  const plans = useResource(() => planApi.list({ status: "ACTIVE" }), []);
  const lotList = lots.data ?? [];
  const drafts = lotList.filter((lot) => lot.status === "DRAFT");
  const onOffer = lotList.filter((lot) => lot.offering);
  const recent = [...lotList].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5);
  const openTx = data.transactions.filter((tx) => status(tx) !== "COMPLETED" && status(tx) !== "CANCELLED");
  const openDemands = data.demands.filter((demand) => demand.status === "PUBLISHED");
  const liveAuctions = data.auctions.filter((auction) => auction.status === "ACTIVE" || auction.status === "SCHEDULED");
  const now = useNow(60_000);

  const tasks = ([
    ...(pending.identity ? [{ key: "identity", tone: "orange", title: data.profile.status === "NOT_SUBMITTED" ? "Submit your identity" : "Add the information asked for your identity", kind: "Verification", to: "/supplier/verification" }] : []),
    ...pending.areas.map((area) => ({ key: `area-${area.code}`, tone: "orange", title: `Add the information asked for ${area.code}`, kind: "Production area", to: "/supplier/areas" })),
    ...pending.matches.map((match) => ({ key: `match-${match.code}`, tone: "blue", title: `Confirm match ${match.code} · ${kg(match.quantity)}`, kind: "Sell order", to: "/supplier/sell-orders?tab=results", due: match.deadline })),
    ...pending.awards.map((proposal) => ({ key: `award-${proposal.code}`, tone: "violet", title: `Confirm the award on ${proposal.demandCode}`, kind: "Demand", to: `/supplier/demands/${proposal.demandCode}`, due: proposal.award?.deadline })),
    ...pending.rounds.map((proposal) => ({ key: `round-${proposal.code}`, tone: "violet", title: `Answer the terms on ${proposal.demandCode}`, kind: "Demand", to: `/supplier/demands/${proposal.demandCode}` })),
    ...pending.toAllocate.map((auction) => ({ key: `auction-${auction.code}`, tone: "teal", title: `Choose winning bids for ${auction.code}`, kind: "Auction", to: `/supplier/auctions/${auction.code}` })),
    ...data.transactions
      .filter((tx) => records[tx.code] && nextStep(records[tx.code]).who === "SUPPLIER")
      .map((tx) => ({ key: `tx-${tx.code}`, tone: "green", title: `${tx.code}: ${nextStep(records[tx.code]).text}`, kind: "Transaction", to: `/supplier/transactions/${tx.code}` })),
    ...drafts.map((lot) => ({ key: `draft-${lot.id}`, tone: "orange", title: `Finish draft lot ${lot.lotCode}`, kind: "Supply lot", to: `/supplier/lots/${lot.id}/edit` })),
  ] as Task[]).sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity));

  const steps = [
    { label: "Identity verified", done: data.profile.status === "VERIFIED", to: "/supplier/verification" },
    { label: "Production area verified", done: verifiedAreas(data).length > 0, to: "/supplier/areas" },
    { label: "Production plan created", done: (plans.data?.length ?? 0) > 0, to: "/supplier/plans/new" },
    { label: "Supply lot published", done: onOffer.length > 0 || lotList.some((lot) => lot.status !== "DRAFT" && lot.status !== "CANCELLED"), to: "/supplier/lots/new" },
  ];
  const doneSteps = steps.filter((step) => step.done).length;
  const nextSetup = steps.find((step) => !step.done);

  const toConfirm = pending.matches.length + pending.awards.length;

  const transactions = (
    <DashCard title="Transactions in progress" icon={Handshake} action={{ label: "View all", to: "/supplier/transactions" }} span={5} photo="port">
      {openTx.length === 0 ? (
        <p className="db-muted">No transactions in progress.</p>
      ) : (
        <ul className="db-list">
          {openTx.slice(0, 5).map((tx) => (
            <DashRow
              key={tx.code}
              to={`/supplier/transactions/${tx.code}`}
              tone="green"
              title={`${tx.code} · ${kg(tx.quantity)}`}
              sub={tx.buyer}
              badge={<Pill tone="info">{TRANSACTION_LABEL[status(tx)]}</Pill>}
            />
          ))}
        </ul>
      )}
    </DashCard>
  );

  return (
    <DashPage>
      <DashHero
        name={data.profile.contactName || data.profile.name || SELF}
        summary={`${tasks.length} ${tasks.length === 1 ? "task needs" : "tasks need"} you · ${onOffer.length} ${onOffer.length === 1 ? "lot" : "lots"} on offer · ${openTx.length} ${openTx.length === 1 ? "trade" : "trades"} in progress`}
        actions={[
          { label: "New supply lot", to: "/supplier/lots/new", icon: PackagePlus },
          { label: "Buyer demands", to: "/supplier/demands", icon: Megaphone },
          { label: "Sell orders", to: "/supplier/sell-orders", icon: ListOrdered },
        ]}
      />

      <section className="db-kpis">
        <Kpi icon={ListChecks} tone="rose" value={toConfirm} label="Results to confirm" sub="Matches and awards" to={pending.matches.length > 0 || pending.awards.length === 0 ? "/supplier/sell-orders?tab=results" : "/supplier/demands"} />
        <Kpi icon={Sprout} tone="teal" value={plans.data?.length ?? 0} label="Active plans" sub="What you grow now" to="/supplier/plans" />
        <Kpi icon={Package} tone="blue" value={onOffer.length} label="Lots on offer" sub={`${drafts.length} ${drafts.length === 1 ? "draft" : "drafts"} to finish`} to="/supplier/lots" />
        <Kpi icon={Megaphone} tone="violet" value={openDemands.length} label="Buyer demands" sub="Open for proposals" to="/supplier/demands" />
        <Kpi icon={Gavel} tone="orange" value={liveAuctions.length} label="Auctions" sub="Running or scheduled" to="/supplier/auctions" />
        <Kpi icon={Handshake} tone="green" value={openTx.length} label="Trades in progress" sub={`${data.transactions.length} in total`} to="/supplier/transactions" />
      </section>

      <div className="db-grid">
        <DashCard title="Needs you" icon={ClipboardCheck} span={7} photo="harvest">
          {tasks.length === 0 ? (
            <DashEmpty>You are all caught up.</DashEmpty>
          ) : (
            <ul className="db-list">
              {tasks.slice(0, 6).map((task) => (
                <DashRow
                  key={task.key}
                  to={task.to}
                  tone={task.tone}
                  title={task.title}
                  sub={task.kind}
                  wait={
                    task.due && (
                      <span className={task.due - now < 24 * 3_600_000 ? "db-wait is-late" : "db-wait"}>
                        <Clock size={13} aria-hidden="true" /> {dueLabel(task.due, now)}
                      </span>
                    )
                  }
                  badge={<ArrowRight size={15} aria-hidden="true" />}
                />
              ))}
            </ul>
          )}
        </DashCard>

        {nextSetup ? (
          <DashCard title="Get ready to sell" icon={ShieldCheck} span={5} photo="people">
            <div className="db-progress" role="progressbar" aria-label="Setup" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneSteps}>
              <span style={{ width: `${(doneSteps / steps.length) * 100}%` }} />
            </div>
            <ul className="db-steps">
              {steps.map((step) => (
                <li key={step.label} className={step.done ? "is-done" : undefined}>
                  {step.done ? <CheckCircle2 size={17} aria-hidden="true" /> : <Circle size={17} aria-hidden="true" />}
                  {step.label}
                </li>
              ))}
            </ul>
            <Link to={nextSetup.to} className="ph-btn ph-btn--primary">
              {nextSetup.label.replace(/ (verified|created|published)$/, "")} <ArrowRight size={16} />
            </Link>
          </DashCard>
        ) : (
          transactions
        )}

        <DashCard title="Recent supply lots" icon={Package} action={{ label: "View all", to: "/supplier/lots" }} span={7} photo="greens">
          {lots.loading && !lots.data ? (
            <p className="db-muted">Loading…</p>
          ) : recent.length === 0 ? (
            <>
              <p className="db-muted">No supply lots yet.</p>
              <Link to="/supplier/lots/new" className="ph-btn ph-btn--primary">
                <PackagePlus size={16} /> Create a lot
              </Link>
            </>
          ) : (
            <table className="db-table">
              <thead>
                <tr>
                  <th>Lot</th>
                  <th className="is-right">Available</th>
                  <th className="is-wide">Deadline</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((lot) => {
                  const to = lot.status === "DRAFT" ? `/supplier/lots/${lot.id}/edit` : `/supplier/lots/${lot.id}`;
                  return (
                    <tr key={lot.id} onClick={() => navigate(to)}>
                      <td>
                        <Link to={to} onClick={(event) => event.stopPropagation()}>
                          <strong>{lot.lotCode}</strong>
                          <small>{cropName(lot.productName, lot.productNameVi)}</small>
                        </Link>
                      </td>
                      <td className="is-right">{lot.status === "DRAFT" ? qty(lot.totalQuantity, lot.quantityUnit) : qty(lot.availableQuantity, lot.quantityUnit)}</td>
                      <td className="is-wide">{lot.availableUntil ? day(lot.availableUntil) : ""}</td>
                      <td>
                        <Pill tone={LOT_STATUS_TONE[lot.status]}>{LOT_STATUS_LABEL[lot.status]}</Pill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </DashCard>

        {nextSetup ? (
          transactions
        ) : (
          <DashCard title="Lots by status" icon={ListChecks} action={{ label: "Supply lots", to: "/supplier/lots" }} span={5} photo="fields">
            <Bars unit="lots" rows={LOT_BARS.map((state) => ({ label: LOT_STATUS_LABEL[state], value: lotList.filter((lot) => lot.status === state).length }))} />
          </DashCard>
        )}
      </div>
    </DashPage>
  );
}

export function SupplierMessagesPage() {
  return <MessagesPage area="supplier" self={SELF} />;
}

// Overview · Home (ruleFe.md §5.1): what needs the supplier now, shortcuts to the main work, recent lots,
// the setup progress and the transactions in progress.
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Circle, Gavel, ListOrdered, Megaphone, PackageOpen, PackagePlus, ShieldCheck, Sprout, Truck, type LucideIcon } from "lucide-react";
import { nextStep, useFulfilmentState } from "@/lib/fulfilmentStore";
import { greeting } from "@/lib/format";
import { useNow } from "@/components/orders/useNow";
import { MessagesPage } from "@/components/messages/MessagesPage";
import { lotApi, planApi } from "@/lib/supply/api";
import { cropName, day, LOT_STATUS_LABEL, LOT_STATUS_TONE, qty } from "@/lib/supply/labels";
import type { LotStatus } from "@/lib/supply/types";
import { useResource } from "@/lib/verification/api";
import type { Tone } from "../Buyer/ui/parts";
import { kg } from "../Buyer/ui/format";
import { TRANSACTION_LABEL } from "../Buyer/model/catalog";
import { pendingActions, SELF, useSupplierData, verifiedAreas } from "./model/store";
import { useTxStatus } from "./labels";
import "./home.css";

type Task = { key: string; icon: LucideIcon; title: string; kind: string; to: string; due?: number };

const TONE_CLASS: Record<Tone, string> = { good: "is-success", info: "is-info", warn: "is-warning", bad: "is-danger", muted: "is-neutral", neutral: "is-neutral" };

function Status({ status }: { status: LotStatus }) {
  return <span className={`sh-status ${TONE_CLASS[LOT_STATUS_TONE[status]]}`}>{LOT_STATUS_LABEL[status]}</span>;
}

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
    ...(pending.identity ? [{ key: "identity", icon: ShieldCheck, title: data.profile.status === "NOT_SUBMITTED" ? "Submit your identity" : "Add the information asked for your identity", kind: "Verification", to: "/supplier/verification" }] : []),
    ...pending.areas.map((area) => ({ key: `area-${area.code}`, icon: ShieldCheck, title: `Add the information asked for ${area.code}`, kind: "Production area", to: "/supplier/areas" })),
    ...pending.matches.map((match) => ({ key: `match-${match.code}`, icon: ListOrdered, title: `Confirm match ${match.code} · ${kg(match.quantity)}`, kind: "Sell order", to: "/supplier/sell-orders?tab=results", due: match.deadline })),
    ...pending.awards.map((proposal) => ({ key: `award-${proposal.code}`, icon: Megaphone, title: `Confirm the award on ${proposal.demandCode}`, kind: "Demand", to: `/supplier/demands/${proposal.demandCode}`, due: proposal.award?.deadline })),
    ...pending.rounds.map((proposal) => ({ key: `round-${proposal.code}`, icon: Megaphone, title: `Answer the terms on ${proposal.demandCode}`, kind: "Demand", to: `/supplier/demands/${proposal.demandCode}` })),
    ...pending.toAllocate.map((auction) => ({ key: `auction-${auction.code}`, icon: Gavel, title: `Choose winning bids for ${auction.code}`, kind: "Auction", to: `/supplier/auctions/${auction.code}` })),
    ...data.transactions
      .filter((tx) => records[tx.code] && nextStep(records[tx.code]).who === "SUPPLIER")
      .map((tx) => ({ key: `tx-${tx.code}`, icon: Truck, title: `${tx.code}: ${nextStep(records[tx.code]).text}`, kind: "Transaction", to: `/supplier/transactions/${tx.code}` })),
    ...drafts.map((lot) => ({ key: `draft-${lot.id}`, icon: PackagePlus, title: `Finish draft lot ${lot.lotCode}`, kind: "Supply lot", to: `/supplier/lots/${lot.id}/edit` })),
  ] as Task[]).sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity));

  const steps = [
    { label: "Identity verified", done: data.profile.status === "VERIFIED", to: "/supplier/verification" },
    { label: "Production area verified", done: verifiedAreas(data).length > 0, to: "/supplier/areas" },
    { label: "Production plan created", done: (plans.data?.length ?? 0) > 0, to: "/supplier/plans/new" },
    { label: "Supply lot published", done: onOffer.length > 0 || lotList.some((lot) => lot.status !== "DRAFT" && lot.status !== "CANCELLED"), to: "/supplier/lots/new" },
  ];
  const doneSteps = steps.filter((step) => step.done).length;
  const nextSetup = steps.find((step) => !step.done);

  const shortcuts: { icon: LucideIcon; title: string; meta: string; to: string }[] = [
    { icon: Sprout, title: "Production plans", meta: `${plans.data?.length ?? 0} active`, to: "/supplier/plans" },
    { icon: PackagePlus, title: "Supply lots", meta: `${onOffer.length} on offer`, to: "/supplier/lots" },
    { icon: Megaphone, title: "Buyer demands", meta: `${openDemands.length} open`, to: "/supplier/demands" },
    { icon: Gavel, title: "Auctions", meta: `${liveAuctions.length} running`, to: "/supplier/auctions" },
  ];

  return (
    <main className="ph-main sh">
      <header className="sh-head">
        <div>
          <p className="sh-date">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
          <h1 className="sh-title">
            {greeting()}, {data.profile.contactName || data.profile.name || SELF}
          </h1>
        </div>
        <Link to="/supplier/lots/new" className="sh-btn sh-btn--primary">
          <PackagePlus size={16} /> New supply lot
        </Link>
      </header>

      <section className="sh-card" aria-labelledby="needs-you">
        <div className="sh-card-head">
          <h2 id="needs-you">
            Needs you {tasks.length > 0 && <span className="sh-count">{tasks.length}</span>}
          </h2>
        </div>
        {tasks.length === 0 ? (
          <p className="sh-done">
            <CheckCircle2 size={20} /> You are all caught up
          </p>
        ) : (
          <ul className="sh-tasks">
            {tasks.slice(0, 6).map((task) => (
              <li key={task.key}>
                <Link to={task.to} className={task.due && task.due - now < 24 * 3_600_000 ? "sh-task is-urgent" : "sh-task"}>
                  <span className="sh-task-icon">
                    <task.icon size={18} aria-hidden="true" />
                  </span>
                  <span className="sh-task-text">
                    <strong>{task.title}</strong>
                    <small>{task.kind}</small>
                  </span>
                  {task.due ? <span className="sh-due">{dueLabel(task.due, now)}</span> : <span />}
                  <ArrowRight size={16} className="sh-arrow" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <nav className="sh-shortcuts" aria-label="Shortcuts">
        {shortcuts.map((item) => (
          <Link key={item.to} to={item.to} className="sh-shortcut">
            <span className="sh-shortcut-icon">
              <item.icon size={22} aria-hidden="true" />
            </span>
            <strong>{item.title}</strong>
            <span>{item.meta}</span>
          </Link>
        ))}
      </nav>

      <div className="sh-columns">
        <section className="sh-card" aria-labelledby="recent-lots">
          <div className="sh-card-head">
            <h2 id="recent-lots">Recent supply lots</h2>
            <Link to="/supplier/lots" className="sh-btn sh-btn--ghost">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {lots.loading && !lots.data ? (
            <div aria-busy="true">
              <div className="sh-skeleton" />
              <div className="sh-skeleton" />
              <div className="sh-skeleton" />
            </div>
          ) : recent.length === 0 ? (
            <div className="sh-empty">
              <span className="sh-empty-icon">
                <PackageOpen size={26} aria-hidden="true" />
              </span>
              <strong>No supply lots yet</strong>
              <Link to="/supplier/lots/new" className="sh-btn sh-btn--primary">
                <PackagePlus size={16} /> Create a lot
              </Link>
            </div>
          ) : (
            <table className="sh-table">
              <thead>
                <tr>
                  <th>Lot</th>
                  <th className="sh-num">Available</th>
                  <th className="sh-hide-sm">Deadline</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((lot) => {
                  const to = lot.status === "DRAFT" ? `/supplier/lots/${lot.id}/edit` : `/supplier/lots/${lot.id}`;
                  return (
                    <tr key={lot.id} onClick={() => navigate(to)}>
                      <td>
                        <Link to={to} className="sh-code" onClick={(event) => event.stopPropagation()}>
                          <strong>{lot.lotCode}</strong>
                          <small>{cropName(lot.productName, lot.productNameVi)}</small>
                        </Link>
                      </td>
                      <td className="sh-num">{lot.status === "DRAFT" ? qty(lot.totalQuantity, lot.quantityUnit) : qty(lot.availableQuantity, lot.quantityUnit)}</td>
                      <td className="sh-hide-sm">{lot.availableUntil ? day(lot.availableUntil) : ""}</td>
                      <td>
                        <Status status={lot.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <div className="sh-side">
          {nextSetup && (
            <section className="sh-card" aria-labelledby="setup">
              <div className="sh-card-head">
                <h2 id="setup">Get ready to sell</h2>
                <span className="sh-code">
                  <small>
                    {doneSteps} / {steps.length}
                  </small>
                </span>
              </div>
              <div className="sh-progress" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneSteps}>
                <span style={{ width: `${(doneSteps / steps.length) * 100}%` }} />
              </div>
              <ul className="sh-steps">
                {steps.map((step) => (
                  <li key={step.label} className={step.done ? "is-done" : undefined}>
                    {step.done ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                    {step.label}
                  </li>
                ))}
              </ul>
              <Link to={nextSetup.to} className="sh-btn sh-btn--primary" style={{ width: "100%" }}>
                {nextSetup.label.replace(/ (verified|created|published)$/, "")} <ArrowRight size={16} />
              </Link>
            </section>
          )}

          <section className="sh-card" aria-labelledby="transactions">
            <div className="sh-card-head">
              <h2 id="transactions">Transactions</h2>
              <Link to="/supplier/transactions" className="sh-btn sh-btn--ghost">
                View all <ArrowRight size={14} />
              </Link>
            </div>
            {openTx.length === 0 ? (
              <div className="sh-empty">
                <span className="sh-empty-icon">
                  <Truck size={24} aria-hidden="true" />
                </span>
                <strong>No transactions in progress</strong>
              </div>
            ) : (
              <ul className="sh-list">
                {openTx.slice(0, 5).map((tx) => (
                  <li key={tx.code}>
                    <Link to={`/supplier/transactions/${tx.code}`} className="sh-link">
                      <span className="sh-code">
                        <strong>{tx.code}</strong>
                        <small>{tx.buyer}</small>
                      </span>
                      <span className="sh-code" style={{ alignItems: "flex-end" }}>
                        <span className="sh-num">{kg(tx.quantity)}</span>
                        <small>{TRANSACTION_LABEL[status(tx)]}</small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

export function SupplierMessagesPage() {
  return <MessagesPage area="supplier" self={SELF} />;
}

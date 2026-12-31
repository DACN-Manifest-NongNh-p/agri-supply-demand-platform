// Overview · Home: what needs the supplier now, the main figures, recent lots, the setup progress and
// the transactions in progress. Built from the shared dashboard kit.
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Circle, ClipboardCheck, Clock, Gavel, Handshake, ListChecks, ListOrdered, Megaphone, Package, PackagePlus, ShieldCheck, Sprout } from "lucide-react";
import { nextStep, useFulfilmentState } from "@/lib/fulfilmentStore";
import { Bars, DashCard, DashEmpty, DashHero, DashPage, DashRow, Kpi, KpiRow, type DotTone } from "@/components/dashboard/Dashboard";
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
import { t } from "@/i18n";

type Task = { key: string; tone: DotTone; title: string; kind: string; to: string; due?: number };

/** The lot states shown as bars: a lot still on its way to a buyer, or sold. */
const LOT_BARS: LotStatus[] = ["DRAFT", "PUBLISHED", "PARTIALLY_RESERVED", "FULLY_RESERVED", "IN_TRANSACTION", "COMPLETED"];

/** "Due in 3h", "Due in 2 days", "Overdue". */
function dueLabel(at: number, now: number) {
  const hours = Math.round((at - now) / 3_600_000);
  if (hours < 0) return t("common.overdue");
  if (hours < 1) return t("supplier.home.dueWithinTheHour");
  if (hours < 48) return t("supplier.home.dueInH", { hours });
  return t("supplier.home.dueInDays", { hours: Math.round(hours / 24) });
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
    ...(pending.identity ? [{ key: "identity", tone: "orange", title: data.profile.status === "NOT_SUBMITTED" ? t("supplier.home.submitYourIdentity") : t("supplier.home.addInformationAskedIdentity"), kind: t("common.verification"), to: "/supplier/verification" }] : []),
    ...pending.areas.map((area) => ({ key: `area-${area.code}`, tone: "orange", title: t("supplier.home.addInformationAsked", { code: area.code }), kind: t("common.productionArea"), to: "/supplier/areas" })),
    ...pending.matches.map((match) => ({ key: `match-${match.code}`, tone: "blue", title: t("supplier.home.confirmMatch", { code: match.code, quantity: kg(match.quantity) }), kind: t("supplier.home.sellOrder"), to: "/supplier/sell-orders?tab=results", due: match.deadline })),
    ...pending.awards.map((proposal) => ({ key: `award-${proposal.code}`, tone: "violet", title: t("supplier.home.confirmTheAwardOn", { demandCode: proposal.demandCode }), kind: t("common.demand"), to: `/supplier/demands/${proposal.demandCode}`, due: proposal.award?.deadline })),
    ...pending.rounds.map((proposal) => ({ key: `round-${proposal.code}`, tone: "violet", title: t("supplier.home.answerTheTermsOn", { demandCode: proposal.demandCode }), kind: t("common.demand"), to: `/supplier/demands/${proposal.demandCode}` })),
    ...pending.toAllocate.map((auction) => ({ key: `auction-${auction.code}`, tone: "teal", title: t("supplier.home.chooseWinningBidsFor", { code: auction.code }), kind: t("common.auction"), to: `/supplier/auctions/${auction.code}` })),
    ...data.transactions
      .filter((tx) => records[tx.code] && nextStep(records[tx.code]).who === "SUPPLIER")
      .map((tx) => ({ key: `tx-${tx.code}`, tone: "green", title: `${tx.code}: ${nextStep(records[tx.code]).text}`, kind: t("common.transaction"), to: `/supplier/transactions/${tx.code}` })),
    ...drafts.map((lot) => ({ key: `draft-${lot.id}`, tone: "orange", title: t("supplier.home.finishDraftLot", { lotCode: lot.lotCode }), kind: t("common.supplyLot"), to: `/supplier/lots/${lot.id}/edit` })),
  ] as Task[]).sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity));

  const steps = [
    { label: t("supplier.home.identityVerified"), action: t("common.identity"), done: data.profile.status === "VERIFIED", to: "/supplier/verification" },
    { label: t("supplier.home.productionAreaVerified"), action: t("common.productionArea"), done: verifiedAreas(data).length > 0, to: "/supplier/areas" },
    { label: t("supplier.home.productionPlanCreated"), action: t("common.productionPlan"), done: (plans.data?.length ?? 0) > 0, to: "/supplier/plans/new" },
    { label: t("supplier.home.supplyLotPublished"), action: t("common.supplyLot"), done: onOffer.length > 0 || lotList.some((lot) => lot.status !== "DRAFT" && lot.status !== "CANCELLED"), to: "/supplier/lots/new" },
  ];
  const doneSteps = steps.filter((step) => step.done).length;
  const nextSetup = steps.find((step) => !step.done);

  const toConfirm = pending.matches.length + pending.awards.length;

  const transactions = (
    <DashCard title={t("common.transactionsInProgress")} icon={Handshake} action={{ label: t("supplier.home.viewAll"), to: "/supplier/transactions" }} span={5}>
      {openTx.length === 0 ? (
        <p className="db-muted">{t("supplier.home.noTransactionsInProgress")}</p>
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
        summary={t("supplier.home.offerProgress", { tasks: tasks.length, tasksNeed: tasks.length === 1 ? "task needs" : "tasks need", onOffer: onOffer.length, lots: onOffer.length === 1 ? "lot" : "lots", openTx: openTx.length, trades: openTx.length === 1 ? "trade" : "trades" })}
        actions={[
          { label: t("common.newSupplyLot"), to: "/supplier/lots/new", icon: PackagePlus },
          { label: t("common.buyerDemands"), to: "/supplier/demands", icon: Megaphone },
          { label: t("supplier.common.sellOrders"), to: "/supplier/sell-orders", icon: ListOrdered },
        ]}
      />

      <KpiRow>
        <Kpi icon={ListChecks} todo value={toConfirm} label={t("common.resultsToConfirm")} sub={t("supplier.home.matchesAndAwards")} to={pending.matches.length > 0 || pending.awards.length === 0 ? "/supplier/sell-orders?tab=results" : "/supplier/demands"} />
        <Kpi icon={Sprout} value={plans.data?.length ?? 0} label={t("supplier.home.activePlans")} sub={t("supplier.home.whatYouGrowNow")} to="/supplier/plans" />
        <Kpi icon={Package} value={onOffer.length} label={t("common.lotsOnOffer")} sub={t("supplier.home.toFinish", { drafts: drafts.length, draftNoun: drafts.length === 1 ? "draft" : "drafts" })} to="/supplier/lots" />
        <Kpi icon={Megaphone} value={openDemands.length} label={t("common.buyerDemands")} sub={t("supplier.home.openForProposals")} to="/supplier/demands" />
        <Kpi icon={Gavel} value={liveAuctions.length} label={t("common.auctions")} sub={t("supplier.home.runningOrScheduled")} to="/supplier/auctions" />
        <Kpi icon={Handshake} value={openTx.length} label={t("common.tradesInProgress")} sub={t("supplier.home.inTotal", { transactions: data.transactions.length })} to="/supplier/transactions" />
      </KpiRow>

      <div className="db-grid">
        <DashCard title={t("common.needsYou")} icon={ClipboardCheck} span={7}>
          {tasks.length === 0 ? (
            <DashEmpty>{t("supplier.home.allCaughtUp")}</DashEmpty>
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
          <DashCard title={t("supplier.home.getReadyToSell")} icon={ShieldCheck} span={5}>
            <div className="db-progress" role="progressbar" aria-label={t("supplier.home.setup")} aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneSteps}>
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
              {nextSetup.action} <ArrowRight size={16} />
            </Link>
          </DashCard>
        ) : (
          transactions
        )}

        <DashCard title={t("supplier.home.recentSupplyLots")} icon={Package} action={{ label: t("supplier.home.viewAll"), to: "/supplier/lots" }} span={7}>
          {lots.loading && !lots.data ? (
            <p className="db-muted">{t("common.loading")}</p>
          ) : recent.length === 0 ? (
            <>
              <p className="db-muted">{t("supplier.common.noSupplyLotsYet")}</p>
              <Link to="/supplier/lots/new" className="ph-btn ph-btn--primary">
                <PackagePlus size={16} /> {t("supplier.home.createALot")}
              </Link>
            </>
          ) : (
            <table className="db-table">
              <thead>
                <tr>
                  <th>{t("common.lot")}</th>
                  <th className="is-right">{t("common.available")}</th>
                  <th className="is-wide">{t("supplier.common.deadline")}</th>
                  <th>{t("common.status")}</th>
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
          <DashCard title={t("supplier.home.lotsByStatus")} icon={ListChecks} action={{ label: t("common.supplyLots"), to: "/supplier/lots" }} span={5}>
            <Bars unit={t("supplier.home.lots")} rows={LOT_BARS.map((state) => ({ label: LOT_STATUS_LABEL[state], value: lotList.filter((lot) => lot.status === state).length }))} />
          </DashCard>
        )}
      </div>
    </DashPage>
  );
}

export function SupplierMessagesPage() {
  return <MessagesPage area="supplier" self={SELF} />;
}

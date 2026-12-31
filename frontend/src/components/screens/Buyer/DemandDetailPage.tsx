// One demand through its lifecycle (B3.1 §9.1): draft → published → closed → under evaluation →
// awarded, or cancelled / no proposal. Each stage shows only what the buyer can do at that stage.
import { useState } from "react";
import { ArrowLeft, BadgeCheck, CalendarDays, MapPin, Package, Pencil, Users } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { PartyLink } from "@/components/parties/PartyLink";
import { AWARD_ALLOCATION_LABEL, CRITERIA_LABEL, DEMAND_LABEL, GRADE_LABEL } from "./model/catalog";
import { cancelDemand, closeDemandEarly, reopenDemand, startEvaluation, useBuyerData } from "./model/store";
import { formatDateRange, formatDateTime, fromLocalInput, toLocalInput } from "./model/time";
import type { Demand } from "./model/types";
import type { Errors } from "./model/validation";
import { EvaluationBoard } from "./sections/Evaluation";
import { PublishPanel } from "./sections/PublishPanel";
import { Facts, Field, FormError, GateNote, History, PageHead, Pill, ReasonDialog, Steps, TimeLeft } from "./ui/parts";
import { kg, perKg, useVerified, vnd } from "./ui/format";
import { AWARD_TONE, DEMAND_TONE } from "./ui/tones";
import { ProductIcon } from "./ui/ProductIcon";
import { dataLabel, t } from "@/i18n";

const STEPS = [t("common.draft"), t("buyer.common.receivingProposals"), t("common.closed"), t("common.evaluation"), t("common.awarded")];
const STEP_OF: Record<Demand["status"], number> = { DRAFT: 0, PUBLISHED: 1, CLOSED: 2, UNDER_EVALUATION: 3, AWARDED: 5, CANCELLED: 1, NO_PROPOSAL: 2 };

/** The demand at a glance: product, three key figures, where it goes, who may propose, and how bids are scored. */
function Requirements({ demand }: { demand: Demand }) {
  const [place, ...rest] = demand.deliveryLocation.split(",");
  const extras = [
    [t("buyer.demandDetail.qualityNotes"), demand.qualityNotes],
    [t("buyer.demandDetail.budgetOnlySee"), demand.budget ? vnd(demand.budget) : undefined],
    [t("buyer.common.commercialTerms"), demand.commercialTerms],
    [t("buyer.demandDetail.otherRequirements"), demand.additionalRequirements],
  ].filter(([, value]) => value) as [string, string][];

  return (
    <section className="ph-card bf-sticky rq">
      <div className="rq-head">
        <ProductIcon crop={demand.crop} size={44} />
        <div>
          <p className="rq-eyebrow">{t("buyer.demandDetail.requirements")}</p>
          <h2>
            {dataLabel(demand.crop)}
            {demand.variety && <span> · {dataLabel(demand.variety)}</span>}
          </h2>
        </div>
      </div>
      {demand.productDescription && <p className="rq-desc">{demand.productDescription}</p>}

      <div className="rq-stats">
        <div>
          <Package size={15} aria-hidden="true" />
          <small>{t("common.quantity")}</small>
          <strong>{kg(demand.quantity)}</strong>
        </div>
        <div>
          <BadgeCheck size={15} aria-hidden="true" />
          <small>{t("common.quality")}</small>
          <strong>{demand.qualityStandard ? GRADE_LABEL[demand.qualityStandard] : t("common.any")}</strong>
        </div>
        <div>
          <CalendarDays size={15} aria-hidden="true" />
          <small>{t("common.delivery")}</small>
          <strong>{formatDateRange(demand.deliveryFrom, demand.deliveryTo).replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun) /g, "")}</strong>
        </div>
      </div>

      <div className="rq-place">
        <MapPin size={16} aria-hidden="true" />
        <span>
          <strong>{place}</strong>
          {rest.length > 0 && <small>{rest.join(",").trim()}</small>}
        </span>
      </div>

      <div className="rq-tags">
        <span className="rq-tag">
          <Users size={13} aria-hidden="true" />
          {demand.scope && demand.scope.kind !== "ALL" ? t("buyer.demandDetail.suppliersIn", { regions: demand.scope.regions.join(", ") }) : t("buyer.common.allVerifiedSuppliers")}
        </span>
        {demand.requiredCertifications.map((cert) => (
          <span key={cert} className="rq-tag rq-tag--cert">
            <BadgeCheck size={13} aria-hidden="true" />
            {dataLabel(cert)}
          </span>
        ))}
      </div>

      {demand.criteria.length > 0 && (
        <div className="rq-criteria">
          <small>{t("buyer.demandDetail.howProposalsAreScored")}</small>
          {demand.criteria.map((item) => (
            <div key={item.type} className="rq-crit">
              <span>{CRITERIA_LABEL[item.type]}</span>
              <span className="rq-crit-bar" aria-hidden="true">
                <i style={{ width: `${item.weight}%` }} />
              </span>
              <strong>{item.weight}%</strong>
            </div>
          ))}
        </div>
      )}

      {extras.length > 0 && <Facts items={extras} />}
    </section>
  );
}

function ReopenForm({ demand }: { demand: Demand }) {
  const [deadline, setDeadline] = useState(() => toLocalInput(Date.now() + 86_400_000));
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  return (
    <details className="bf-reopen">
      <summary>{t("buyer.demandDetail.reopenSubmissions")}</summary>
      <div className="bf-grid">
        <Field label={t("buyer.demandDetail.newDeadline")} error={errors.deadline}>
          <input type="datetime-local" value={deadline} onChange={(event) => setDeadline(event.target.value)} />
        </Field>
        <Field label={t("common.reason")} error={errors.reason}>
          <input value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
      </div>
      <FormError errors={errors} />
      <button
        type="button"
        className="ph-btn"
        onClick={() => void reopenDemand(demand.code, fromLocalInput(deadline), reason).then((result) => setErrors(result.ok ? {} : result.errors))}
      >
        {t("buyer.demandDetail.reopen")}
      </button>
    </details>
  );
}

export default function DemandDetailPage() {
  const { code } = useParams();
  const data = useBuyerData();
  const verified = useVerified();
  const [dialog, setDialog] = useState<"close" | "cancel" | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const demand = data.demands.find((item) => item.code === code);

  if (!demand) {
    return (
      <main className="ph-main">
        <Link to="/buyer/demands" className="ph-back">
          <ArrowLeft size={16} /> {t("common.demands")}
        </Link>
        <p className="ph-empty">{t("common.demand")} {code} {t("common.wasNotFound")}</p>
      </main>
    );
  }

  const proposals = data.proposals.filter((item) => item.demandCode === demand.code);
  const live = proposals.filter((item) => item.status === "SUBMITTED").length;
  const allocations = data.awardAllocations.filter((item) => item.demandCode === demand.code);
  const declined = allocations.some((item) => item.status === "DECLINED");
  const replaceable = proposals.some((item) => item.status === "NOT_SELECTED");
  const cancellable = ["DRAFT", "PUBLISHED", "CLOSED", "UNDER_EVALUATION"].includes(demand.status);
  const similar = new URLSearchParams({ crop: demand.crop, ...(demand.variety ? { variety: demand.variety } : {}) }).toString();

  return (
    <main className="ph-main bf-page">
      <Link to="/buyer/demands" className="ph-back">
        <ArrowLeft size={16} /> {t("common.demands")}
      </Link>
      <PageHead
        eyebrow={t("buyer.demandDetail.demandCode", { code: demand.code })}
        title={demand.title ?? `${kg(demand.quantity)} ${dataLabel(demand.crop).toLowerCase()}`}
        summary={t("buyer.demandDetail.quantityCropVarietyDeliverDeliveryFrom", { quantity: kg(demand.quantity), crop: dataLabel(demand.crop).toLowerCase(), variety: demand.variety ? ` (${dataLabel(demand.variety)})` : "", deliveryFrom: formatDateRange(demand.deliveryFrom, demand.deliveryTo) })}
        actions={<Pill tone={DEMAND_TONE[demand.status]}>{DEMAND_LABEL[demand.status]}</Pill>}
      />
      <section className="ph-card bf-verify">
        <Steps steps={STEPS} current={STEP_OF[demand.status]} stopped={demand.status === "CANCELLED" ? t("common.cancelled") : demand.status === "NO_PROPOSAL" ? t("buyer.common.noProposals") : undefined} />
      </section>

      <div className="bf-columns">
        <div className="bf-col-main">
          {demand.status === "DRAFT" && (
            <>
              <section className="ph-card bf-section bf-actions">
                <span className="ph-muted">{t("buyer.demandDetail.onlySeeDraftEditMuchLike")}</span>
                <Link to={`/buyer/demands/${demand.code}/edit`} className="ph-btn">
                  <Pencil size={15} /> {t("common.editDraft")}
                </Link>
              </section>
              <PublishPanel demand={demand} />
            </>
          )}

          {demand.status === "PUBLISHED" && (
            <section className="ph-card bf-section">
              <h2>{t("buyer.common.receivingProposals")}</h2>
              <p className="bf-big">
                {t("buyer.demandDetail.proposalsFarCloses", { live, pluralSuffix: live === 1 ? "" : "s" })} <TimeLeft until={demand.submissionDeadline!} /> ({formatDateTime(demand.submissionDeadline!)})
              </p>
              <p className="ph-muted">
                {t("buyer.demandDetail.suppliersStillChangeWithdrawProposalsUntil")}
              </p>
              <GateNote />
              <div className="bf-actions">
                <button type="button" className="ph-btn" onClick={() => setDialog("close")}>
                  {t("buyer.demandDetail.closeEarly")}
                </button>
              </div>
            </section>
          )}

          {demand.status === "CLOSED" && (
            <section className="ph-card bf-section">
              <h2>{t("buyer.demandDetail.submissionsClosed")}</h2>
              <p className="bf-big">
                {t("buyer.demandDetail.proposalsToEvaluate", { live, pluralSuffix: live === 1 ? "" : "s" })}
              </p>
              <p className="ph-muted">
                {t("common.closed")} {demand.closedAt && formatDateTime(demand.closedAt)}
                {demand.closeReason && ` · ${demand.closeReason}`}{t("buyer.demandDetail.proposalsLockedSuppliersNoLongerChange")}
              </p>
              <FormError errors={errors} />
              <div className="bf-actions">
                <button
                  type="button"
                  className="ph-btn ph-btn--primary"
                  onClick={() => void startEvaluation(demand.code).then((result) => setErrors(result.ok ? {} : result.errors))}
                >
                  {t("buyer.demandDetail.startEvaluation")}
                </button>
              </div>
              <ReopenForm demand={demand} />
            </section>
          )}

          {demand.status === "UNDER_EVALUATION" && <EvaluationBoard demand={demand} />}

          {demand.status === "AWARDED" && (
            <section className="ph-card bf-section">
              <h2>{t("common.award")}</h2>
              <p className="ph-muted">{t("buyer.demandDetail.eachChosenSupplierConfirmsDeliverAgreed")}</p>
              <ul className="bf-rows">
                {allocations.map((allocation) => {
                  const transaction = data.transactions.find((item) => item.sourceRef === allocation.id);
                  return (
                    <li key={allocation.id} className="bf-row bf-row--static">
                      <span>
                        <strong>
                          <PartyLink name={allocation.supplier} role="supplier" /> {t("buyer.demandDetail.quantityAtPrice", { quantity: kg(allocation.quantity), price: perKg(allocation.price) })}
                          {allocation.negotiated && <small> {t("buyer.demandDetail.negotiated")}</small>}
                        </strong>
                        <small>
                          {t("buyer.demandDetail.proposalCodeLotLotCodeQuantity", { proposalCode: allocation.proposalCode, lotCode: allocation.lotCode, quantity: vnd(allocation.quantity * allocation.price) })}
                          {allocation.status === "PENDING_SUPPLIER_CONFIRMATION" && (
                            <>
                              {t("buyer.demandDetail.answerDueIn")} <TimeLeft until={allocation.deadline} />
                            </>
                          )}
                          {allocation.declineReason && ` · “${allocation.declineReason}”`}
                        </small>
                      </span>
                      {transaction ? (
                        <Link to={`/buyer/transactions/${transaction.code}`} className="ph-link-btn">
                          {transaction.code}
                        </Link>
                      ) : (
                        <Pill tone={AWARD_TONE[allocation.status]}>{AWARD_ALLOCATION_LABEL[allocation.status]}</Pill>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {demand.status === "AWARDED" && declined && replaceable && verified && <EvaluationBoard demand={demand} adding />}

          {(demand.status === "NO_PROPOSAL" || demand.status === "CANCELLED") && (
            <section className="ph-card bf-section">
              <h2>{demand.status === "NO_PROPOSAL" ? t("buyer.demandDetail.noSupplierSentProposal") : t("buyer.demandDetail.demandCancelled")}</h2>
              {demand.cancelReason && <p className="ph-muted">{t("buyer.demandDetail.reasonCancelReason", { cancelReason: demand.cancelReason })}</p>}
              <div className="bf-actions">
                <Link to={`/buyer/demands/new?${similar}`} className="ph-btn ph-btn--primary">
                  {t("buyer.demandDetail.postASimilarDemand")}
                </Link>
                <Link to={`/buyer/orders/new?${similar}`} className="ph-btn">
                  {t("buyer.demandDetail.placeBuyOrderInstead")}
                </Link>
              </div>
            </section>
          )}

          {cancellable && (
            <p className="bf-actions bf-actions--end">
              <button type="button" className="ph-text-btn" onClick={() => setDialog("cancel")}>
                {t("buyer.demandDetail.cancelThisDemand")}
              </button>
            </p>
          )}

          <History entries={demand.history} />
        </div>

        <aside className="bf-col-side">
          <Requirements demand={demand} />
        </aside>
      </div>

      <ReasonDialog
        open={dialog === "close"}
        title={t("buyer.demandDetail.closeSubmissionsEarly")}
        text={live > 0 ? t("buyer.demandDetail.evaluateProposalsReceivedFarSuppliersNo", { live, pluralSuffix: live === 1 ? "" : "s" }) : t("buyer.demandDetail.noProposalArrivedYetDemandEnds")}
        confirmLabel={t("buyer.demandDetail.closeNow")}
        onClose={() => setDialog(null)}
        onConfirm={async (reason) => {
          const result = await closeDemandEarly(demand.code, reason);
          return result.ok ? null : result.errors;
        }}
      />
      <ReasonDialog
        open={dialog === "cancel"}
        title={t("buyer.common.cancelCode", { code: demand.code })}
        text={proposals.length ? t("buyer.demandDetail.everySupplierSentProposalToldAll") : t("buyer.demandDetail.theDemandIsWithdrawn")}
        confirmLabel={t("buyer.demandDetail.cancelDemand")}
        danger
        onClose={() => setDialog(null)}
        onConfirm={async (reason) => {
          const result = await cancelDemand(demand.code, reason);
          return result.ok ? null : result.errors;
        }}
      />
    </main>
  );
}

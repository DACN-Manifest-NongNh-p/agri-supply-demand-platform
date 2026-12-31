// One match result (B3.3.5): quantity and clearing price are fixed by the session; the buyer
// confirms or rejects before the deadline. Each result stands alone (FR-B3.3-40).
import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Circle, XCircle } from "lucide-react";
import { PartyLink } from "@/components/parties/PartyLink";
import { GRADE_LABEL, MATCH_LABEL, SESSION_TYPE_LABEL } from "../model/catalog";
import { confirmMatch, rejectMatch, useBuyerData } from "../model/store";
import { formatDateTime } from "../model/time";
import type { MatchResult, PartyConfirmation } from "../model/types";
import type { Errors } from "../model/validation";
import { ConfirmFacts, FormError, Pill, ReasonDialog, TimeLeft } from "../ui/parts";
import { kg, perKg, vnd } from "../ui/format";
import { MATCH_TONE } from "../ui/tones";
import { codeLabel, dataLabel, t } from "@/i18n";

function Side({ label, value }: { label: string; value: PartyConfirmation }) {
  const Icon = value === "CONFIRMED" ? CheckCircle2 : value === "REJECTED" ? XCircle : Circle;
  return (
    <span className={`bf-side bf-side--${value.toLowerCase()}`}>
      <Icon size={14} aria-hidden="true" /> {label}: {value === "PENDING" ? t("buyer.matchCard.notYet") : codeLabel(value)}
    </span>
  );
}

export function MatchCard({ match, showOrder = true }: { match: MatchResult; showOrder?: boolean }) {
  const data = useBuyerData();
  const [rejecting, setRejecting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const open = (match.status === "PENDING_CONFIRMATION" || match.status === "PARTIALLY_CONFIRMED") && match.buyer === "PENDING";
  const session = data.sessions.find((item) => item.code === match.sessionCode);
  const transaction = data.transactions.find((item) => item.sourceRef === match.code);

  return (
    <li className={open ? "ph-card bf-match bf-match--open" : "ph-card bf-match"} id={`match-${match.code}`}>
      <div className="bf-match-top">
        <div>
          <p className="bf-code">
            {match.code}
            {showOrder && (
              <>
                {" · "}
                <Link to={`/buyer/orders/${match.buyOrderCode}`}>{match.buyOrderCode}</Link>
              </>
            )}
            {session && t("buyer.matchCard.sessionTypeSessionScheduled", { sessionType: SESSION_TYPE_LABEL[session.type], scheduled: formatDateTime(session.scheduled) })}
          </p>
          <h3>
            {kg(match.quantity)} {dataLabel(match.crop).toLowerCase()} · {dataLabel(match.variety)}, {GRADE_LABEL[match.grade]}
          </h3>
          <p className="bf-sub">
            {t("common.from")} <PartyLink name={match.supplier} role="supplier" />{t("buyer.matchCard.lot")} <Link to={`/buyer/market/${match.lotCode}`}>{match.lotCode}</Link>
          </p>
        </div>
        <Pill tone={MATCH_TONE[match.status]}>{MATCH_LABEL[match.status]}</Pill>
      </div>

      <dl className="bf-match-figures">
        <div>
          <dt>{t("common.clearingPrice")}</dt>
          <dd>{perKg(match.clearingPrice)}</dd>
        </div>
        <div>
          <dt>{t("common.totalValue")}</dt>
          <dd>{vnd(match.total)}</dd>
        </div>
        <div>
          <dt>{t("buyer.matchCard.confirmation")}</dt>
          <dd className="bf-sides">
            <Side label={t("common.you")} value={match.buyer} />
            <Side label={t("common.supplier")} value={match.supplierSide} />
          </dd>
        </div>
      </dl>

      {match.reason && <p className="ph-muted">{t("buyer.matchCard.reason", { reason: match.reason })}</p>}
      <FormError errors={errors} />

      {open ? (
        <div className="bf-match-actions">
          <span className="ph-muted">
            {t("buyer.common.confirmWithin")} <TimeLeft until={match.deadline} passed={t("buyer.common.deadlinePassed")} />
          </span>
          <button type="button" className="ph-btn" onClick={() => setRejecting(true)}>
            {t("common.reject")}
          </button>
          <button
            type="button"
            className="ph-btn ph-btn--primary"
            onClick={() => setConfirming(true)}
          >
            {t("common.confirm")}
          </button>
        </div>
      ) : transaction ? (
        <p className="bf-match-actions">
          <span className="ph-muted">{t("buyer.matchCard.bothSidesConfirmed")}</span>
          <Link to={`/buyer/transactions/${transaction.code}`} className="ph-link-btn">
            {t("common.transactionCode", { code: transaction.code })}
          </Link>
        </p>
      ) : match.status === "PARTIALLY_CONFIRMED" ? (
        <p className="ph-muted">{t("buyer.matchCard.confirmedWaitingSupplierTransactionCreatedWhen")}</p>
      ) : null}

      <ReasonDialog
        open={confirming}
        noReason
        title={t("buyer.matchCard.confirmOf", { quantity: kg(match.quantity), crop: dataLabel(match.crop).toLowerCase() })}
        text={t("buyer.common.onceConfirmCannotChangeAnswer")}
        confirmLabel={t("buyer.common.yesConfirm")}
        extra={
          <ConfirmFacts
            rows={[
              [t("common.quantity"), kg(match.quantity)],
              [t("common.price"), perKg(match.clearingPrice)],
              [t("common.totalValue"), <strong key="v">{vnd(match.total)}</strong>],
            ]}
            note={t("buyer.matchCard.whenSupplierConfirmsTooTransactionCreated")}
          />
        }
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          const result = confirmMatch(match.code);
          setErrors(result.ok ? {} : result.errors);
          return result.ok ? null : result.errors;
        }}
      />
      <ReasonDialog
        open={rejecting}
        title={t("buyer.matchCard.rejectCode", { code: match.code })}
        text={t("buyer.matchCard.goesBackBuyOrderStillValid", { quantity: kg(match.quantity) })}
        confirmLabel={t("common.rejectResult")}
        danger
        onClose={() => setRejecting(false)}
        onConfirm={(reason) => {
          const result = rejectMatch(match.code, reason);
          return result.ok ? null : result.errors;
        }}
      />
    </li>
  );
}

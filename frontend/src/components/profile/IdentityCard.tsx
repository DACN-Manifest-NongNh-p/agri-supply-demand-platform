// Group 2 of the profile: the business identity a coordinator verifies. Shown read-only; every change goes
// through the verification page, where it is checked again before the account trades on it.
import { ArrowRight, Building2, Clock, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { STATUS_LABEL } from "@/lib/verification/labels";
import type { Status } from "@/lib/verification/types";
import { Policy } from "./ProfilePage";
import { t } from "@/i18n";

export type IdentityRow = { label: string; value: string | null | undefined; wide?: boolean };

type Props = {
  title: string;
  /** null while loading or when the server could not be reached. */
  status: Status | null;
  rows: IdentityRow[];
  /** The verification page, where the details are declared and changes are requested. */
  to: string;
  loading?: boolean;
  error?: string | null;
};

const TONE: Record<Status, string> = {
  NOT_SUBMITTED: "muted",
  PENDING_VERIFICATION: "info",
  UNDER_REVIEW: "info",
  NEEDS_ADDITIONAL_INFORMATION: "warn",
  VERIFIED: "good",
  REJECTED: "bad",
};

/** What happens next for each state, and the button that leads there. */
function next(status: Status): { text: string; action: string } {
  switch (status) {
    case "NOT_SUBMITTED":
      return { text: t("profile.declareTradeSendVerificationSellingBuying"), action: t("profile.startVerification") };
    case "PENDING_VERIFICATION":
    case "UNDER_REVIEW":
      return { text: t("profile.coordinatorCheckingDetailsLockedUntilReview"), action: t("profile.viewTheRequest") };
    case "NEEDS_ADDITIONAL_INFORMATION":
      return { text: t("profile.coordinatorAskedMoreInformationUpdateDetails"), action: t("profile.updateAndResubmit") };
    case "REJECTED":
      return { text: t("profile.verificationTurnedDownReadReasonCorrect"), action: t("profile.seeTheReason") };
    default:
      return { text: t("profile.verifiedFarmoraCoordinatorChangeNameType"), action: t("profile.requestAChange") };
  }
}

export function StatusBadge({ status }: { status: Status | null }) {
  if (!status) return null;
  return <span className={`pf-status pf-status--${TONE[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function IdentityCard({ title, status, rows, to, loading, error }: Props) {
  const shown = rows.filter((row) => row.value?.trim());
  const step = status ? next(status) : null;
  const locked = status === "PENDING_VERIFICATION" || status === "UNDER_REVIEW";

  return (
    <section className="ph-card pf-section pf-identity" aria-labelledby="pf-identity">
      <div className="pf-section-head">
        <h2 id="pf-identity">
          <Building2 size={18} /> {title}
        </h2>
        <span className="pf-head-tags">
          <StatusBadge status={status} />
          <Policy review />
        </span>
      </div>

      {loading ? (
        <p className="ph-muted">{t("profile.loadingYourVerificationRecord")}</p>
      ) : error ? (
        <p className="ph-muted">{t("profile.verificationRecordCouldNotLoadedRight", { error })}</p>
      ) : shown.length === 0 ? (
        <p className="ph-muted">{t("profile.nothingDeclaredYet")}</p>
      ) : (
        <dl className="pf-grid pf-grid--locked">
          {shown.map((row) => (
            <div key={row.label} className={row.wide ? "is-wide" : undefined}>
              <dt>{row.label}</dt>
              <dd>
                <Lock size={11} aria-hidden="true" /> {row.value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {step && (
        <div className={`pf-identity-foot pf-identity-foot--${TONE[status!]}`}>
          {locked && <Clock size={16} aria-hidden="true" />}
          <p>{step.text}</p>
          <Link to={to} className={status === "VERIFIED" ? "ph-btn" : "ph-btn ph-btn--primary"}>
            {step.action} <ArrowRight size={15} />
          </Link>
        </div>
      )}
    </section>
  );
}

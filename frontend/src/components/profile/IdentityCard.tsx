// Group 2 of the profile: the business identity a coordinator verifies. Shown read-only; every change goes
// through the verification page, where it is checked again before the account trades on it.
import { ArrowRight, Building2, Clock, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { STATUS_LABEL } from "@/lib/verification/labels";
import type { Status } from "@/lib/verification/types";
import { Policy } from "./ProfilePage";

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
      return { text: "Declare who you trade as and send it for verification. Selling and buying open once a coordinator verifies it.", action: "Start verification" };
    case "PENDING_VERIFICATION":
    case "UNDER_REVIEW":
      return { text: "A coordinator is checking these details. They are locked until the review ends.", action: "View the request" };
    case "NEEDS_ADDITIONAL_INFORMATION":
      return { text: "The coordinator asked for more information. Update the details or papers and send them back.", action: "Update and resubmit" };
    case "REJECTED":
      return { text: "The verification was turned down. Read the reason, correct the details and send a new request.", action: "See the reason" };
    default:
      return { text: "Verified by a Farmora coordinator. A change to the name, type, representative, ID, tax code or legal address is checked again before it applies.", action: "Request a change" };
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
        <p className="ph-muted">Loading your verification record…</p>
      ) : error ? (
        <p className="ph-muted">Your verification record could not be loaded right now. {error}</p>
      ) : shown.length === 0 ? (
        <p className="ph-muted">Nothing declared yet.</p>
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

// Pieces shared by the production plan and supply lot pages (SRD-02).
import { useState, type ReactNode } from "react";
import { Pill } from "../../Buyer/ui/parts";
import { LOT_STATUS_LABEL, LOT_STATUS_TONE, PLAN_STATUS_LABEL, PLAN_STATUS_TONE, qty } from "@/lib/supply/labels";
import type { LotStatus, PlanStatus } from "@/lib/supply/types";
import type { Problem } from "@/lib/verification/api";
import { t } from "@/i18n";

export function LotStatusPill({ status }: { status: LotStatus }) {
  return <Pill tone={LOT_STATUS_TONE[status]}>{LOT_STATUS_LABEL[status]}</Pill>;
}

export function PlanStatusPill({ status }: { status: PlanStatus }) {
  return <Pill tone={PLAN_STATUS_TONE[status]}>{PLAN_STATUS_LABEL[status]}</Pill>;
}

/** Available, held and sold parts of a lot's total (SRD02-F08). */
export function QuantityMeter({ total, available, reserved, inTransaction, unit }: { total: number; available: number; reserved: number; inTransaction: number; unit: string }) {
  const part = (value: number) => `${total > 0 ? (value / total) * 100 : 0}%`;
  return (
    <div>
      <div className="sm-meter" role="img" aria-label={t("supplier.labels.availableHeldInTransactions", { available: qty(available, unit), reserved: qty(reserved, unit), inTransaction: qty(inTransaction, unit) })}>
        <span className="is-sold" style={{ width: part(inTransaction) }} />
        <span className="is-held" style={{ width: part(reserved) }} />
        <span className="is-available" style={{ width: part(available) }} />
      </div>
      <div className="sm-legend">
        <span>
          <i style={{ background: "var(--ph-green)" }} />
          {t("supplier.labels.available", { available: qty(available, unit) })}
        </span>
        <span>
          <i style={{ background: "#e19a1f" }} />
          {t("supplier.labels.heldReserved", { reserved: qty(reserved, unit) })}
        </span>
        <span>
          <i style={{ background: "#2f6fd6" }} />
          {t("supplier.labels.inTransactions", { inTransaction: qty(inTransaction, unit) })}
        </span>
      </div>
    </div>
  );
}

/** Plan progress: how much of the expected quantity is in lots. */
export function PlanMeter({ expected, declared, unit }: { expected: number; declared: number; unit: string }) {
  const share = expected > 0 ? Math.min(100, (declared / expected) * 100) : 0;
  const over = declared > expected;
  return (
    <div>
      <div className="sm-meter">
        <span className="is-available" style={{ width: `${share}%`, background: over ? "#e19a1f" : undefined }} />
      </div>
      <div className="sm-legend">
        <span>
          {t("supplier.labels.inLotsOfExpected", { declared: qty(declared, unit), expected: qty(expected, unit), warning: over ? t("supplier.labels.aboveThePlan") : "" })}
        </span>
      </div>
    </div>
  );
}

/** Errors the form does not show next to a field, listed together. */
export function OtherErrors({ problem, shown }: { problem: Problem | null; shown: string[] }) {
  if (!problem) return null;
  const rest = Object.entries(problem.fields).filter(([key]) => !shown.some((prefix) => key === prefix || key.startsWith(`${prefix}.`) || key.startsWith(`${prefix}[`)));
  if (rest.length === 0 && Object.keys(problem.fields).length > 0) return null;
  return (
    <div className="bf-form-error" role="alert">
      <span>
        <strong>{problem.message}</strong>
        {rest.length > 0 && (
          <ul>
            {rest.map(([key, message]) => (
              <li key={key}>{message}</li>
            ))}
          </ul>
        )}
      </span>
    </div>
  );
}

/** A two-step button: the first click asks, the second does it. */
export function ConfirmButton({ label, confirmLabel, onConfirm, danger, disabled, children }: { label: string; confirmLabel: string; onConfirm: () => void; danger?: boolean; disabled?: boolean; children?: ReactNode }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className={danger ? "ph-btn ph-btn--warn" : "ph-btn"} disabled={disabled} onClick={() => setAsking(true)}>
        {children}
        {label}
      </button>
    );
  }
  return (
    <span className="bf-confirm">
      <button
        type="button"
        className={danger ? "ph-btn ph-btn--warn" : "ph-btn ph-btn--primary"}
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </button>
      <button type="button" className="ph-btn" onClick={() => setAsking(false)}>
        {t("supplier.labels.keep")}
      </button>
    </span>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="ph-empty">
      <p>{children}</p>
      {action}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="sm-stat">
      <small>{label}</small>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </div>
  );
}

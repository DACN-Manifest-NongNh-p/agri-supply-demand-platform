// Shared lightweight building blocks for Term Sheet & Contract screens: KPI strip, modal popup, and full summary view.
import { useEffect, type ReactNode } from "react";
import { Lock, X } from "lucide-react";
import { COST_BEARER_LABEL, DELIVERY_METHOD_LABEL, formatIsoDate, kg, perKg, vnd } from "@/lib/contract/labels";
import type { AdditionalTerms, TransactionSnapshot } from "@/lib/contract/types";

export type TermStep = "logistics" | "quality" | "payment" | "summary";

export function TradeKpiBar({ snapshot, extra }: { snapshot: TransactionSnapshot; extra?: { label: string; value: string } }) {
  return (
    <div className="ct-kpi-bar" aria-label="Locked transaction summary">
      <div className="ct-kpi">
        <span className="ct-kpi__label">
          <Lock size={11} aria-hidden="true" /> Quantity
        </span>
        <span className="ct-kpi__value">{kg(snapshot.quantity)}</span>
      </div>
      <div className="ct-kpi">
        <span className="ct-kpi__label">
          <Lock size={11} aria-hidden="true" /> Unit price
        </span>
        <span className="ct-kpi__value">{perKg(snapshot.agreedPrice)}</span>
      </div>
      <div className="ct-kpi">
        <span className="ct-kpi__label">
          <Lock size={11} aria-hidden="true" /> Total value
        </span>
        <span className="ct-kpi__value">{vnd(snapshot.totalAmount)}</span>
      </div>
      <div className="ct-kpi">
        <span className="ct-kpi__label">
          <Lock size={11} aria-hidden="true" /> {extra ? extra.label : "Supply lot"}
        </span>
        <span className="ct-kpi__value">{extra ? extra.value : snapshot.lotCode}</span>
      </div>
    </div>
  );
}

export function ModalPopup({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="ct-modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="ct-modal" onClick={(e) => e.stopPropagation()}>
        <header className="ct-modal__head">
          <h2>{title}</h2>
          <button type="button" className="ph-btn ph-btn--icon" aria-label="Close" onClick={onClose}>
            <X size={16} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

const val = (text: string | undefined) => (text?.trim() ? text : <span className="ct-missing">Not filled</span>);

/** Compact scannable summary of ALL entered terms + locked trade snapshot (used on Summary step & Buyer review). */
export function TermSummaryGrid({
  snapshot,
  terms,
  onEditStep,
}: {
  snapshot: TransactionSnapshot;
  terms: AdditionalTerms;
  onEditStep?: (step: TermStep) => void;
}) {
  return (
    <div className="ct-summary-grid">
      <div className="ct-summary-card">
        <div className="ct-summary-card__head">
          <h3>Trade &amp; Parties (Locked)</h3>
          <Lock size={13} aria-hidden="true" />
        </div>
        <dl className="ct-kv">
          <div className="ct-kv__row">
            <dt>Supplier</dt>
            <dd>{snapshot.supplierName}</dd>
          </div>
          <div className="ct-kv__row">
            <dt>Buyer</dt>
            <dd>{snapshot.buyerName}</dd>
          </div>
          <div className="ct-kv__row">
            <dt>Produce</dt>
            <dd>
              {snapshot.crop} · {snapshot.variety} ({snapshot.lotCode})
            </dd>
          </div>
          <div className="ct-kv__row">
            <dt>Value</dt>
            <dd>
              {kg(snapshot.quantity)} × {perKg(snapshot.agreedPrice)} = <strong>{vnd(snapshot.totalAmount)}</strong>
            </dd>
          </div>
        </dl>
      </div>

      <div className="ct-summary-card">
        <div className="ct-summary-card__head">
          <h3>Packaging &amp; Storage</h3>
          {onEditStep && (
            <button type="button" className="ph-link-btn" onClick={() => onEditStep("logistics")}>
              Edit
            </button>
          )}
        </div>
        <dl className="ct-kv">
          <div className="ct-kv__row">
            <dt>Specification</dt>
            <dd>{val(terms.packaging.specification)}</dd>
          </div>
          <div className="ct-kv__row">
            <dt>Material</dt>
            <dd>
              {val(terms.packaging.material)}
              {terms.packaging.unitWeight ? ` · ${terms.packaging.unitWeight}` : ""}
            </dd>
          </div>
          <div className="ct-kv__row">
            <dt>Temperature</dt>
            <dd>{val(terms.storage.temperature)}</dd>
          </div>
          <div className="ct-kv__row">
            <dt>Pre-handover</dt>
            <dd>{val(terms.storage.preHandoverRequirement)}</dd>
          </div>
        </dl>
      </div>

      <div className="ct-summary-card">
        <div className="ct-summary-card__head">
          <h3>Transportation</h3>
          {onEditStep && (
            <button type="button" className="ph-link-btn" onClick={() => onEditStep("logistics")}>
              Edit
            </button>
          )}
        </div>
        <dl className="ct-kv">
          <div className="ct-kv__row">
            <dt>Location</dt>
            <dd>{val(terms.transportation.deliveryLocation)}</dd>
          </div>
          <div className="ct-kv__row">
            <dt>Window</dt>
            <dd>
              {formatIsoDate(terms.transportation.deliveryFrom)} → {formatIsoDate(terms.transportation.deliveryTo)}
            </dd>
          </div>
          <div className="ct-kv__row">
            <dt>Method</dt>
            <dd>
              {DELIVERY_METHOD_LABEL[terms.transportation.deliveryMethod]} · Paid by {COST_BEARER_LABEL[terms.transportation.transportCostBy]}
            </dd>
          </div>
        </dl>
      </div>

      <div className="ct-summary-card">
        <div className="ct-summary-card__head">
          <h3>Quality, Acceptance &amp; Rejection</h3>
          {onEditStep && (
            <button type="button" className="ph-link-btn" onClick={() => onEditStep("quality")}>
              Edit
            </button>
          )}
        </div>
        <dl className="ct-kv">
          <div className="ct-kv__row">
            <dt>Inspection</dt>
            <dd>{val(terms.inspection.method)}</dd>
          </div>
          <div className="ct-kv__row">
            <dt>Tolerance</dt>
            <dd>
              {terms.acceptance.tolerancePercent}% · {terms.acceptance.criteria.filter((c) => c.trim()).length} criteria
            </dd>
          </div>
          <div className="ct-kv__row">
            <dt>Rejection</dt>
            <dd>{val(terms.rejection.conditions)}</dd>
          </div>
        </dl>
      </div>

      <div className="ct-summary-card">
        <div className="ct-summary-card__head">
          <h3>Payment &amp; Other Terms</h3>
          {onEditStep && (
            <button type="button" className="ph-link-btn" onClick={() => onEditStep("payment")}>
              Edit
            </button>
          )}
        </div>
        <dl className="ct-kv">
          <div className="ct-kv__row">
            <dt>Method</dt>
            <dd>{val(terms.settlement.paymentMethod)}</dd>
          </div>
          <div className="ct-kv__row">
            <dt>Instalments</dt>
            <dd>
              {terms.settlement.instalments.map((item, i) => (
                <div key={i}>
                  {item.label}: <strong>{item.percent}%</strong> ({item.dueDays}d)
                </div>
              ))}
            </dd>
          </div>
          {terms.otherTerms.penalties && (
            <div className="ct-kv__row">
              <dt>Penalties</dt>
              <dd>{terms.otherTerms.penalties}</dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
}

// Shared lightweight building blocks for Term Sheet & Contract screens: KPI strip, modal popup, and full summary view.
import { useEffect, type ReactNode } from "react";
import { Lock, X } from "lucide-react";
import { COST_BEARER_LABEL, DELIVERY_METHOD_LABEL, formatIsoDate, kg, perKg, vnd } from "@/lib/contract/labels";
import type { AdditionalTerms, TransactionSnapshot } from "@/lib/contract/types";
import { dataLabel, t } from "@/i18n";

export type TermStep = "logistics" | "quality" | "payment" | "summary";

export function TradeKpiBar({ snapshot, extra }: { snapshot: TransactionSnapshot; extra?: { label: string; value: string } }) {
  return (
    <div className="ct-kpi-bar" aria-label={t("contract.lockedTransactionSummary")}>
      <div className="ct-kpi">
        <span className="ct-kpi__label">
          <Lock size={11} aria-hidden="true" /> {t("common.quantity")}
        </span>
        <span className="ct-kpi__value">{kg(snapshot.quantity)}</span>
      </div>
      <div className="ct-kpi">
        <span className="ct-kpi__label">
          <Lock size={11} aria-hidden="true" /> {t("contract.unitPrice")}
        </span>
        <span className="ct-kpi__value">{perKg(snapshot.agreedPrice)}</span>
      </div>
      <div className="ct-kpi">
        <span className="ct-kpi__label">
          <Lock size={11} aria-hidden="true" /> {t("common.totalValue")}
        </span>
        <span className="ct-kpi__value">{vnd(snapshot.totalAmount)}</span>
      </div>
      <div className="ct-kpi">
        <span className="ct-kpi__label">
          <Lock size={11} aria-hidden="true" /> {extra ? extra.label : t("common.supplyLot")}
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
          <button type="button" className="ph-btn ph-btn--icon" aria-label={t("common.close")} onClick={onClose}>
            <X size={16} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

const val = (text: string | undefined) => (text?.trim() ? text : <span className="ct-missing">{t("contract.notFilled")}</span>);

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
          <h3>{t("contract.tradePartiesLocked")}</h3>
          <Lock size={13} aria-hidden="true" />
        </div>
        <dl className="ct-kv">
          <div className="ct-kv__row">
            <dt>{t("common.supplier")}</dt>
            <dd>{snapshot.supplierName}</dd>
          </div>
          <div className="ct-kv__row">
            <dt>{t("common.buyer")}</dt>
            <dd>{snapshot.buyerName}</dd>
          </div>
          <div className="ct-kv__row">
            <dt>{t("common.produce")}</dt>
            <dd>
              {dataLabel(snapshot.crop)} · {dataLabel(snapshot.variety)} ({snapshot.lotCode})
            </dd>
          </div>
          <div className="ct-kv__row">
            <dt>{t("common.value")}</dt>
            <dd>
              {kg(snapshot.quantity)} × {perKg(snapshot.agreedPrice)} = <strong>{vnd(snapshot.totalAmount)}</strong>
            </dd>
          </div>
        </dl>
      </div>

      <div className="ct-summary-card">
        <div className="ct-summary-card__head">
          <h3>{t("contract.packagingStorage")}</h3>
          {onEditStep && (
            <button type="button" className="ph-link-btn" onClick={() => onEditStep("logistics")}>
              {t("common.edit")}
            </button>
          )}
        </div>
        <dl className="ct-kv">
          <div className="ct-kv__row">
            <dt>{t("common.specification")}</dt>
            <dd>{val(terms.packaging.specification)}</dd>
          </div>
          <div className="ct-kv__row">
            <dt>{t("common.material")}</dt>
            <dd>
              {val(terms.packaging.material)}
              {terms.packaging.unitWeight ? ` · ${terms.packaging.unitWeight}` : ""}
            </dd>
          </div>
          <div className="ct-kv__row">
            <dt>{t("common.temperature")}</dt>
            <dd>{val(terms.storage.temperature)}</dd>
          </div>
          <div className="ct-kv__row">
            <dt>{t("common.preHandover")}</dt>
            <dd>{val(terms.storage.preHandoverRequirement)}</dd>
          </div>
        </dl>
      </div>

      <div className="ct-summary-card">
        <div className="ct-summary-card__head">
          <h3>{t("common.transportation")}</h3>
          {onEditStep && (
            <button type="button" className="ph-link-btn" onClick={() => onEditStep("logistics")}>
              {t("common.edit")}
            </button>
          )}
        </div>
        <dl className="ct-kv">
          <div className="ct-kv__row">
            <dt>{t("common.location")}</dt>
            <dd>{val(terms.transportation.deliveryLocation)}</dd>
          </div>
          <div className="ct-kv__row">
            <dt>{t("common.window")}</dt>
            <dd>
              {formatIsoDate(terms.transportation.deliveryFrom)} → {formatIsoDate(terms.transportation.deliveryTo)}
            </dd>
          </div>
          <div className="ct-kv__row">
            <dt>{t("common.method")}</dt>
            <dd>
              {t("contract.deliveryMethodPaidByCostBearer", { deliveryMethod: DELIVERY_METHOD_LABEL[terms.transportation.deliveryMethod], costBearer: COST_BEARER_LABEL[terms.transportation.transportCostBy] })}
            </dd>
          </div>
        </dl>
      </div>

      <div className="ct-summary-card">
        <div className="ct-summary-card__head">
          <h3>{t("contract.qualityAcceptanceRejection")}</h3>
          {onEditStep && (
            <button type="button" className="ph-link-btn" onClick={() => onEditStep("quality")}>
              {t("common.edit")}
            </button>
          )}
        </div>
        <dl className="ct-kv">
          <div className="ct-kv__row">
            <dt>{t("common.inspection")}</dt>
            <dd>{val(terms.inspection.method)}</dd>
          </div>
          <div className="ct-kv__row">
            <dt>{t("common.tolerance")}</dt>
            <dd>
              {t("contract.tolerancePercentCriteria", { tolerancePercent: terms.acceptance.tolerancePercent, criteria: terms.acceptance.criteria.filter((c) => c.trim()).length })}
            </dd>
          </div>
          <div className="ct-kv__row">
            <dt>{t("common.rejection")}</dt>
            <dd>{val(terms.rejection.conditions)}</dd>
          </div>
        </dl>
      </div>

      <div className="ct-summary-card">
        <div className="ct-summary-card__head">
          <h3>{t("contract.paymentOtherTerms")}</h3>
          {onEditStep && (
            <button type="button" className="ph-link-btn" onClick={() => onEditStep("payment")}>
              {t("common.edit")}
            </button>
          )}
        </div>
        <dl className="ct-kv">
          <div className="ct-kv__row">
            <dt>{t("common.method")}</dt>
            <dd>{val(terms.settlement.paymentMethod)}</dd>
          </div>
          <div className="ct-kv__row">
            <dt>{t("common.instalments")}</dt>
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
              <dt>{t("common.penalties")}</dt>
              <dd>{terms.otherTerms.penalties}</dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
}

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { useSite, type Rule } from "@/lib/site";
import { saveRules } from "./data/adminApi";
import { useJustSaved } from "./data/useJustSaved";
import { SaveBar } from "./sections/SaveBar";
import { t } from "@/i18n";

/** Where each rule takes effect, so the admin knows what a change does. */
const WHERE: Record<Rule["key"], string> = {
  confirmationHours: t("admin.rules.b3ConfirmingMatchAwardAllocation"),
  sessionCutoffMinutes: t("admin.rules.b33OrderMatchingSessions"),
  termSheetReviewHours: t("admin.rules.b4TermSheetReview"),
  contractSigningDays: t("admin.rules.b4ContractConfirmation"),
  transportPlanConfirmHours: t("admin.rules.b5TransportationPlan"),
  acceptanceWindowHours: t("admin.rules.b7DeliveryAcceptance"),
  quantityTolerancePercent: t("admin.rules.b7DeliveryAcceptance"),
  discrepancyResponseHours: t("admin.rules.b7Discrepancies"),
  settlementConfirmHours: t("admin.rules.b8Settlement"),
  paymentReminderDays: t("admin.rules.b8PaymentObligations"),
  maxEvidenceFileSizeMb: t("admin.rules.b6B8EvidenceUploads"),
};

const format = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

/** Deadlines and limits the business flows use; changed here, applied on everyone's next visit. */
export default function RulesPage() {
  const { rules, source } = useSite();
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(rules.map((rule) => [rule.key, format(rule.value)])));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [justSaved, markSaved] = useJustSaved();

  const parsed = (rule: Rule) => Number(draft[rule.key]);
  const invalid = (rule: Rule) => draft[rule.key].trim() === "" || !Number.isFinite(parsed(rule)) || parsed(rule) < rule.min || parsed(rule) > rule.max;
  const changed = rules.filter((rule) => !invalid(rule) && parsed(rule) !== rule.value);
  const bad = rules.find(invalid);
  const offline = source !== "api";

  const save = async () => {
    if (bad) {
      setError(t("admin.rules.mustBeBetweenAnd", { label: bad.label, min: format(bad.min), max: format(bad.max), unit: bad.unit }));
      return;
    }
    setSaving(true);
    setError("");
    try {
      await saveRules(Object.fromEntries(changed.map((rule) => [rule.key, parsed(rule)])));
      markSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("admin.common.couldNotSave"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="ph-main lg-page ad-page ad-page--bar">
      <header className="lg-head">
        <h1>{t("admin.common.operatingRules")}</h1>
        <p>{t("admin.rules.thresholdsDecideWhenSystemActsOwn")}</p>
      </header>

      {offline && <p className="ad-offline">{t("admin.rules.apiNotReachableRulesCannotChanged")}</p>}

      <section className="ph-card ad-panel">
        <ul className="ad-rules">
          {rules.map((rule) => {
            const id = `rule-${rule.key}`;
            const isChanged = !invalid(rule) && parsed(rule) !== rule.value;
            return (
              <li key={rule.key} className="ad-rule">
                <div className="ad-rule-text">
                  <label htmlFor={id}>
                    {rule.label}
                    {rule.value !== rule.defaultValue && !isChanged && <span className="ad-pill ad-pill--soft">{t("admin.common.changed")}</span>}
                    {isChanged && <span className="ad-pill">{t("admin.common.changed")}</span>}
                  </label>
                  <p>{rule.description}</p>
                  <small>
                    {t("admin.rules.defaultAllowed", { where: WHERE[rule.key], value: format(rule.defaultValue), unit: rule.unit, min: format(rule.min), max: format(rule.max) })}
                    {rule.updatedBy && t("admin.rules.lastChangedBy", { updatedBy: rule.updatedBy })}
                  </small>
                </div>
                <div className="ad-rule-input">
                  <span className="ad-unit-input">
                    <input
                      id={id}
                      type="number"
                      inputMode="decimal"
                      min={rule.min}
                      max={rule.max}
                      step={rule.unit === "°C" ? 0.5 : 1}
                      value={draft[rule.key]}
                      aria-invalid={invalid(rule) ? true : undefined}
                      onChange={(event) => setDraft((all) => ({ ...all, [rule.key]: event.target.value }))}
                    />
                    <em>{rule.unit}</em>
                  </span>
                  {parsed(rule) !== rule.defaultValue && (
                    <button type="button" className="ad-reset" onClick={() => setDraft((all) => ({ ...all, [rule.key]: format(rule.defaultValue) }))}>
                      <RotateCcw size={13} /> {t("common.default")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <SaveBar
        dirty={changed.length > 0 || Boolean(bad)}
        saving={saving}
        error={offline ? t("admin.common.apiNotReachable") : error}
        onSave={() => void save()}
        onDiscard={() => {
          setDraft(Object.fromEntries(rules.map((rule) => [rule.key, format(rule.value)])));
          setError("");
        }}
        justSaved={justSaved}
      />
    </main>
  );
}

// B2: supply lots. A lot comes from a production plan, carries its quality, evidence and delivery
// terms, and once published is what every mechanism sells from. One counter per lot:
// available = total − reserved (auctions, sell orders, results waiting) − in transactions.
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Gavel, ListOrdered, PackagePlus, Upload } from "lucide-react";
import { Facts, Field, PageHead, Pill, ReasonDialog, Tabs } from "../Buyer/ui/parts";
import { kg, perKg } from "../Buyer/ui/format";
import { GRADES } from "../Buyer/model/catalog";
import { formatDate, formatDateTime } from "../Buyer/model/time";
import {
  addEvidence,
  cancelLot,
  DELIVERY_METHODS,
  emptyLot,
  lotAvailable,
  lotTradable,
  overCapacity,
  publishLot,
  QUALITY_ATTRIBUTES,
  saveLotDraft,
  STANDARDS,
  toKg,
  updateLot,
  useSupplierData,
  validateLot,
  type LotDraft,
} from "./model/store";
import type { Evidence, SupplyLot } from "./model/types";
import { FormProblem, SellingGate } from "./ui";
import { fileName, LOT_LABEL, LOT_TONE } from "./labels";
import { dataLabel, t, translated } from "@/i18n";

type Filter = "all" | "live" | "DRAFT" | "closed";

export function LotsPage() {
  const data = useSupplierData();
  const [params, setParams] = useSearchParams();
  const filter = (params.get("tab") ?? "all") as Filter;
  const live = (lot: SupplyLot) => ["PUBLISHED", "PARTIALLY_RESERVED", "FULLY_RESERVED", "IN_TRANSACTION"].includes(lot.status);
  const rows = data.lots.filter((lot) => filter === "all" || (filter === "live" ? live(lot) : filter === "DRAFT" ? lot.status === "DRAFT" : !live(lot) && lot.status !== "DRAFT"));
  return (
    <main className="ph-main bf-page">
      <PageHead
        eyebrow={t("common.supplyLots")}
        title={t("supplier.lots.yourSupplyLots")}
        summary={t("supplier.lots.onTheMarketDrafts", { lots: data.lots.filter(live).length, drafts: data.lots.filter((lot) => lot.status === "DRAFT").length })}
        help={t("supplier.lots.createLotProductionPlanDescribeQuality")}
        actions={
          <Link to="/supplier/lots/new" className="ph-btn ph-btn--primary">
            <PackagePlus size={15} /> {t("supplier.common.newLot")}
          </Link>
        }
      />
      <section className="ph-card bo-panel">
        <Tabs
          panel
          label={t("supplier.lots.lotStatus")}
          value={filter}
          onChange={(id) => setParams(id === "all" ? {} : { tab: id }, { replace: true })}
          tabs={[
            { id: "all", label: t("common.all"), count: data.lots.length },
            { id: "live", label: t("common.onTheMarket"), count: data.lots.filter(live).length },
            { id: "DRAFT", label: t("supplier.common.drafts"), count: data.lots.filter((lot) => lot.status === "DRAFT").length, alert: true },
            { id: "closed", label: t("common.closed") },
          ]}
        />
        {rows.length === 0 ? (
          <p className="ph-empty">{t("supplier.lots.noLotsHere")}</p>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>{t("common.lot")}</th>
                  <th>{t("supplier.common.plan")}</th>
                  <th>{t("common.available")}</th>
                  <th className="at-num">{t("supplier.lots.free")}</th>
                  <th className="at-num">{t("common.total")}</th>
                  <th>{t("common.status")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((lot) => (
                  <tr key={lot.code}>
                    <td>
                      <Link to={`/supplier/lots/${lot.code}`} className="at-product">
                        <strong>{lot.code}</strong>
                        <span>
                          {t("supplier.lots.cropVarietyGradePrice", { crop: dataLabel(lot.crop), variety: dataLabel(lot.variety), grade: lot.grade, price: lot.askingPrice ? ` · ${perKg(lot.askingPrice)}` : "" })}
                        </span>
                      </Link>
                    </td>
                    <td className="at-plain">{lot.planCode}</td>
                    <td className="at-plain">
                      {formatDate(lot.availableFrom, false)} – {formatDate(lot.availableUntil, false)}
                    </td>
                    <td className="at-num">{lot.status === "DRAFT" ? "—" : kg(lotAvailable(lot))}</td>
                    <td className="at-num">{kg(lot.total)}</td>
                    <td>
                      <Pill tone={LOT_TONE[lot.status]}>{LOT_LABEL[lot.status]}</Pill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

const EVIDENCE_TYPES: { value: Evidence["type"]; label: string }[] = translated(() => [
  { value: "PRODUCE_PHOTO", label: t("common.photoOfTheProduce") },
  { value: "HARVEST_VIDEO", label: t("supplier.lots.harvestVideo") },
  { value: "LAB_RESULT", label: t("supplier.lots.labResult") },
  { value: "CERTIFICATE", label: t("common.certificate") },
  { value: "OTHER", label: t("common.other") },
]);

export function LotFormPage() {
  const data = useSupplierData();
  const navigate = useNavigate();
  const { code } = useParams();
  const [params] = useSearchParams();
  const existing = code ? data.lots.find((lot) => lot.code === code && lot.status === "DRAFT") : undefined;
  const plans = data.plans.filter((plan) => data.areas.find((area) => area.code === plan.areaCode)?.status === "VERIFIED");
  const [draft, setDraft] = useState<LotDraft>(() => (existing ? { ...existing } : emptyLot(params.get("plan") ?? plans[0]?.code ?? "")));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [evidenceType, setEvidenceType] = useState<Evidence["type"]>("PRODUCE_PHOTO");
  const set = <K extends keyof LotDraft>(key: K, value: LotDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const plan = data.plans.find((item) => item.code === draft.planCode);
  const over = overCapacity(draft, code);

  const save = (andOpen: boolean) => {
    const result = saveLotDraft(draft, existing?.code);
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    if (andOpen) navigate(`/supplier/lots/${result.value}`);
    return result.value;
  };

  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/lots" className="ph-back">
        <ArrowLeft size={16} /> {t("common.supplyLots")}
      </Link>
      <PageHead eyebrow={existing ? t("supplier.common.draftCode", { code: existing.code }) : t("common.newSupplyLot")} title={plan ? `${dataLabel(plan.crop)} · ${dataLabel(plan.variety)}` : t("supplier.common.chooseAProductionPlan")} summary={t("supplier.lots.saveDraftAnyTimePublishingChecks")} />
      {plans.length === 0 && (
        <p className="bf-gate">
          {t("supplier.lots.createProductionPlanVerifiedAreaFirst")} <Link to="/supplier/plans">{t("supplier.common.productionPlans")}</Link>
        </p>
      )}
      <form
        className="lc-form"
        onSubmit={(event) => {
          event.preventDefault();
          const errs = validateLot(draft);
          if (Object.keys(errs).length) return setErrors(errs);
          save(true);
        }}
      >
        <section className="ph-card bf-form-section">
          <h2>{t("supplier.lots.part1Basics")}</h2>
          <div className="bf-grid">
            <Field label={t("common.productionPlan")} error={errors.planCode}>
              <select value={draft.planCode} onChange={(e) => set("planCode", e.target.value)}>
                <option value="">{t("common.choose")}</option>
                {plans.map((item) => <option key={item.code} value={item.code}>{item.code} · {dataLabel(item.crop)} {dataLabel(item.variety)} · {item.areaCode}</option>)}
              </select>
            </Field>
            <Field label={t("supplier.lots.lotNameOptional")}>
              <input value={draft.name ?? ""} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field label={t("common.description")} error={errors.description} wide>
              <textarea rows={2} value={draft.description} onChange={(e) => set("description", e.target.value)} />
            </Field>
            <Field label={t("common.grade")}>
              <select value={draft.grade} onChange={(e) => set("grade", e.target.value as LotDraft["grade"])}>
                {GRADES.map((item) => <option key={item}>{item}</option>)}
              </select>
            </Field>
            <Field label={t("common.quantityKg")} error={errors.total} hint={plan ? t("supplier.lots.planExpects", { plan: kg(toKg(plan)) }) : undefined}>
              <input type="number" min={0} value={draft.total || ""} onChange={(e) => set("total", Number(e.target.value))} />
            </Field>
            <Field label={t("supplier.common.harvestedOn")} error={errors.harvest} hint={t("supplier.lots.expectedDateNotHarvestedYet")}>
              <input type="date" value={draft.harvestDate ?? ""} onChange={(e) => set("harvestDate", e.target.value || undefined)} />
            </Field>
            <Field label={t("supplier.common.expectedHarvest")}>
              <input type="date" value={draft.expectedHarvestDate ?? ""} onChange={(e) => set("expectedHarvestDate", e.target.value || undefined)} />
            </Field>
            <Field label={t("supplier.lots.availableFrom")} error={errors.availableFrom}>
              <input type="date" value={draft.availableFrom} onChange={(e) => set("availableFrom", e.target.value)} />
            </Field>
            <Field label={t("supplier.lots.sellBy")}>
              <input type="date" value={draft.availableUntil} onChange={(e) => set("availableUntil", e.target.value)} />
            </Field>
            <Field label={t("supplier.lots.minimumOrderKgOptional")} error={errors.moq}>
              <input type="number" min={0} value={draft.moq ?? ""} onChange={(e) => set("moq", e.target.value ? Number(e.target.value) : undefined)} />
            </Field>
            <Field label={t("common.partialOrders")} group>
              <label className="bf-checks">
                <input type="checkbox" checked={draft.partial} onChange={(e) => set("partial", e.target.checked)} /> {t("supplier.common.buyersMayTakePartLot")}
              </label>
            </Field>
          </div>
          {over && <p className="bf-callout bf-callout--warn">{t("supplier.lots.lotsPlanWouldTotalMoreExpects", { declared: kg(over.declared + draft.total), expected: kg(over.expected) })}</p>}
        </section>

        <section className="ph-card bf-form-section">
          <h2>{t("supplier.lots.part2QualityAndEvidence")}</h2>
          <div className="bf-grid">
            {QUALITY_ATTRIBUTES.map((attr) => (
              <Field key={attr.name} label={`${dataLabel(attr.name)}${attr.required ? "" : t("supplier.lots.optional")}`} error={errors[`q:${attr.name}`]}>
                <input value={draft.quality[attr.name] ?? ""} placeholder={attr.hint} onChange={(e) => set("quality", { ...draft.quality, [attr.name]: e.target.value })} />
              </Field>
            ))}
            <Field label={t("supplier.common.standards")} error={errors.standards} group>
              <div className="bf-checks">
                {STANDARDS.map((item) => (
                  <label key={item}>
                    <input type="checkbox" checked={draft.standards.includes(item)} onChange={(e) => set("standards", e.target.checked ? [...draft.standards, item] : draft.standards.filter((x) => x !== item))} /> {dataLabel(item)}
                  </label>
                ))}
              </div>
            </Field>
            <Field label={t("common.packaging")} error={errors.packaging}>
              <input value={draft.packaging} placeholder={t("supplier.lots.cratesCartons")} onChange={(e) => set("packaging", e.target.value)} />
            </Field>
            <Field label={t("supplier.common.packSize")} error={errors.packSize}>
              <input value={draft.packSize} placeholder={t("supplier.lots.quantity20Kg")} onChange={(e) => set("packSize", e.target.value)} />
            </Field>
            <Field label={t("common.storage")} error={errors.storage}>
              <input value={draft.storage} placeholder={t("supplier.lots.ambientColdRoom")} onChange={(e) => set("storage", e.target.value)} />
            </Field>
            <Field label={t("common.evidence")} error={errors.evidence} wide group>
              <div className="sp-upload">
                <select value={evidenceType} onChange={(e) => setEvidenceType(e.target.value as Evidence["type"])}>
                  {EVIDENCE_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
                <label className="ph-btn">
                  <Upload size={14} /> {t("supplier.lots.upload")}
                  <input
                    type="file"
                    hidden
                    onChange={(e) => {
                      const name = fileName(e);
                      if (name) set("evidence", [...draft.evidence, addEvidence(evidenceType, name)]);
                    }}
                  />
                </label>
                {draft.evidence.map((item) => (
                  <Pill key={item.id} tone="good">
                    {EVIDENCE_TYPES.find((type) => type.value === item.type)?.label}: {item.name}
                  </Pill>
                ))}
              </div>
            </Field>
            <Field label={t("supplier.common.accuracy")} error={errors.accuracy} wide group>
              <label className="bf-checks">
                <input type="checkbox" checked={!!draft.accuracyConfirmedAt} onChange={(e) => set("accuracyConfirmedAt", e.target.checked ? Date.now() : undefined)} /> {t("supplier.lots.iConfirmInformationAccurateBuyersRely")}
              </label>
            </Field>
          </div>
        </section>

        <section className="ph-card bf-form-section">
          <h2>{t("supplier.lots.part3PriceAndDelivery")}</h2>
          <div className="bf-grid">
            <Field label={t("supplier.lots.askingPricePerKgOptional")} error={errors.askingPrice}>
              <input type="number" min={0} value={draft.askingPrice ?? ""} onChange={(e) => set("askingPrice", e.target.value ? Number(e.target.value) : undefined)} />
            </Field>
            <Field label={t("common.deliveryMethod")} error={errors.deliveryMethod}>
              <select value={draft.deliveryMethod ?? ""} onChange={(e) => set("deliveryMethod", (e.target.value || undefined) as LotDraft["deliveryMethod"])}>
                <option value="">{t("common.choose")}</option>
                {DELIVERY_METHODS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </Field>
            <Field label={t("supplier.common.handoverLocation")} error={errors.deliveryLocation} wide>
              <input value={draft.deliveryLocation} onChange={(e) => set("deliveryLocation", e.target.value)} />
            </Field>
            <Field label={t("common.otherTerms")} wide>
              <input value={draft.termsNote ?? ""} onChange={(e) => set("termsNote", e.target.value)} />
            </Field>
          </div>
        </section>
        <FormProblem errors={errors} />
        <div className="bf-actions">
          <button type="button" className="ph-btn" onClick={() => save(true)}>
            {t("common.saveDraft")}
          </button>
          <button type="submit" className="ph-btn ph-btn--primary">
            {t("supplier.lots.checkAndContinue")}
          </button>
        </div>
      </form>
    </main>
  );
}

export function LotDetailPage() {
  const { code } = useParams();
  const data = useSupplierData();
  const lot = data.lots.find((item) => item.code === code);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [asking, setAsking] = useState<"publish" | "cancel" | null>(null);
  const [editing, setEditing] = useState(false);
  const [changes, setChanges] = useState({ total: 0, askingPrice: 0, availableUntil: "", reason: "" });
  if (!lot) {
    return (
      <main className="ph-main">
        <Link to="/supplier/lots" className="ph-back">
          <ArrowLeft size={16} /> {t("common.supplyLots")}
        </Link>
        <p className="ph-empty">{t("common.lot")} {code} {t("common.wasNotFound")}</p>
      </main>
    );
  }
  const over = overCapacity(lot, lot.code);
  const missing = lot.status === "DRAFT" ? validateLot(lot) : {};
  const editable = ["PUBLISHED", "PARTIALLY_RESERVED", "EXPIRED"].includes(lot.status);

  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/lots" className="ph-back">
        <ArrowLeft size={16} /> {t("common.supplyLots")}
      </Link>
      <PageHead
        eyebrow={t("common.supplyLotCode", { code: lot.code })}
        title={t("supplier.lots.cropVarietyGrade", { crop: dataLabel(lot.crop), variety: dataLabel(lot.variety), grade: lot.grade })}
        summary={lot.description}
        actions={<Pill tone={LOT_TONE[lot.status]}>{LOT_LABEL[lot.status]}</Pill>}
      />
      <div className="bf-columns">
        <div className="bf-col-main">
          {lot.status === "DRAFT" && (
            <section className="ph-card bf-section">
              <h2>{t("common.publish")}</h2>
              {Object.keys(missing).length > 0 ? (
                <>
                  <p className="bf-callout bf-callout--warn">{t("supplier.lots.stillMissing", { missing: Object.values(missing).join(" ") })}</p>
                  <Link to={`/supplier/lots/${lot.code}/edit`} className="ph-btn">
                    {t("common.editDraft")}
                  </Link>
                </>
              ) : (
                <>
                  <SellingGate />
                  <div className="bf-actions">
                    <Link to={`/supplier/lots/${lot.code}/edit`} className="ph-btn">
                      {t("common.editDraft")}
                    </Link>
                    <button
                      type="button"
                      className="ph-btn ph-btn--primary"
                      onClick={() => {
                        if (over) return setAsking("publish");
                        const result = publishLot(lot.code);
                        setErrors(result.ok ? {} : result.errors);
                      }}
                    >
                      {t("common.publishLot")}
                    </button>
                  </div>
                </>
              )}
              <FormProblem errors={errors} />
            </section>
          )}
          {lotTradable(lot) && (
            <section className="ph-card bf-section">
              <h2>{t("supplier.lots.sellFromThisLot")}</h2>
              <div className="bf-actions">
                <Link to={`/supplier/sell-orders?lot=${lot.code}`} className="ph-btn">
                  <ListOrdered size={14} /> {t("supplier.lots.placeASellOrder")}
                </Link>
                <Link to="/supplier/demands" className="ph-btn">
                  {t("supplier.lots.answerADemand")}
                </Link>
                <Link to={`/supplier/auctions/new?lot=${lot.code}`} className="ph-btn">
                  <Gavel size={14} /> {t("supplier.lots.startAnAuction")}
                </Link>
              </div>
            </section>
          )}
          <section className="ph-card bf-section">
            <h2>{t("common.details")}</h2>
            <Facts
              items={[
                [t("supplier.lots.planOrArea"), `${lot.planCode} · ${lot.areaCode}`],
                [t("common.harvest"), lot.harvestDate ? formatDate(lot.harvestDate) : lot.expectedHarvestDate ? t("common.expectedExpectedHarvestDate", { expectedHarvestDate: formatDate(lot.expectedHarvestDate) }) : undefined],
                [t("common.available"), `${formatDate(lot.availableFrom, false)} – ${formatDate(lot.availableUntil, false)}`],
                [t("common.quality"), Object.entries(lot.quality).filter(([, v]) => v).map(([k, v]) => `${dataLabel(k)}: ${v}`).join(" · ")],
                [t("supplier.common.standards"), lot.standards.join(", ")],
                [t("common.packaging"), `${lot.packaging} · ${lot.packSize} · ${lot.storage}`],
                [t("common.evidence"), lot.evidence.map((item) => item.name).join(", ")],
                [t("common.askingPrice"), lot.askingPrice ? perKg(lot.askingPrice) : t("common.notSet")],
                [t("common.delivery"), `${lot.deliveryLocation}${lot.deliveryMethod ? ` · ${DELIVERY_METHODS.find((m) => m.value === lot.deliveryMethod)?.label}` : ""}`],
                [t("common.minimumOrder"), lot.moq ? kg(lot.moq) : undefined],
                [t("common.otherTerms"), lot.termsNote],
                [t("supplier.lots.cancelledBecause"), lot.cancelReason],
              ]}
            />
          </section>
          {editable && (
            <section className="ph-card bf-section">
              <h2>{t("supplier.lots.changeTheLot")}</h2>
              {!editing ? (
                <div className="bf-actions">
                  <button
                    type="button"
                    className="ph-btn"
                    onClick={() => {
                      setChanges({ total: lot.total, askingPrice: lot.askingPrice ?? 0, availableUntil: lot.availableUntil, reason: "" });
                      setEditing(true);
                    }}
                  >
                    {t("supplier.lots.editQuantityPriceDates")}
                  </button>
                  <button type="button" className="ph-btn ph-btn--warn" onClick={() => setAsking("cancel")}>
                    {t("supplier.common.cancelLot")}
                  </button>
                </div>
              ) : (
                <form
                  className="lc-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const result = updateLot(lot.code, { total: changes.total, askingPrice: changes.askingPrice || undefined, availableUntil: changes.availableUntil }, changes.reason);
                    setErrors(result.ok ? {} : result.errors);
                    if (result.ok) setEditing(false);
                  }}
                >
                  <div className="bf-grid">
                    <Field label={t("supplier.lots.totalKg")} error={errors.total} hint={t("supplier.lots.quantityHeldOrSold", { reserved: kg(lot.reserved + lot.inTransaction) })}>
                      <input type="number" value={changes.total} onChange={(e) => setChanges({ ...changes, total: Number(e.target.value) })} />
                    </Field>
                    <Field label={t("common.askingPricePerKg")} error={errors.askingPrice}>
                      <input type="number" value={changes.askingPrice || ""} onChange={(e) => setChanges({ ...changes, askingPrice: Number(e.target.value) })} />
                    </Field>
                    <Field label={t("supplier.lots.sellBy")} error={errors.availableUntil}>
                      <input type="date" value={changes.availableUntil} onChange={(e) => setChanges({ ...changes, availableUntil: e.target.value })} />
                    </Field>
                    <Field label={t("supplier.lots.whyChangedBuyersSeeNewVersion")} error={errors.reason} wide>
                      <input value={changes.reason} onChange={(e) => setChanges({ ...changes, reason: e.target.value })} />
                    </Field>
                  </div>
                  <FormProblem errors={errors} />
                  <div className="bf-actions">
                    <button type="button" className="ph-btn" onClick={() => setEditing(false)}>
                      {t("common.back")}
                    </button>
                    <button type="submit" className="ph-btn ph-btn--primary">
                      {t("supplier.lots.saveNewVersion")}
                    </button>
                  </div>
                </form>
              )}
              {!editing && <FormProblem errors={errors} />}
            </section>
          )}
        </div>
        <aside className="bf-col-side">
          <section className="ph-card bf-sticky">
            <h2>{t("common.quantity")}</h2>
            <Facts
              items={[
                [t("common.total"), kg(lot.total)],
                [t("supplier.lots.reserved"), kg(lot.reserved)],
                [t("supplier.common.inTransactions"), kg(lot.inTransaction)],
                [t("supplier.lots.free"), <strong key="f">{kg(lotAvailable(lot))}</strong>],
              ]}
            />
          </section>
          {lot.versions.length > 0 && (
            <section className="ph-card">
              <h2>{t("supplier.common.versions")}</h2>
              <ol className="sp-versions">
                {[...lot.versions].reverse().map((version) => (
                  <li key={version.number}>
                    <strong>{t("supplier.lots.vNumber", { number: version.number })}</strong> · {formatDateTime(version.at)}
                    <small>{version.reason}</small>
                    <small>{version.snapshot}</small>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </aside>
      </div>
      <ReasonDialog
        open={asking === "publish"}
        title={t("supplier.lots.morePlanExpects")}
        text={over ? t("supplier.lots.lotsWouldTotalAboveExpectedExplain", { planCode: lot.planCode, declared: kg(over.declared + lot.total), expected: kg(over.expected) }) : ""}
        confirmLabel={t("common.publish")}
        onClose={() => setAsking(null)}
        onConfirm={(reason) => {
          const result = publishLot(lot.code, reason);
          return result.ok ? null : { reason: result.errors.overReason ?? "", form: result.errors.form ?? result.errors.gate ?? "" };
        }}
      />
      <ReasonDialog
        open={asking === "cancel"}
        title={t("supplier.common.cancelCode", { code: lot.code })}
        text={t("supplier.lots.cancelledLotLeavesMarketHeldSold")}
        confirmLabel={t("supplier.common.cancelLot")}
        danger
        onClose={() => setAsking(null)}
        onConfirm={(reason) => {
          const result = cancelLot(lot.code, reason);
          return result.ok ? null : result.errors;
        }}
      />
    </main>
  );
}

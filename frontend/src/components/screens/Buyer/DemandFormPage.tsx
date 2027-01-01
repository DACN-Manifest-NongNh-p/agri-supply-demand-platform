// B3.1.1: create a demand (saved as a draft), or edit a draft. Publishing is a separate step on the
// demand page, where the deadline, supplier scope and selection criteria are set (B3.1.2).
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { GRADE_LABEL, GRADES } from "./model/catalog";
import { useCatalog } from "@/lib/supply/api";
import { ProductPicker } from "./sections/ProductPicker";
import { saveDemand, useBuyerData } from "./model/store";
import { addedAddressId, addWarehousePath, dropDraft, keepDraft, keptDraft } from "./model/formDraft";
import { addDays, formatDateRange, todayIso } from "./model/time";
import type { QualityGrade } from "./model/types";
import type { DemandDraft, Errors } from "./model/validation";
import { formatAddress } from "./data/mockBuyer";
import { AddressPicker } from "./ui/AddressPicker";
import { Field, FormError, PageHead } from "./ui/parts";
import { kg, vnd } from "./ui/format";
import { dataLabel, t } from "@/i18n";

export default function DemandFormPage() {
  const { code } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname + location.search;
  const data = useBuyerData();
  const catalog = useCatalog();
  const editing = code ? data.demands.find((item) => item.code === code) : undefined;
  const home = data.addresses[0];
  const [draft, setDraft] = useState<DemandDraft>(() => {
    const kept = keptDraft<DemandDraft>(path, location.state);
    const added = data.addresses.find((item) => item.id === addedAddressId(location.state));
    if (kept) return added ? { ...kept, deliveryLocation: formatAddress(added) } : kept;
    return editing
      ? { ...editing }
      : {
          crop: params.get("crop") ?? "",
          variety: params.get("variety") ?? undefined,
          productDescription: "",
          quantity: 0,
          unit: "kg",
          deliveryFrom: addDays(todayIso(), 5),
          deliveryTo: addDays(todayIso(), 7),
          deliveryLocation: home ? formatAddress(home) : "",
          requiredCertifications: [],
        };
  });
  const [errors, setErrors] = useState<Errors>({});
  const varieties = catalog.varieties.filter((item) => item.crop === draft.crop).map((item) => item.name);
  const standards = catalog.standards.filter((item) => item.crops.length === 0 || !draft.crop || item.crops.includes(draft.crop));

  if (code && (!editing || editing.status !== "DRAFT")) {
    return (
      <main className="ph-main">
        <Link to={code ? `/buyer/demands/${code}` : "/buyer/demands"} className="ph-back">
          <ArrowLeft size={16} /> {t("common.back")}
        </Link>
        <p className="ph-empty">{editing ? t("buyer.demandForm.onlyDraftEditedAfterPublishingQuantity") : t("buyer.demandForm.demandWasNotFound", { code })}</p>
      </main>
    );
  }

  const set = <K extends keyof DemandDraft>(key: K, value: DemandDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key as string] ? { ...current, [key]: "" } : current));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = await saveDemand(draft, editing?.code);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    dropDraft(path);
    navigate(`/buyer/demands/${result.value}`);
  };

  return (
    <main className="ph-main bf-page">
      <Link to={editing ? `/buyer/demands/${editing.code}` : "/buyer/demands"} className="ph-back">
        <ArrowLeft size={16} /> {editing ? editing.code : t("common.demands")}
      </Link>
      <PageHead
        eyebrow={editing ? t("buyer.demandForm.editDraft", { code: editing.code }) : t("buyer.common.newDemand")}
        title={t("buyer.demandForm.whatDoYouNeed")}
        summary={t("buyer.demandForm.savedDraftPublishNextStep")}
      />

      <form className="bf-columns" onSubmit={submit} noValidate>
        <div className="bf-col-main">
          <section className="ph-card bf-form-section">
            <h2>{t("common.product")}</h2>
            <div className="bf-grid">
              <Field group label={t("common.product")} error={errors.crop} wide>
                <ProductPicker
                  value={draft.crop}
                  usual={data.profile.procurementCategories}
                  stats={(name) => ({ lots: data.lots.filter((lot) => lot.crop === name && lot.available > 0).length })}
                  onChange={(name) => {
                    set("crop", name);
                    set("variety", undefined);
                  }}
                />
              </Field>
              <Field label={t("buyer.demandForm.varietyOptional")} error={errors.variety}>
                <select value={draft.variety ?? ""} onChange={(event) => set("variety", event.target.value || undefined)} disabled={!draft.crop}>
                  <option value="">{t("buyer.common.anyVariety")}</option>
                  {varieties.map((variety) => (
                    <option key={variety} value={variety}>{dataLabel(variety)}</option>
                  ))}
                </select>
              </Field>
              <Field label={t("buyer.demandForm.productDescription")} error={errors.productDescription} wide>
                <input value={draft.productDescription} placeholder={t("buyer.demandForm.eGRedFleshDragonFruit")} onChange={(event) => set("productDescription", event.target.value)} />
              </Field>
            </div>
          </section>

          <section className="ph-card bf-form-section">
            <h2>{t("common.quantity")}</h2>
            <div className="bf-grid">
              <Field label={t("buyer.demandForm.quantityNeededKg")} error={errors.quantity} hint={t("buyer.demandForm.eachProposalOfferUpQuantity")}>
                <input type="number" min={1} inputMode="numeric" value={draft.quantity || ""} onChange={(event) => set("quantity", Number(event.target.value))} />
              </Field>
            </div>
          </section>

          <section className="ph-card bf-form-section">
            <h2>{t("buyer.demandForm.qualityOptional")}</h2>
            <div className="bf-grid">
              <Field group label={t("buyer.demandForm.qualityStandard")}>
                <div className="bf-radios">
                  <label>
                    <input type="radio" name="grade" checked={!draft.qualityStandard} onChange={() => set("qualityStandard", undefined)} /> {t("buyer.demandForm.notSpecified")}
                  </label>
                  {GRADES.map((grade) => (
                    <label key={grade}>
                      <input type="radio" name="grade" checked={draft.qualityStandard === grade} onChange={() => set("qualityStandard", grade as QualityGrade)} />
                      {GRADE_LABEL[grade]}
                    </label>
                  ))}
                </div>
              </Field>
              <Field label={t("buyer.common.sizeRipenessPacking")} wide>
                <input value={draft.qualityNotes ?? ""} onChange={(event) => set("qualityNotes", event.target.value || undefined)} />
              </Field>
            </div>
          </section>

          <section className="ph-card bf-form-section">
            <h2>{t("common.delivery")}</h2>
            <div className="bf-grid">
              <Field label={t("buyer.demandForm.deliverFrom")} error={errors.deliveryFrom}>
                <input type="date" min={addDays(todayIso(), 1)} value={draft.deliveryFrom} onChange={(event) => set("deliveryFrom", event.target.value)} />
              </Field>
              <Field label={t("buyer.demandForm.deliverUntil")} error={errors.deliveryTo}>
                <input type="date" min={draft.deliveryFrom} value={draft.deliveryTo} onChange={(event) => set("deliveryTo", event.target.value)} />
              </Field>
              <Field group label={t("buyer.common.deliverTo")} error={errors.deliveryLocation} wide>
                <AddressPicker
                  value={draft.deliveryLocation}
                  invalid={!!errors.deliveryLocation}
                  onChange={(address) => set("deliveryLocation", formatAddress(address))}
                  onAdd={() => {
                    keepDraft(path, draft);
                    navigate(addWarehousePath(path));
                  }}
                />
              </Field>
            </div>
          </section>

          <section className="ph-card bf-form-section">
            <h2>{t("buyer.demandForm.commercialOptional")}</h2>
            <div className="bf-grid">
              <Field label={t("buyer.demandForm.budgetVnd")} error={errors.budget} hint={t("buyer.demandForm.shownOnlyToYou")}>
                <input type="number" min={0} step={100000} inputMode="numeric" value={draft.budget ?? ""} onChange={(event) => set("budget", event.target.value ? Number(event.target.value) : undefined)} />
              </Field>
              <Field label={t("buyer.common.commercialTerms")} wide>
                <input value={draft.commercialTerms ?? ""} placeholder={t("buyer.demandForm.eGDeliveredUnloadedDc")} onChange={(event) => set("commercialTerms", event.target.value || undefined)} />
              </Field>
            </div>
          </section>

          <section className="ph-card bf-form-section">
            <h2>{t("buyer.demandForm.additionalRequirementsOptional")}</h2>
            <div className="bf-grid">
              <Field group label={t("buyer.demandForm.certificatesProposalsMustInclude")} wide>
                <div className="bf-checks">
                  {standards.map(({ code: cert, name }) => (
                    <label key={cert} title={name}>
                      <input
                        type="checkbox"
                        checked={draft.requiredCertifications.includes(cert)}
                        onChange={() => set("requiredCertifications", draft.requiredCertifications.includes(cert) ? draft.requiredCertifications.filter((item) => item !== cert) : [...draft.requiredCertifications, cert])}
                      />
                      {dataLabel(name)}
                    </label>
                  ))}
                </div>
              </Field>
              <Field label={t("buyer.demandForm.otherDocumentsOrRequirements")} wide>
                <textarea rows={2} value={draft.additionalRequirements ?? ""} onChange={(event) => set("additionalRequirements", event.target.value || undefined)} />
              </Field>
            </div>
          </section>
        </div>

        <aside className="bf-col-side">
          <div className="ph-card bf-sticky">
            <h2>{t("common.draft")}</h2>
            <dl className="bf-facts">
              <div>
                <dt>{t("common.product")}</dt>
                <dd>{draft.crop ? `${dataLabel(draft.crop)}${draft.variety ? ` · ${dataLabel(draft.variety)}` : ""}` : "—"}</dd>
              </div>
              <div>
                <dt>{t("common.quantity")}</dt>
                <dd>{draft.quantity > 0 ? kg(draft.quantity) : "—"}</dd>
              </div>
              <div>
                <dt>{t("common.delivery")}</dt>
                <dd>{draft.deliveryFrom && draft.deliveryTo ? formatDateRange(draft.deliveryFrom, draft.deliveryTo) : "—"}</dd>
              </div>
              {draft.budget ? (
                <div>
                  <dt>{t("buyer.demandForm.budget")}</dt>
                  <dd>{vnd(draft.budget)}</dd>
                </div>
              ) : null}
            </dl>
            <FormError errors={errors} />
            {Object.keys(errors).length > 0 && !errors.form && <p className="bf-error">{t("buyer.demandForm.fixTheHighlightedFields")}</p>}
            <button type="submit" className="ph-btn ph-btn--primary">
              {t("common.saveDraft")}
            </button>
            <p className="ph-muted bf-small">{t("buyer.demandForm.nextSetSubmissionDeadlineMayPropose")}</p>
          </div>
        </aside>
      </form>
    </main>
  );
}

// B0-Buyer: business, registered address, representative, procurement and documents, verified on
// the backend in two checks (business, then representative).
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Building2, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useSite } from "@/lib/site";
import { getKeycloakIdentity } from "@/lib/keycloak";
import {
  AddressSearch,
  CoordinatorAsk,
  FormSection,
  HeadActions,
  LoadFailed,
  Loading,
  PaperFields,
  ProvinceInput,
  ReviewTrack,
  ServerProblem,
  Timeline,
} from "@/components/verification/VerificationKit";
import { requestedDocuments, useDraft, usePapers } from "@/components/verification/papers";
import { buyerApi, refreshSummary, useAction, useResource } from "@/lib/verification/api";
import { BUSINESS_TYPE_LABEL, canSubmit, FREQUENCY_LABEL, formatDay, formatWhen, ownerCanEdit, PROVINCES, REP_TYPE_LABEL } from "@/lib/verification/labels";
import type { BusinessType, BuyerProfile, BuyerProfileInput, Frequency, RepType } from "@/lib/verification/types";
import { Field, PageHead } from "./ui/parts";
import { Combobox } from "@/components/ui/Combobox";
import { toOptions } from "@/components/ui/options";
import { syncBuyerProfile } from "./model/store";
import { dataLabel, t } from "@/i18n";

const STEPS = [t("common.details"), t("common.submitted"), t("common.businessCheck"), t("common.representativeCheck"), t("common.verified")];

const CRITICAL: (keyof BuyerProfileInput)[] = ["businessName", "businessType", "businessRegNo", "taxCode", "country", "province", "ward", "streetAddress", "repName", "repPosition", "repEmail", "repPhone", "repType"];

function stepOf(profile: BuyerProfile) {
  switch (profile.review.status) {
    case "PENDING_VERIFICATION":
      return 1;
    case "UNDER_REVIEW":
      return profile.currentStage === "REPRESENTATIVE" ? 3 : 2;
    case "VERIFIED":
      return 5;
    default:
      return 0;
  }
}

const toInput = (profile: BuyerProfile): BuyerProfileInput => {
  const account = getKeycloakIdentity();
  const fresh = !profile.created;
  return {
    businessName: profile.businessName ?? "",
    businessType: (profile.businessType as BusinessType) ?? "",
    businessRegNo: profile.businessRegNo ?? "",
    taxCode: profile.taxCode ?? "",
    industry: profile.industry ?? "",
    businessDescription: profile.businessDescription ?? "",
    website: profile.website ?? "",
    businessEmail: profile.businessEmail ?? "",
    businessPhone: profile.businessPhone ?? "",
    country: profile.country ?? "VN",
    province: profile.province ?? "",
    ward: profile.ward ?? "",
    streetAddress: profile.streetAddress ?? "",
    addressPlaceRef: profile.addressPlaceRef,
    repName: profile.repName ?? (fresh ? account.name : ""),
    repPosition: profile.repPosition ?? "",
    repEmail: profile.repEmail ?? (fresh ? account.email : ""),
    repPhone: profile.repPhone ?? (fresh ? account.phone : ""),
    repType: (profile.repType as RepType) ?? "",
    expectedPurchaseVolume: profile.expectedPurchaseVolume ?? "",
    procurementFrequency: (profile.procurementFrequency as Frequency) ?? "",
    procurementProductIds: profile.procurementProductIds ?? [],
    preferredProvinces: profile.preferredProvinces ?? [],
  };
};

const COUNTRIES: Record<string, string> = { VN: t("buyer.company.vietnam"), KH: t("buyer.company.cambodia"), LA: t("buyer.company.laos"), TH: t("buyer.company.thailand"), CN: t("buyer.company.china"), SG: t("buyer.company.singapore"), JP: t("buyer.company.japan"), KR: t("buyer.company.southKorea"), US: t("buyer.company.unitedStates") };
/** Companies, cooperatives and the like use their enterprise code as tax code; the others have their own. */
const OWN_TAX_CODE: BusinessType[] = ["HOUSEHOLD_BUSINESS", "OTHER"];

function requiredKeys(input: BuyerProfileInput): (keyof BuyerProfileInput)[] {
  return [
    "businessName",
    "businessType",
    "industry",
    ...(input.businessType !== "OTHER" ? (["businessRegNo"] as const) : []),
    "businessEmail",
    "businessPhone",
    "country",
    "province",
    "ward",
    "streetAddress",
    "repType",
    "repName",
    "repPosition",
    "repEmail",
    "repPhone",
  ];
}

export default function CompanyPage() {
  const resource = useResource(() => buyerApi.profile());
  useEffect(() => {
    if (resource.data) syncBuyerProfile(resource.data);
  }, [resource.data]);

  return (
    <main className="ph-main bf-page vf-page">
      <Link to="/buyer" className="ph-back">
        <ArrowLeft size={16} /> {t("common.home")}
      </Link>
      {resource.error && !resource.data ? (
        <LoadFailed problem={resource.error} onRetry={resource.reload} />
      ) : !resource.data ? (
        <Loading />
      ) : (
        <ProfileForm
          profile={resource.data}
          onChange={(next) => {
            resource.replace(next);
            void refreshSummary();
          }}
        />
      )}
    </main>
  );
}

function ProfileForm({ profile, onChange }: { profile: BuyerProfile; onChange: (next: BuyerProfile) => void }) {
  const products = useSite().products.filter((product) => product.active && product.id !== undefined);
  const saved = useMemo(() => toInput(profile), [profile]);
  const [draft, setDraft] = useDraft<BuyerProfileInput>(saved);
  const [tried, setTried] = useState(false);
  const { busy, problem, run, setProblem } = useAction();

  const status = profile.review.status;
  const editable = ownerCanEdit(status);
  const ownTax = !draft.businessType || OWN_TAX_CODE.includes(draft.businessType);
  const input: BuyerProfileInput = ownTax ? draft : { ...draft, taxCode: /^\d{10}(\d{3})?$/.test(draft.businessRegNo.trim()) ? draft.businessRegNo.trim() : "" };
  const profileDirty = JSON.stringify(input) !== JSON.stringify(saved);

  const authorized = draft.repType === "AUTHORIZED_REPRESENTATIVE";
  const registered = draft.businessType !== "OTHER";
  const required = useMemo(() => [...(registered ? ["BUSINESS_REGISTRATION"] : []), "REPRESENTATIVE_DOCUMENT", ...(authorized ? ["AUTHORIZATION_DOCUMENT"] : [])], [registered, authorized]);
  const requested = requestedDocuments(profile.review, profile.decisions);
  const extra = useMemo(() => requested.filter((item) => !required.includes(item)), [requested, required]);
  const shown = useMemo(() => [...required, ...extra], [required, extra]);
  const papers = usePapers(shown, profile.documents);

  const dirty = profileDirty || papers.dirty;
  const critical = status === "VERIFIED" && (CRITICAL.some((key) => input[key] !== saved[key]) || papers.dirty);
  const server = problem?.fields ?? {};
  const keys = requiredKeys(draft);
  const empty = keys.filter((key) => !String(draft[key]).trim());
  const errors: Record<string, string> = { ...(tried ? Object.fromEntries(empty.map((key) => [key, t("common.required")])) : {}), ...server };
  const done = (...fields: (keyof BuyerProfileInput)[]) => fields.every((key) => !keys.includes(key) || String(draft[key]).trim());
  const paperDone = (doc: string) => !papers.incomplete.includes(doc);

  const set = <K extends keyof BuyerProfileInput>(key: K, value: BuyerProfileInput[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const text = (key: keyof BuyerProfileInput, label: string, options: { type?: string; wide?: boolean; inputMode?: "tel" | "email" | "numeric" | "url"; autoComplete?: string; placeholder?: string } = {}) => (
    <Field label={label} required={keys.includes(key)} error={errors[key]} wide={options.wide}>
      <input
        type={options.type ?? "text"}
        value={draft[key] as string}
        disabled={!editable}
        inputMode={options.inputMode}
        autoComplete={options.autoComplete}
        placeholder={options.placeholder}
        onChange={(event) => set(key, event.target.value as never)}
      />
    </Field>
  );
  const paper = (doc: string, heading?: boolean) => <PaperFields key={doc} papers={papers} type={doc} editable={editable} heading={heading} serverErrors={server} />;

  const save = async () => {
    if (profileDirty || !profile.created) {
      const next = await run("save", () => buyerApi.save(input));
      if (!next) return false;
      onChange(next);
    }
    const next = await papers.save((doc, fields) => run("save", () => buyerApi.declare(doc, fields)));
    if (next === null) return false;
    if (next) onChange(next);
    return true;
  };
  const submit = async () => {
    setTried(true);
    papers.showMissing();
    if (empty.length > 0 || papers.incomplete.length > 0) {
      setProblem({ message: t("common.fillFieldsMarkedRed"), fields: {} });
      return;
    }
    if (dirty && !(await save())) return;
    const next = await run("submit", () => buyerApi.submit());
    if (next) onChange(next);
  };

  return (
    <>
      <PageHead
        icon={Building2}
        title={profile.businessName || t("buyer.company.yourBusiness")}
        actions={<HeadActions status={status} editable={editable} busy={busy} dirty={dirty} canSend={canSubmit(status)} saveLabel={critical ? t("common.saveAndReVerify") : undefined} onSave={() => void save()} onSubmit={() => void submit()} />}
      />

      <section className="ph-card vf-section">
        <ReviewTrack status={status} steps={STEPS} current={stepOf(profile)} />
      </section>

      <div className="vf-page vf-identity">
        <CoordinatorAsk review={profile.review} decisions={profile.decisions} />
        {(status === "PENDING_VERIFICATION" || status === "UNDER_REVIEW") && (
          <p className="vf-meta">
            {t("common.submittedSubmittedAt", { submittedAt: formatWhen(profile.review.submittedAt) })}
            {profile.review.assignedCoordinatorName && t("common.reviewingAssignedCoordinatorName", { assignedCoordinatorName: profile.review.assignedCoordinatorName })}
          </p>
        )}
        {status === "VERIFIED" && profile.review.verifiedAt && <p className="vf-meta">{t("common.verifiedVerifiedAt", { verifiedAt: formatWhen(profile.review.verifiedAt) })}</p>}
        {critical && <p className="bf-callout bf-callout--warn">{t("buyer.company.savingSendsProfileReVerificationNew")}</p>}
        <ServerProblem problem={problem} />

        <FormSection title={t("common.business")} done={done("businessName", "businessType", "industry", "businessRegNo", "businessEmail", "businessPhone") && (!registered || paperDone("BUSINESS_REGISTRATION"))}>
          <div className="bf-grid">
            {text("businessName", t("common.businessName"), { wide: true, autoComplete: "organization" })}
            <Field label={t("buyer.common.businessType")} required error={errors.businessType}>
              <Combobox value={draft.businessType} options={toOptions(BUSINESS_TYPE_LABEL)} disabled={!editable} ariaLabel={t("buyer.common.businessType")} onChange={(value) => set("businessType", value as BusinessType)} />
            </Field>
            {text("industry", t("common.industry"), { placeholder: t("buyer.company.eGFruitProcessing") })}
            {registered && text("businessRegNo", ownTax ? t("common.registrationNumber") : t("common.enterpriseCode"), { inputMode: ownTax ? undefined : "numeric", placeholder: ownTax ? undefined : t("common.tenDigits") })}
            {ownTax && text("taxCode", t("common.taxCode"), { inputMode: "numeric", placeholder: t("buyer.company.tenOrThirteenDigits") })}
            {registered && paper("BUSINESS_REGISTRATION")}
            {text("businessEmail", t("buyer.company.businessEmail"), { type: "email", inputMode: "email", autoComplete: "email" })}
            {text("businessPhone", t("buyer.company.businessPhone"), { type: "tel", inputMode: "tel", autoComplete: "tel" })}
            {text("website", t("common.website"), { inputMode: "url", placeholder: "https://" })}
            <Field label={t("common.description")} wide error={errors.businessDescription}>
              <textarea rows={2} value={draft.businessDescription} disabled={!editable} onChange={(event) => set("businessDescription", event.target.value)} />
            </Field>
          </div>
        </FormSection>

        <FormSection title={t("common.registeredAddress")} done={done("country", "province", "ward", "streetAddress")}>
          <div className="bf-grid">
            {editable && (
              <div className="bf-field--wide">
                <AddressSearch
                  placeholder={t("buyer.company.searchHeadOfficeAddress")}
                  onPick={(place) =>
                    setDraft((current) => ({
                      ...current,
                      province: place.province ?? current.province,
                      ward: place.ward ?? current.ward,
                      streetAddress: place.formattedAddress || current.streetAddress,
                      addressPlaceRef: place.placeRef,
                    }))
                  }
                />
              </div>
            )}
            <Field label={t("buyer.company.country")} required error={errors.country}>
              <Combobox value={draft.country} options={toOptions(COUNTRIES)} disabled={!editable} ariaLabel={t("buyer.company.country")} onChange={(value) => set("country", value)} />
            </Field>
            <Field label={t("common.province")} required error={errors.province}>
              <ProvinceInput id="buyer-province" value={draft.province} disabled={!editable} onChange={(value) => set("province", value)} />
            </Field>
            {text("ward", t("common.wardCommune"))}
            {text("streetAddress", t("buyer.company.streetAddress"), { autoComplete: "street-address" })}
          </div>
        </FormSection>

        <FormSection title={t("common.representative")} done={done("repType", "repName", "repPosition", "repEmail", "repPhone") && paperDone("REPRESENTATIVE_DOCUMENT") && (!authorized || paperDone("AUTHORIZATION_DOCUMENT"))}>
          <div className="vf-types vf-types--2" role="group" aria-label={t("buyer.company.representativeType")}>
            {(Object.keys(REP_TYPE_LABEL) as RepType[]).map((type) => (
              <button key={type} type="button" className="vf-type" aria-pressed={draft.repType === type} disabled={!editable} onClick={() => set("repType", type)}>
                <strong>{REP_TYPE_LABEL[type]}</strong>
                <small>{type === "AUTHORIZED_REPRESENTATIVE" ? t("buyer.company.actsUnderLetterAuthorisation") : t("buyer.company.namedOnTheRegistration")}</small>
              </button>
            ))}
          </div>
          {errors.repType && <small className="bf-error">{errors.repType}</small>}
          <div className="bf-grid">
            {text("repName", t("common.fullName"), { autoComplete: "name" })}
            {text("repPosition", t("buyer.company.position"), { autoComplete: "organization-title" })}
            {paper("REPRESENTATIVE_DOCUMENT")}
            {text("repEmail", t("common.email"), { type: "email", inputMode: "email", autoComplete: "email" })}
            {text("repPhone", t("common.phone"), { type: "tel", inputMode: "tel", autoComplete: "tel" })}
            {authorized && paper("AUTHORIZATION_DOCUMENT", true)}
          </div>
          {profile.authorizationExpiryDate && <p className="vf-meta">{t("buyer.company.authorisationValidUntil", { authorizationExpiryDate: formatDay(profile.authorizationExpiryDate) })}</p>}
        </FormSection>

        {extra.length > 0 && (
          <FormSection title={t("common.requestedByTheCoordinator")} done={extra.every(paperDone)}>
            <div className="bf-grid">{extra.map((doc) => paper(doc, true))}</div>
          </FormSection>
        )}

        <FormSection title={t("common.procurement")}>
          <div className="bf-grid">
            <Field group label={t("common.products")} wide>
              <div className="bf-checks">
                {products.map((product) => (
                  <label key={product.id}>
                    <input
                      type="checkbox"
                      disabled={!editable}
                      checked={draft.procurementProductIds.includes(product.id as number)}
                      onChange={() =>
                        set(
                          "procurementProductIds",
                          draft.procurementProductIds.includes(product.id as number)
                            ? draft.procurementProductIds.filter((id) => id !== product.id)
                            : [...draft.procurementProductIds, product.id as number],
                        )
                      }
                    />
                    {product.name}
                  </label>
                ))}
              </div>
            </Field>
            <Field group label={t("buyer.company.sourcingRegions")} wide error={errors.preferredProvinces}>
              <div className="bf-chips">
                {draft.preferredProvinces.map((item) => (
                  <span key={item} className="ph-chip ph-chip--active">
                    {dataLabel(item)}
                    {editable && (
                      <button type="button" className="ph-link-btn" aria-label={t("common.removeItem", { item })} onClick={() => set("preferredProvinces", draft.preferredProvinces.filter((p) => p !== item))}>
                        <X size={12} />
                      </button>
                    )}
                  </span>
                ))}
                {editable && (
                  <div className="vf-region-add">
                    <Combobox
                      value=""
                      options={toOptions(PROVINCES.filter((item) => !draft.preferredProvinces.includes(item)))}
                      placeholder={t("buyer.company.addRegion")}
                      ariaLabel={t("buyer.company.addARegion")}
                      onChange={(value) => {
                        if (value && !draft.preferredProvinces.includes(value)) set("preferredProvinces", [...draft.preferredProvinces, value]);
                      }}
                    />
                  </div>
                )}
              </div>
            </Field>
            {text("expectedPurchaseVolume", t("buyer.company.expectedVolume"), { placeholder: t("buyer.company.eG20TMonth") })}
            <Field label={t("buyer.company.howOftenYouBuy")} error={errors.procurementFrequency}>
              <Combobox value={draft.procurementFrequency} options={toOptions(FREQUENCY_LABEL)} clearable disabled={!editable} ariaLabel={t("buyer.company.howOftenYouBuy")} onChange={(value) => set("procurementFrequency", value as Frequency)} />
            </Field>
          </div>
        </FormSection>

        {(profile.decisions.length > 0 || profile.history.length > 0) && (
          <FormSection title={t("common.history")}>
            <Timeline decisions={profile.decisions} history={profile.history} />
          </FormSection>
        )}
      </div>
    </>
  );
}

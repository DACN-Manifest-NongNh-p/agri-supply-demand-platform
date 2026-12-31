// B0.1–B0.2: who the supplier is, and the papers that prove it, filled next to the details they prove.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MapPin, ShieldCheck } from "lucide-react";
import { Field, PageHead } from "../../Buyer/ui/parts";
import { CoordinatorAsk, FormSection, HeadActions, PaperFields, ServerProblem, Timeline } from "@/components/verification/VerificationKit";
import { requestedDocuments, useDraft, usePapers } from "@/components/verification/papers";
import { supplierApi, useAction } from "@/lib/verification/api";
import { canSubmit, formatWhen, ownerCanEdit, SUPPLIER_TYPE_LABEL } from "@/lib/verification/labels";
import type { SupplierProfile, SupplierProfileInput, SupplierType } from "@/lib/verification/types";
import { getKeycloakIdentity } from "@/lib/keycloak";
import { t } from "@/i18n";

const TYPES: { type: SupplierType; hint: string }[] = [
  { type: "INDIVIDUAL_FARMER", hint: t("common.citizenId") },
  { type: "HOUSEHOLD_BUSINESS", hint: t("supplier.identityPanel.householdRegistrationOwnersId") },
  { type: "COOPERATIVE", hint: t("supplier.identityPanel.cooperativeRegistrationRepresentativesId") },
  { type: "ENTERPRISE", hint: t("supplier.identityPanel.businessRegistrationRepresentativesId") },
];

const CRITICAL: (keyof SupplierProfileInput)[] = ["supplierType", "legalName", "identityDocNo", "taxCode", "businessRegNo", "representative"];

/** The registration certificate each type holds; every type also gives a citizen ID. */
const CERTIFICATE: Partial<Record<SupplierType, string>> = {
  HOUSEHOLD_BUSINESS: "HOUSEHOLD_BUSINESS_CERT",
  COOPERATIVE: "COOPERATIVE_CERT",
  ENTERPRISE: "BUSINESS_REGISTRATION_CERT",
};

const toInput = (profile: SupplierProfile): SupplierProfileInput => {
  const account = getKeycloakIdentity();
  return {
    supplierType: (profile.supplierType as SupplierType) ?? "",
    legalName: profile.legalName ?? "",
    address: profile.address ?? "",
    contactName: profile.contactName ?? (profile.created ? "" : account.name),
    contactPhone: profile.contactPhone ?? (profile.created ? "" : account.phone),
    contactEmail: profile.contactEmail ?? (profile.created ? "" : account.email),
    representative: profile.representative ?? "",
    taxCode: profile.taxCode ?? "",
    businessRegNo: profile.businessRegNo ?? "",
    identityDocNo: profile.identityDocNo ?? "",
  };
};

/** Required profile fields of the type, by key. */
function requiredKeys(type: SupplierType | ""): (keyof SupplierProfileInput)[] {
  switch (type) {
    case "INDIVIDUAL_FARMER":
      return ["legalName", "identityDocNo", "address", "contactPhone"];
    case "HOUSEHOLD_BUSINESS":
      return ["legalName", "businessRegNo", "address", "representative", "identityDocNo", "contactPhone"];
    case "COOPERATIVE":
    case "ENTERPRISE":
      return ["legalName", "taxCode", "address", "representative", "identityDocNo", "contactPhone"];
    default:
      return [];
  }
}

/** The identity: saved as a draft, then sent to a coordinator on its own. Production areas are sent separately. */
export function IdentityPanel({ profile, onChange }: { profile: SupplierProfile; onChange: (next: SupplierProfile) => void }) {
  const saved = useMemo(() => toInput(profile), [profile]);
  const [draft, setDraft] = useDraft<SupplierProfileInput>(saved);
  const [tried, setTried] = useState(false);
  const { busy, problem, setProblem, run } = useAction();

  const status = profile.review.status;
  const editable = ownerCanEdit(status);
  const type = draft.supplierType;
  const farmer = type === "INDIVIDUAL_FARMER";
  const certificate = type ? CERTIFICATE[type] : undefined;
  const requested = requestedDocuments(profile.review, profile.decisions);
  const required = useMemo(() => (type ? [...(certificate ? [certificate] : []), "IDENTITY_CARD"] : []), [type, certificate]);
  const extra = useMemo(() => requested.filter((item) => !required.includes(item)), [requested, required]);
  const shown = useMemo(() => [...required, ...extra], [required, extra]);
  const papers = usePapers(shown, profile.documents);

  // A farmer is their own contact.
  const input = farmer ? { ...draft, contactName: draft.legalName } : draft;
  const profileDirty = JSON.stringify(input) !== JSON.stringify(farmer ? { ...saved, contactName: saved.legalName } : saved);
  const dirty = profileDirty || papers.dirty;
  const critical = status === "VERIFIED" && (CRITICAL.some((key) => draft[key] !== saved[key]) || papers.dirty);
  const server = problem?.fields ?? {};
  const keys = requiredKeys(type);
  const empty = keys.filter((key) => !draft[key].trim());
  const errors: Record<string, string> = { ...(tried ? Object.fromEntries(empty.map((key) => [key, t("common.required")])) : {}), ...server };
  const done = (...fields: (keyof SupplierProfileInput)[]) => fields.every((key) => !keys.includes(key) || draft[key].trim());
  const paperDone = (doc?: string) => !doc || !papers.incomplete.includes(doc);

  const set = <K extends keyof SupplierProfileInput>(key: K, value: SupplierProfileInput[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const text = (key: keyof SupplierProfileInput, label: string, options: { type?: string; wide?: boolean; placeholder?: string; inputMode?: "numeric" | "tel" | "email"; autoComplete?: string; digits?: boolean } = {}) => (
    <Field label={label} required={keys.includes(key)} error={errors[key]} wide={options.wide}>
      <input
        type={options.type ?? "text"}
        value={draft[key]}
        disabled={!editable}
        placeholder={options.placeholder}
        inputMode={options.inputMode}
        autoComplete={options.autoComplete}
        maxLength={options.digits ? 12 : undefined}
        onChange={(event) => set(key, (options.digits ? event.target.value.replace(/\D/g, "") : event.target.value) as never)}
      />
    </Field>
  );
  const paper = (doc: string, heading?: boolean) => <PaperFields key={doc} papers={papers} type={doc} editable={editable} heading={heading} serverErrors={server} />;

  const save = async () => {
    if (profileDirty || !profile.created) {
      const next = await run("save", () => supplierApi.save(input));
      if (!next) return false;
      onChange(next);
    }
    const next = await papers.save((doc, fields) => run("save", () => supplierApi.declare(doc, fields)));
    if (next === null) return false;
    if (next) onChange(next);
    return true;
  };
  const submit = async () => {
    setTried(true);
    papers.showMissing();
    if (!type || empty.length > 0 || papers.incomplete.length > 0) {
      setProblem({ message: t("common.fillFieldsMarkedRed"), fields: {} });
      return;
    }
    if (dirty && !(await save())) return;
    const next = await run("submit", () => supplierApi.submit());
    if (next) onChange(next);
  };

  const actions = (
    <HeadActions
      status={status}
      editable={editable}
      busy={busy}
      dirty={dirty}
      canSend={canSubmit(status) && !!type}
      saveLabel={critical ? t("common.saveAndReVerify") : canSubmit(status) ? t("common.saveDraft") : t("common.saveChanges")}
      onSave={() => void save()}
      onSubmit={() => void submit()}
    />
  );
  const contact = (
    <>
      {text("contactPhone", t("common.phone"), { type: "tel", inputMode: "tel", placeholder: "0912 345 678", autoComplete: "tel" })}
      {text("contactEmail", t("common.email"), { type: "email", inputMode: "email", autoComplete: "email" })}
    </>
  );

  return (
    <main className="ph-main bf-page vf-page">
      <PageHead icon={ShieldCheck} title={t("supplier.common.yourIdentity")} actions={actions} />
    <div className="vf-page vf-identity">
      <CoordinatorAsk review={profile.review} decisions={profile.decisions} />
      {(status === "PENDING_VERIFICATION" || status === "UNDER_REVIEW") && (
        <p className="vf-meta">
          {t("common.submittedSubmittedAt", { submittedAt: formatWhen(profile.review.submittedAt) })}
          {profile.review.assignedCoordinatorName && t("common.reviewingAssignedCoordinatorName", { assignedCoordinatorName: profile.review.assignedCoordinatorName })}
        </p>
      )}
      {status === "VERIFIED" && profile.review.verifiedAt && <p className="vf-meta">{t("common.verifiedVerifiedAt", { verifiedAt: formatWhen(profile.review.verifiedAt) })}</p>}
      {status !== "NOT_SUBMITTED" && (
        <p className="bf-callout">
          <MapPin size={15} aria-hidden="true" /> {t("supplier.identityPanel.productionAreasDeclaredSentOneOne", { identityNote: status === "VERIFIED" ? t("supplier.identityPanel.yourIdentityIsVerified") : t("supplier.identityPanel.identityCoordinator") })}
          <Link to="/supplier/areas" className="ph-link-btn">
            {t("common.productionAreas")} <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </p>
      )}
      {critical && <p className="bf-callout bf-callout--warn">{t("supplier.identityPanel.savingSendsIdentityReVerification")}</p>}
      <ServerProblem problem={problem} />

      <FormSection title={t("supplier.identityPanel.supplierType")} done={!!type}>
        <div className="vf-types" role="group" aria-label={t("supplier.identityPanel.supplierType")}>
          {TYPES.map((item) => (
            <button key={item.type} type="button" className="vf-type" aria-pressed={type === item.type} disabled={!editable} onClick={() => set("supplierType", item.type)}>
              <strong>{SUPPLIER_TYPE_LABEL[item.type]}</strong>
              <small>{item.hint}</small>
            </button>
          ))}
        </div>
        {errors.supplierType && <small className="bf-error">{errors.supplierType}</small>}
      </FormSection>

      {farmer && (
        <FormSection title={t("supplier.identityPanel.personalDetails")} done={done(...keys) && paperDone("IDENTITY_CARD")}>
          <div className="bf-grid">
            {text("legalName", t("common.fullName"), { autoComplete: "name" })}
            {text("identityDocNo", t("common.citizenIdNumber"), { inputMode: "numeric", placeholder: t("common.value12Digits"), digits: true })}
            {paper("IDENTITY_CARD")}
            {text("address", t("supplier.identityPanel.permanentAddress"), { wide: true, autoComplete: "street-address" })}
            {contact}
          </div>
        </FormSection>
      )}

      {type && !farmer && certificate && (
        <>
          <FormSection title={type === "HOUSEHOLD_BUSINESS" ? t("common.householdBusiness") : type === "COOPERATIVE" ? t("common.cooperative") : t("supplier.identityPanel.company")} done={done("legalName", "businessRegNo", "taxCode", "address") && paperDone(certificate)}>
            <div className="bf-grid">
              {text("legalName", type === "HOUSEHOLD_BUSINESS" ? t("common.businessName") : type === "COOPERATIVE" ? t("supplier.identityPanel.cooperativeName") : t("supplier.identityPanel.companyName"), { wide: true, autoComplete: "organization" })}
              {type === "HOUSEHOLD_BUSINESS"
                ? text("businessRegNo", t("common.registrationNumber"))
                : text("taxCode", type === "COOPERATIVE" ? t("supplier.identityPanel.cooperativeCode") : t("common.enterpriseCode"), { inputMode: "numeric", placeholder: t("common.tenDigits"), digits: true })}
              {paper(certificate)}
              {text("address", type === "HOUSEHOLD_BUSINESS" ? t("common.businessAddress") : t("supplier.identityPanel.headOfficeAddress"), { wide: true, autoComplete: "street-address" })}
            </div>
          </FormSection>

          <FormSection title={type === "HOUSEHOLD_BUSINESS" ? t("supplier.identityPanel.owner") : t("common.legalRepresentative")} done={done("representative", "identityDocNo") && paperDone("IDENTITY_CARD")}>
            <div className="bf-grid">
              {text("representative", t("common.fullName"), { autoComplete: "name" })}
              {text("identityDocNo", t("common.citizenIdNumber"), { inputMode: "numeric", placeholder: t("common.value12Digits"), digits: true })}
              {paper("IDENTITY_CARD")}
            </div>
          </FormSection>

          <FormSection title={t("common.contact")} done={done("contactPhone")}>
            <div className="bf-grid bf-grid--3">
              {text("contactName", t("common.contactPerson"), { autoComplete: "name" })}
              {contact}
            </div>
          </FormSection>
        </>
      )}

      {extra.length > 0 && (
        <FormSection title={t("common.requestedByTheCoordinator")} done={extra.every(paperDone)}>
          <div className="bf-grid">{extra.map((doc) => paper(doc, true))}</div>
        </FormSection>
      )}

      {(profile.decisions.length > 0 || profile.history.length > 0) && (
        <FormSection title={t("common.history")}>
          <Timeline decisions={profile.decisions} history={profile.history} />
        </FormSection>
      )}
    </div>
    </main>
  );
}

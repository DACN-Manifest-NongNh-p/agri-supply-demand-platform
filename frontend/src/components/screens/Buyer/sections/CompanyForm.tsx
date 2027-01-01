// The form of BUY-02: sent once before verification, or changed after it is unlocked.
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Notice } from "@/components/farmora/display";
import { Combobox, FormField, FormSection } from "@/components/farmora/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestedDocuments } from "@/components/verification/papers";
import { AddressFields, ConsentField, PaperField, ReviewNote } from "@/components/verification/profileParts";
import { getKeycloakIdentity } from "@/lib/keycloak";
import { buyerApi, toProblem } from "@/lib/verification/api";
import { buyerInput, cleanPhone, focusFirstError, paperOf, refusedFile, validPhone, validTaxCode, type FieldMessages } from "@/lib/verification/forms";
import { BUSINESS_TYPE_LABEL } from "@/lib/verification/labels";
import type { BuyerProfile, BuyerProfileInput } from "@/lib/verification/types";
import { t } from "@/i18n";

const TYPES = Object.entries(BUSINESS_TYPE_LABEL).map(([value, label]) => ({ value, label }));

/** One tax code box for the two numbers on the record, which are the same unless they were given separately. */
type Draft = Pick<BuyerProfileInput, "businessName" | "businessType" | "province" | "ward" | "streetAddress" | "addressPlaceRef" | "repName"> & { code: string; phone: string };

const codeOf = (profile: BuyerProfile) => profile.taxCode ?? profile.businessRegNo ?? "";

function toDraft(profile: BuyerProfile): Draft {
  const { businessName, businessType, province, ward, streetAddress, addressPlaceRef, repName, businessPhone, repPhone } = buyerInput(profile);
  const account = getKeycloakIdentity();
  return {
    businessName,
    businessType,
    province,
    ward,
    streetAddress,
    addressPlaceRef,
    repName: repName || (profile.created ? "" : account.name),
    code: codeOf(profile),
    phone: businessPhone || repPhone || (profile.created ? "" : account.phone),
  };
}

/** The whole record with the form's answers in place; what the form does not ask stays as it was. */
function toSave(draft: Draft, profile: BuyerProfile): BuyerProfileInput {
  const stored = buyerInput(profile);
  const { code, phone, ...details } = draft;
  const number = code.trim().replace("-", "");
  const noCode = draft.businessType === "OTHER";
  const sameCode = number === codeOf(profile);
  const contact = cleanPhone(phone);
  return {
    ...stored,
    ...details,
    taxCode: noCode ? "" : sameCode ? stored.taxCode || number : number,
    businessRegNo: noCode ? "" : sameCode ? stored.businessRegNo || number : number,
    businessPhone: contact,
    // The representative's own number is part of the checked details: only fill it in, never change it here.
    repPhone: stored.repPhone || contact,
    repType: stored.repType || "LEGAL_REPRESENTATIVE",
  };
}

const papersOf = (type: Draft["businessType"]) => (type === "OTHER" ? ["REPRESENTATIVE_DOCUMENT"] : ["BUSINESS_REGISTRATION", "REPRESENTATIVE_DOCUMENT"]);

const LEGAL: (keyof BuyerProfileInput)[] = ["businessName", "businessType", "taxCode", "businessRegNo", "province", "ward", "streetAddress", "repName"];

type Props = { profile: BuyerProfile; onChange: (next: BuyerProfile) => void; /** Closes the unlocked form. */ onDone: () => void };

export function CompanyForm({ profile, onChange, onDone }: Props) {
  const verified = profile.review.status === "VERIFIED";
  const [draft, setDraft] = useState(() => toDraft(profile));
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<FieldMessages>({});
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const count = Object.keys(errors).length;
  const noCode = draft.businessType === "OTHER";
  const required = papersOf(draft.businessType);
  const papers = [...new Set([...required, ...requestedDocuments(profile.review, profile.decisions)])];

  const clear = (...keys: string[]) => setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !keys.includes(key))));
  const set = (change: Partial<Draft>, ...keys: string[]) => {
    setDraft((current) => ({ ...current, ...change }));
    clear(...keys);
  };
  const fail = (found: FieldMessages) => {
    setErrors(found);
    focusFirstError(form.current);
  };

  const check = () => {
    const found: FieldMessages = {};
    for (const key of ["businessName", "businessType", "province", "ward", "streetAddress", "repName"] as const) {
      if (!draft[key].trim()) found[key] = t("verification.fillThisIn");
    }
    if (!noCode && !validTaxCode(draft.code) && draft.code !== codeOf(profile)) found.businessRegNo = t("verification.taxCodeFormat");
    if (!noCode && !draft.code.trim()) found.businessRegNo = t("verification.taxCodeFormat");
    if (!validPhone(draft.phone)) found.businessPhone = t("verification.phoneFormat");
    for (const type of required) {
      if (!files[type] && !paperOf(profile.documents, type).usable) found[`documents.${type}`] = t("verification.addThisPaper");
    }
    if (!verified && !consent) found.consent = t("verification.consentNeeded");
    return found;
  };

  const upload = async (after: (next: BuyerProfile) => void) => {
    for (const type of papers) {
      const file = files[type];
      if (!file) continue;
      after(
        await buyerApi.upload(file, type).catch((problem) => {
          throw refusedFile(problem, `documents.${type}`);
        }),
      );
      setFiles((current) => ({ ...current, [type]: null }));
    }
  };
  const save = async () => {
    onChange(await buyerApi.save(toSave(draft, profile)));
    await upload(onChange);
  };

  const attempt = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      const { message, fields } = toProblem(error);
      // The one tax code box stands for both numbers, and the one phone box for both phones.
      const { taxCode, repPhone, ...rest } = fields;
      const found = { ...rest, ...(taxCode && { businessRegNo: taxCode }), ...(repPhone && { businessPhone: repPhone }) };
      if (Object.keys(found).length > 0) fail(found);
      else toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    const found = check();
    if (Object.keys(found).length > 0) return fail(found);
    const next = toSave(draft, profile);
    if (verified && !LEGAL.some((key) => String(next[key]).trim() !== (profile[key] ?? ""))) return void toast.info(t("verification.nothingChanged"));
    setErrors({});
    void attempt(async () => {
      if (verified) {
        // The papers go first: saving the new details sends the profile to review and locks it.
        await upload(() => undefined);
        onChange(await buyerApi.save(next));
        onDone();
      } else {
        await save();
        onChange(await buyerApi.submit(consent));
      }
      toast.success(t("verification.profileSent"));
    });
  };

  const paper = (type: string, hint?: string) => (
    <PaperField
      key={type}
      type={type}
      hint={hint}
      documents={profile.documents}
      file={files[type]}
      onFile={(file) => {
        setFiles((current) => ({ ...current, [type]: file }));
        clear(`documents.${type}`);
      }}
      onOpen={buyerApi.open}
      onProblem={toast.error}
      error={errors[`documents.${type}`]}
    />
  );

  return (
    <form
      ref={form}
      noValidate
      className="mx-auto flex w-full max-w-3xl flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <ReviewNote review={profile.review} />

      <FormSection title={t("buyer.verification.sectionCompany")} description={t("buyer.verification.sectionCompanyHint")}>
        <FormField label={t("verification.organisationName")} error={errors.businessName} className="sm:col-span-2">
          {(control) => <Input {...control} maxLength={255} autoComplete="organization" value={draft.businessName} onChange={(event) => set({ businessName: event.target.value }, "businessName")} />}
        </FormField>
        <FormField label={t("verification.kind")} error={errors.businessType}>
          {(control) => <Combobox {...control} options={TYPES} value={draft.businessType} onChange={(value) => set({ businessType: value as Draft["businessType"] }, "businessType", "businessRegNo", "documents.BUSINESS_REGISTRATION")} />}
        </FormField>
        {!noCode && (
          <FormField label={t("common.taxCode")} error={errors.businessRegNo}>
            {(control) => <Input {...control} inputMode="numeric" maxLength={13} value={draft.code} onChange={(event) => set({ code: event.target.value }, "businessRegNo")} />}
          </FormField>
        )}
        <AddressFields
          value={{ province: draft.province, ward: draft.ward, detail: draft.streetAddress }}
          errors={{ province: errors.province, ward: errors.ward, detail: errors.streetAddress }}
          onChange={({ detail, ...change }) => set({ ...change, ...(detail !== undefined && { streetAddress: detail }), addressPlaceRef: null }, ...Object.keys(change), ...(detail !== undefined ? ["streetAddress"] : []))}
          onPick={(place, { province, ward, detail }) => set({ province, ward, streetAddress: detail, addressPlaceRef: place.placeRef }, "province", "ward", "streetAddress")}
        />
        {!noCode && <div className="sm:col-span-2">{paper("BUSINESS_REGISTRATION")}</div>}
      </FormSection>

      <FormSection title={t("buyer.verification.sectionRepresentative")}>
        <FormField label={t("common.fullName")} hint={t("buyer.verification.nameOnPaper")} error={errors.repName}>
          {(control) => <Input {...control} maxLength={255} autoComplete="name" value={draft.repName} onChange={(event) => set({ repName: event.target.value }, "repName")} />}
        </FormField>
        <FormField label={t("verification.contactPhone")} error={errors.businessPhone}>
          {(control) => <Input {...control} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={draft.phone} onChange={(event) => set({ phone: event.target.value }, "businessPhone")} />}
        </FormField>
        <div className="grid gap-4 sm:col-span-2">
          {paper("REPRESENTATIVE_DOCUMENT", t("supplier.verification.bothSides"))}
          {papers.filter((type) => type !== "BUSINESS_REGISTRATION" && type !== "REPRESENTATIVE_DOCUMENT").map((type) => paper(type))}
        </div>
      </FormSection>

      {!verified && (
        <ConsentField
          checked={consent}
          error={errors.consent}
          onChange={(checked) => {
            setConsent(checked);
            clear("consent");
          }}
        />
      )}
      {count > 0 && <Notice tone="danger" title={t("verification.leftToFix", { count })} />}
      <div className="flex gap-3 max-sm:*:flex-1 sm:justify-end">
        {verified ? (
          <Button type="button" variant="outline" disabled={busy} onClick={onDone}>
            {t("common.cancel")}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() =>
              void attempt(async () => {
                await save();
                setErrors({});
                toast.success(t("verification.draftSaved"));
              })
            }
          >
            {t("common.saveDraft")}
          </Button>
        )}
        <Button type="submit" disabled={busy || (!verified && !!profile.review.resubmitAvailableAt)}>
          {verified ? t("verification.saveAndSend") : t("verification.sendProfile")}
        </Button>
      </div>
    </form>
  );
}

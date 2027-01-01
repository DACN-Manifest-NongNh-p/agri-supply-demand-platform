// The form of SUP-02: one named profile with the identity and a production area. Before verification it is also a
// draft; a verified supplier keeps selling on the approved data while the new profile waits.
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Notice } from "@/components/farmora/display";
import { Combobox, FormField, FormSection } from "@/components/farmora/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { AddressFields, ConsentField, PaperField, ProfileNameField, ReviewNote } from "@/components/verification/profileParts";
import { requestedDocuments } from "@/components/verification/papers";
import { ApiError } from "@/lib/api";
import { supplierApi, toProblem } from "@/lib/verification/api";
import { addressLine, focusFirstError, refusedFile, type FieldMessages } from "@/lib/verification/forms";
import { SUPPLIER_TYPE_LABEL } from "@/lib/verification/labels";
import type { Area, AreaChange, OwnProfile, SupplierProfile, SupplierProfileInput, SupplierType } from "@/lib/verification/types";
import { t } from "@/i18n";
import { areaDraft, areaErrors, areaOpen, CERTIFICATE, hectaresOf, identityDraft, identityErrors, legalChanged, papersOf, toSave, type AreaDraft, type Files } from "./identity";

/** first: until the account is verified. new: another profile of a verified account. edit: its latest one, sent back. */
export type FormKind = "first" | "new" | "edit";

type Props = {
  kind: FormKind;
  profile: SupplierProfile;
  areas: Area[];
  /** The profile sent last. */
  latest?: OwnProfile;
  onChange: (next: { profile?: SupplierProfile; area?: Area }) => void;
  onSent: () => void;
  onCancel: () => void;
};

const NO_AREA = "none";
const NEW_AREA = "new";

/** The papers of the production area have their messages under "area.". */
const kindOf = (paper: string) => (paper === "LAND_USE_PROOF" || paper === "PUC_CERTIFICATE" ? "area." : "");

export function IdentityForm({ kind, profile, areas, latest, onChange, onSent, onCancel }: Props) {
  const first = kind === "first";
  const [name, setName] = useState(kind === "new" ? "" : (latest?.name ?? ""));
  const [identity, setIdentity] = useState(() => identityDraft(kind === "edit" ? { ...profile, ...latest?.data.supplier } : profile));
  const [choice, setChoice] = useState(() => (kind === "new" ? NO_AREA : (latest?.areaId ?? (first ? (areas[0]?.id ?? NEW_AREA) : NO_AREA))));
  const area = areas.find((item) => item.id === choice) ?? null;
  const [garden, setGarden] = useState(() => areaDraft(area));
  const withArea = choice !== NO_AREA && areaOpen(area);
  const [files, setFiles] = useState<Files>({});
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<FieldMessages>({});
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const type = identity.supplierType as SupplierType;
  const organisation = type !== "INDIVIDUAL_FARMER";
  const review = kind === "edit" && latest ? latest : profile.review;
  const waitUntil = latest?.resubmitAvailableAt ?? profile.review.resubmitAvailableAt;
  const count = Object.keys(errors).length;

  const clear = (...keys: string[]) => setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !keys.includes(key))));
  const set = (key: keyof SupplierProfileInput, value: string) => {
    setIdentity((current) => ({ ...current, [key]: value }));
    clear(key);
  };
  const setArea = (change: Partial<AreaDraft>, ...keys: string[]) => {
    setGarden((current) => ({ ...current, ...change }));
    clear(...keys);
  };
  const choose = (paper: string, key: string) => (file: File | null) => {
    setFiles((current) => ({ ...current, [paper]: file }));
    clear(key);
  };
  const pickArea = (next: string) => {
    setChoice(next);
    setGarden(areaDraft(areas.find((item) => item.id === next) ?? null));
    setFiles((current) => ({ ...current, LAND_USE_PROOF: null, PUC_CERTIFICATE: null }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith("area."))));
  };
  const fail = (found: FieldMessages) => {
    setErrors(found);
    focusFirstError(form.current);
  };

  const identityPapers = [...new Set([...papersOf(type), ...requestedDocuments(profile.review, profile.decisions)])];
  const upload = async (types: string[], send: (file: File, type: string) => Promise<void>) => {
    for (const paper of types) {
      const file = files[paper];
      if (!file) continue;
      await send(file, paper).catch((problem) => {
        throw refusedFile(problem, `${kindOf(paper)}documents.${paper}`);
      });
      setFiles((current) => ({ ...current, [paper]: null }));
    }
  };

  /**
   * Saves the details, then the area once it has a place and a size, then the files. Returns the area's id.
   * The details of a verified account stay as they are: the new ones go with the profile.
   */
  const save = async () => {
    if (first) onChange({ profile: await supplierApi.save(toSave(identity, profile)) });
    await upload(identityPapers, async (file, paper) => onChange({ profile: await supplierApi.upload(file, paper) }));
    if (!withArea) return area?.id ?? null;

    const hectares = hectaresOf(garden.hectares);
    if (!garden.province || !garden.ward.trim() || hectares === null) return area?.id ?? null;
    const { areaName, province, ward, detailAddress, locationSource, placeRef, latitude, longitude, ownershipType, puc } = garden;
    const input: AreaChange = { areaName, province, ward, detailAddress, locationSource, placeRef, latitude, longitude, ownershipType, puc, totalAreaHa: hectares };
    const saved = await (area ? supplierApi.saveArea(area.id, input) : supplierApi.createArea(input)).catch((problem) => {
      if (!(problem instanceof ApiError)) throw problem;
      throw new ApiError(problem.message, problem.status, Object.fromEntries(Object.entries(problem.fields).map(([key, text]) => [`area.${key}`, text])));
    });
    onChange({ area: saved });
    setChoice(saved.id);
    await upload(["LAND_USE_PROOF", "PUC_CERTIFICATE"], async (file, paper) => onChange({ area: await supplierApi.uploadArea(saved.id, file, paper) }));
    return saved.id;
  };

  const attempt = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      const { message, fields } = toProblem(error);
      if (Object.keys(fields).length > 0) fail(fields);
      else toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = () =>
    attempt(async () => {
      const areaId = await save();
      setErrors({});
      const started = garden.province || garden.ward || garden.detailAddress || garden.hectares || garden.puc || files.LAND_USE_PROOF || files.PUC_CERTIFICATE;
      if (withArea && !areaId && started) toast.warning(t("supplier.verification.areaNotSaved"));
      else toast.success(t("verification.draftSaved"));
    });

  const submit = () => {
    const found: FieldMessages = {
      ...(!name.trim() && { profileName: t("verification.fillThisIn") }),
      ...identityErrors(identity, files, profile),
      ...(withArea && areaErrors(garden, files, area)),
      ...(!consent && { consent: t("verification.consentNeeded") }),
    };
    if (Object.keys(found).length > 0) return fail(found);
    if (kind === "new" && choice === NO_AREA && !Object.values(files).some(Boolean) && !legalChanged(identity, profile)) return void toast.info(t("verification.nothingChanged"));
    setErrors({});
    void attempt(async () => {
      const areaId = await save();
      const sent = await supplierApi.submitVerification({ areaId, consent, profileName: name.trim(), newProfile: kind === "new", identity: first ? null : toSave(identity, profile) });
      onChange({ profile: sent.profile, ...(sent.area && { area: sent.area }) });
      toast.success(t("verification.profileSent"));
      onSent();
    });
  };

  const text = (key: keyof SupplierProfileInput, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <FormField label={label} error={errors[key]}>
      {(control) => <Input {...control} maxLength={255} {...props} value={identity[key]} onChange={(event) => set(key, event.target.value)} />}
    </FormField>
  );
  const paper = (kind: string, props: { hint?: string; optional?: boolean } = {}) => (
    <PaperField
      key={kind}
      type={kind}
      documents={profile.documents}
      file={files[kind]}
      onFile={choose(kind, `documents.${kind}`)}
      onOpen={supplierApi.open}
      onProblem={toast.error}
      error={errors[`documents.${kind}`]}
      {...props}
    />
  );
  const areaPaper = (kind: string, props: { hint?: string; optional?: boolean }) => (
    <PaperField
      type={kind}
      documents={area?.documents ?? []}
      file={files[kind]}
      onFile={choose(kind, `area.documents.${kind}`)}
      onOpen={(docId) => supplierApi.openArea(area!.id, docId)}
      onProblem={toast.error}
      error={errors[`area.documents.${kind}`]}
      {...props}
    />
  );
  const areaChoices = [
    { value: NO_AREA, label: t("supplier.verification.noArea") },
    ...areas.filter((item) => areaOpen(item) || item.id === latest?.areaId).map((item) => ({ value: item.id, label: item.areaName, hint: addressLine(null, item.ward, item.province) })),
    { value: NEW_AREA, label: t("supplier.verification.newArea") },
  ];
  const extra = identityPapers.filter((kind) => !papersOf(type).includes(kind));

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
      <ReviewNote review={review} />

      <FormSection title={t("supplier.verification.sectionIdentity")} description={t("supplier.verification.sectionIdentityHint")}>
        <ProfileNameField
          value={name}
          error={errors.profileName}
          onChange={(next) => {
            setName(next);
            clear("profileName");
          }}
        />
        <RadioGroup value={type} onValueChange={(value) => set("supplierType", value)} aria-label={t("verification.kind")} className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
          {(Object.keys(SUPPLIER_TYPE_LABEL) as SupplierType[]).map((kind) => (
            <Label key={kind} className="cursor-pointer rounded-lg border bg-card p-4 has-data-[state=checked]:border-primary has-data-[state=checked]:bg-accent">
              <RadioGroupItem value={kind} /> {SUPPLIER_TYPE_LABEL[kind]}
            </Label>
          ))}
        </RadioGroup>
        {organisation && text("legalName", t("verification.organisationName"), { autoComplete: "organization" })}
        {organisation && text("taxCode", t("common.taxCode"), { inputMode: "numeric", maxLength: 14 })}
        {organisation ? text("representative", t("verification.representativeName"), { autoComplete: "name" }) : text("legalName", t("common.fullName"), { autoComplete: "name" })}
        <FormField label={t("verification.citizenIdNumber")} error={errors.identityDocNo}>
          {(control) => <Input {...control} inputMode="numeric" maxLength={12} value={identity.identityDocNo} onChange={(event) => set("identityDocNo", event.target.value.replace(/\D/g, ""))} />}
        </FormField>
        {text("contactPhone", t("verification.contactPhone"), { type: "tel", inputMode: "tel", autoComplete: "tel", maxLength: 20 })}
        <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
          {paper("IDENTITY_CARD", { hint: t("supplier.verification.bothSides") })}
          {CERTIFICATE[type] && paper(CERTIFICATE[type])}
          {extra.map((kind) => paper(kind))}
        </div>
      </FormSection>

      {(withArea || !first) && (
        <FormSection title={first ? t("supplier.verification.sectionArea") : t("supplier.verification.sectionOtherArea")} description={t("supplier.verification.sectionAreaHint")}>
          {!first && (
            <FormField label={t("supplier.verification.chooseArea")} className="sm:col-span-2">
              {(control) => <Combobox {...control} options={areaChoices} value={choice} onChange={pickArea} />}
            </FormField>
          )}
          {area && !withArea && (
            <p className="sm:col-span-2">
              {t("supplier.verification.areaKept")}{" "}
              <Link to={`/supplier/areas/${area.id}`} className="text-primary underline underline-offset-4">
                {t("supplier.verification.openArea")}
              </Link>
            </p>
          )}
          {withArea && (
            <>
              <AddressFields
                value={{ province: garden.province, ward: garden.ward, detail: garden.detailAddress }}
                errors={{ province: errors["area.province"], ward: errors["area.ward"], detail: errors["area.detailAddress"] }}
                optionalDetail
                onChange={({ detail, ...change }) =>
                  // Typed by hand, the address no longer matches the point on the map.
                  setArea({ ...change, ...(detail !== undefined && { detailAddress: detail }), locationSource: "MANUAL", placeRef: null, latitude: null, longitude: null }, ...Object.keys(change).map((key) => `area.${key}`), "area.detailAddress")
                }
                onPick={(place, { province, ward, detail }) =>
                  setArea(
                    { province, ward, detailAddress: detail, locationSource: place.latitude !== null && place.longitude !== null ? "SUGGESTION" : "MANUAL", placeRef: place.placeRef, latitude: place.latitude, longitude: place.longitude },
                    "area.province",
                    "area.ward",
                    "area.detailAddress",
                  )
                }
              />
              <FormField label={t("supplier.verification.hectares")} error={errors["area.totalAreaHa"]}>
                {(control) => (
                  <InputGroup>
                    <InputGroupInput {...control} inputMode="decimal" className="tabular" value={garden.hectares} onChange={(event) => setArea({ hectares: event.target.value }, "area.totalAreaHa")} />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText>ha</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                )}
              </FormField>
              <FormField label={t("supplier.verification.puc")} optional error={errors["area.puc"]}>
                {(control) => <Input {...control} maxLength={50} value={garden.puc} onChange={(event) => setArea({ puc: event.target.value }, "area.puc", "area.documents.PUC_CERTIFICATE")} />}
              </FormField>
              <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
                {areaPaper("LAND_USE_PROOF", { optional: true, hint: t("supplier.verification.landPaperOptional") })}
                {garden.puc.trim() && areaPaper("PUC_CERTIFICATE", {})}
              </div>
            </>
          )}
        </FormSection>
      )}

      <ConsentField
        checked={consent}
        error={errors.consent}
        onChange={(checked) => {
          setConsent(checked);
          clear("consent");
        }}
      />
      {count > 0 && <Notice tone="danger" title={t("verification.leftToFix", { count })} />}
      <div className="flex gap-3 max-sm:*:flex-1 sm:justify-end">
        <Button type="button" variant="outline" disabled={busy} onClick={first ? () => void saveDraft() : onCancel}>
          {first ? t("common.saveDraft") : t("common.cancel")}
        </Button>
        <Button type="submit" disabled={busy || !!waitUntil}>
          {t("verification.sendProfile")}
        </Button>
      </div>
    </form>
  );
}

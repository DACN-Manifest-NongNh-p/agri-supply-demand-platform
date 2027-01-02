// The parts SUP-02 and BUY-02 have in common: progress, the coordinator's note, papers, consent, phone and history.
import { useState, type ReactNode } from "react";
import { Pencil, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Notice, SectionCard } from "@/components/farmora/display";
import { FileUpload } from "@/components/farmora/file-upload";
import { Combobox, FormField } from "@/components/farmora/form";
import { Steps } from "@/components/farmora/progress-steps";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCalendarDate, formatDateTime } from "@/lib/format";
import { statusOf, TONE_CLASS } from "@/lib/status";
import { cn } from "@/lib/utils";
import { toProblem } from "@/lib/verification/api";
import { cleanPhone, paperOf, provinceOf, provinceOptions, validPhone } from "@/lib/verification/forms";
import { DOCUMENT_LABEL } from "@/lib/verification/labels";
import type { Doc, OwnProfile, PlaceDetail, Review } from "@/lib/verification/types";
import { ReviewTimeline } from "./ReviewTimeline";
import { AddressSearch } from "./VerificationKit";
import { serverText, t, translated } from "@/i18n";

const STAGES = translated(() => [{ label: t("verification.stepDeclare") }, { label: t("verification.stepWaiting") }, { label: t("verification.stepVerified") }]);

export function VerificationSteps({ status }: { status: Review["status"] }) {
  const current = status === "VERIFIED" ? STAGES.length : status === "PENDING_VERIFICATION" || status === "UNDER_REVIEW" ? 1 : 0;
  return <Steps label={t("verification.progress")} steps={STAGES} current={current} />;
}

/** What the coordinator wrote when asking for more or rejecting, word for word. */
export function ReviewNote({ review }: { review: Pick<Review, "status" | "note" | "resubmitAvailableAt"> }) {
  const rejected = review.status === "REJECTED";
  if (!rejected && review.status !== "NEEDS_ADDITIONAL_INFORMATION") return null;
  return (
    <Notice tone={rejected ? "danger" : "warning"} title={statusOf("verification", review.status).label}>
      {review.note && <p>{serverText(review.note)}</p>}
      {review.resubmitAvailableAt && <p>{t("verification.canSubmitAgainFrom", { waitUntil: formatDateTime(review.resubmitAvailableAt) })}</p>}
    </Notice>
  );
}

type PaperProps = { type: string; label?: string; hint?: string; optional?: boolean; documents: Doc[]; file?: File | null; onFile: (file: File | null) => void; onOpen: (docId: string) => Promise<void>; onProblem: (message: string) => void; error?: string };

/** One paper: the file on the server until a new one is chosen. A paper sent back shows the coordinator's reason. */
export function PaperField({ type, label = DOCUMENT_LABEL[type] ?? type, hint, optional, documents, file, onFile, onOpen, onProblem, error }: PaperProps) {
  const { doc, usable } = paperOf(documents, type);
  const sentBack = doc && !usable && !file ? serverText(doc.reviewNote) || t("verification.replaceThisPaper") : undefined;
  return (
    <FileUpload
      label={label}
      hint={hint}
      optional={optional}
      file={file ?? null}
      saved={doc && { name: doc.fileName ?? t("verification.typedIn"), onOpen: doc.fileName ? () => void onOpen(doc.id).catch((problem) => onProblem(toProblem(problem).message)) : undefined }}
      onChange={onFile}
      error={error ?? sentBack}
    />
  );
}

export function ConsentField({ checked, onChange, error }: { checked: boolean; onChange: (checked: boolean) => void; error?: string }) {
  return (
    <div>
      <Label className="items-start font-normal">
        <Checkbox checked={checked} aria-invalid={!!error} onCheckedChange={(value) => onChange(value === true)} className="mt-0.5" />
        <span className="leading-normal">{t("supplier.verification.consent")}</span>
      </Label>
      <p className="mt-1 flex flex-wrap gap-x-4 pl-7 text-sm">
        <Link to="/terms" target="_blank" className="text-primary underline underline-offset-4">
          {t("verification.termsOfUse")}
        </Link>
        <Link to="/privacy" target="_blank" className="text-primary underline underline-offset-4">
          {t("verification.privacyPolicy")}
        </Link>
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** The contact number, the one detail of a verified profile that changes without a new review. */
export function PhoneEditor({ phone, editable, onSave }: { phone: string; editable: boolean; onSave: (phone: string) => Promise<void> }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  if (draft === null) {
    return (
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-4">
        <dl>
          <dt className="text-sm text-muted-foreground">{t("verification.contactPhone")}</dt>
          <dd className="tabular font-medium">{phone || "—"}</dd>
        </dl>
        {editable && (
          <>
            <p className="min-w-0 text-sm text-muted-foreground max-sm:order-last max-sm:basis-full sm:flex-1">{t("verification.phoneNeedsNoReview")}</p>
            <Button type="button" variant="outline" className="max-sm:ml-auto" onClick={() => setDraft(phone)}>
              <Pencil /> {t("common.edit")}
            </Button>
          </>
        )}
      </div>
    );
  }
  const close = () => {
    setDraft(null);
    setError(undefined);
  };
  return (
    <form
      noValidate
      className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-start"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!validPhone(draft)) return setError(t("verification.phoneFormat"));
        setSaving(true);
        try {
          await onSave(cleanPhone(draft));
          close();
        } catch (problem) {
          const { message, fields } = toProblem(problem);
          setError(fields.contactPhone ?? fields.businessPhone ?? message);
        } finally {
          setSaving(false);
        }
      }}
    >
      <FormField label={t("verification.contactPhone")} error={error} className="flex-1">
        {(control) => <Input {...control} type="tel" inputMode="tel" autoComplete="tel" autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} />}
      </FormField>
      <div className="flex gap-2 max-sm:*:flex-1 sm:mt-7">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={saving}>
          {t("common.save")}
        </Button>
      </div>
    </form>
  );
}

/** Every profile the account sent, the newest version first; nothing before the first one. */
export function SentProfiles({ profiles }: { profiles: OwnProfile[] }) {
  if (profiles.length === 0) return null;
  return (
    <SectionCard title={t("verification.sentProfiles")}>
      <ReviewTimeline
        items={profiles.map(({ status, submittedAt, decidedAt, note, ...item }) => ({
          ...item,
          note: note && serverText(note),
          line: t(decidedAt ? "verification.decidedOn" : "verification.sentOn", { status: statusOf("profile", status).label, date: formatCalendarDate(decidedAt ?? submittedAt) }),
        }))}
      />
    </SectionCard>
  );
}

const isSentBack = (profile?: OwnProfile) => profile?.status === "NEEDS_ADDITIONAL_INFORMATION" || profile?.status === "REJECTED";

/** A verified account whose latest profile is not approved yet: where that one stands. The approved data stays in effect. */
export function NewerProfile({ profile, onEdit }: { profile?: OwnProfile; onEdit: () => void }) {
  if (!profile || profile.status === "VERIFIED") return null;
  const { label, tone } = statusOf("profile", profile.status);
  return (
    <Notice
      tone={tone}
      title={t("verification.newerProfile", { name: profile.name, version: profile.version, status: label })}
      action={
        isSentBack(profile) && (
          <Button type="button" variant="outline" onClick={onEdit}>
            <Pencil /> {t("verification.editProfile")}
          </Button>
        )
      }
    >
      <p>{profile.note ? serverText(profile.note) : t("verification.approvedStaysInEffect")}</p>
    </Notice>
  );
}

/** The name the owner gives a profile, to tell one submission from another. */
export function ProfileNameField({ value, onChange, error }: { value: string; onChange: (name: string) => void; error?: string }) {
  return (
    <FormField label={t("verification.profileName")} hint={t("verification.profileNameHint")} error={error} className="sm:col-span-2">
      {(control) => <Input {...control} maxLength={150} value={value} onChange={(event) => onChange(event.target.value)} />}
    </FormField>
  );
}

/** The states in which the legal details are only shown. */
export function LegalNotice({ review }: { review: Review }) {
  if (review.status !== "PENDING_VERIFICATION" && review.status !== "UNDER_REVIEW") return null;
  return (
    <Notice title={t("verification.sentAt", { at: formatDateTime(review.submittedAt ?? "") })}>
      <p>{t("verification.lockedWhileWaiting")}</p>
    </Notice>
  );
}

export type AddressValue = { province: string; ward: string; detail: string };
type AddressProps = { value: AddressValue; onChange: (change: Partial<AddressValue>) => void; onPick: (place: PlaceDetail, change: AddressValue) => void; errors: { province?: string; ward?: string; detail?: string }; optionalDetail?: boolean };

/** Search first, then the three boxes it fills in. */
export function AddressFields({ value, onChange, onPick, errors, optionalDetail }: AddressProps) {
  return (
    <>
      <FormField label={t("verification.findAddress")} optional className="sm:col-span-2">
        {({ id }) => (
          <AddressSearch
            id={id}
            onPick={(place, suggestion) =>
              onPick(place, { province: place.province ? provinceOf(place.province) : value.province, ward: place.ward ?? value.ward, detail: suggestion.mainText || value.detail })
            }
          />
        )}
      </FormField>
      <FormField label={t("verification.province")} error={errors.province}>
        {(control) => <Combobox {...control} options={provinceOptions(value.province)} value={value.province} onChange={(province) => onChange({ province })} placeholder={t("verification.chooseAProvince")} />}
      </FormField>
      <FormField label={t("verification.ward")} error={errors.ward}>
        {(control) => <Input {...control} value={value.ward} maxLength={100} onChange={(event) => onChange({ ward: event.target.value })} />}
      </FormField>
      <FormField label={t("verification.detailAddress")} optional={optionalDetail} error={errors.detail} className="sm:col-span-2">
        {(control) => <Input {...control} value={value.detail} maxLength={500} autoComplete="street-address" onChange={(event) => onChange({ detail: event.target.value })} />}
      </FormField>
    </>
  );
}

/** One trust label with what it rests on. */
export function TrustLine({ icon: Icon, done, title, children }: { icon: LucideIcon; done: boolean; title: string; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", TONE_CLASS[done ? "success" : "neutral"])}>
        <Icon aria-hidden className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="font-medium">{title}</p>
        {children && <p className="text-sm text-muted-foreground">{children}</p>}
      </div>
    </div>
  );
}

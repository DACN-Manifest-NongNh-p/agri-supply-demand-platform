// Personal information of the signed-in user (USR-01), one page for the four roles: the account and the verified
// details are shown locked; the photo and the contact or operating details are changed here.
import { useRef, useState, type ReactNode } from "react";
import { ArrowRight, Camera, Eye, KeyRound, Lock, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { DetailList, ListSkeleton, LoadError, SectionCard } from "@/components/farmora/display";
import { FormField } from "@/components/farmora/form";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge, ToneBadge } from "@/components/farmora/status-badge";
import { NotificationSettings } from "@/components/notifications/NotificationSettings";
import { useBuyerData } from "@/components/screens/Buyer/model/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { isKeycloakAuthenticated, openAccountConsole, type AppRole } from "@/lib/keycloak";
import { dayText, profileApi, type OperatingField, type PersonalProfile } from "@/lib/profile/api";
import { useResource } from "@/lib/verification/api";
import { BUSINESS_TYPE_LABEL, SUPPLIER_TYPE_LABEL } from "@/lib/verification/labels";
import type { BusinessType, SupplierType } from "@/lib/verification/types";
import { dataLabel, LOCALE, t, translated } from "@/i18n";
import { Avatar } from "./Avatar";
import "./profile.css";

const ROLE_LABEL: Record<AppRole, string> = translated(() => ({
  SUPPLIER: t("common.supplier"),
  BUYER: t("common.buyer"),
  COORDINATOR: t("common.coordinator"),
  ADMIN: t("common.administrator"),
}));

type Field = { name: OperatingField; label: string; optional?: boolean; type?: "tel" | "email"; max: number; long?: boolean };

const FIELDS: Record<"SUPPLIER" | "BUYER" | "STAFF", Field[]> = translated(() => ({
  SUPPLIER: [
    { name: "contactName", label: t("profile.contactName"), max: 150 },
    { name: "contactPhone", label: t("verification.contactPhone"), type: "tel", max: 20 },
    { name: "contactEmail", label: t("profile.contactEmail"), type: "email", optional: true, max: 254 },
  ],
  BUYER: [
    { name: "businessPhone", label: t("verification.contactPhone"), type: "tel", max: 20 },
    { name: "businessEmail", label: t("profile.businessEmail"), type: "email", optional: true, max: 254 },
    { name: "industry", label: t("profile.industry"), optional: true, max: 150 },
    { name: "website", label: t("common.website"), optional: true, max: 255 },
    { name: "expectedPurchaseVolume", label: t("profile.purchaseVolume"), optional: true, max: 100 },
    { name: "businessDescription", label: t("profile.about"), optional: true, max: 1000, long: true },
  ],
  STAFF: [
    { name: "lastName", label: t("profile.lastName"), max: 100 },
    { name: "firstName", label: t("profile.firstName"), max: 100 },
    { name: "phone", label: t("profile.workPhone"), type: "tel", optional: true, max: 20 },
  ],
}));

const Locked = ({ label, value, wide }: { label: string; value: string | null | undefined; wide?: boolean }) => (
  <FormField label={label} className={wide ? "sm:col-span-2" : undefined}>
    {(control) => <Input {...control} disabled readOnly value={value || "—"} />}
  </FormField>
);

export default function ProfilePage() {
  const record = useResource(() => profileApi.mine(), []);
  // Saving and photo changes answer with the new profile; shown without loading the page again.
  const [saved, setSaved] = useState<PersonalProfile | null>(null);
  const profile = saved ?? record.data;

  if (!profile) {
    return <main className="mx-auto w-full max-w-6xl px-4 py-6">{record.error ? <LoadError onRetry={() => void record.reload()} /> : <ListSkeleton rows={3} />}</main>;
  }
  return <Profile profile={profile} onChange={setSaved} />;
}

function Profile({ profile, onChange }: { profile: PersonalProfile; onChange: (next: PersonalProfile) => void }) {
  const { account, legal } = profile;
  const role = account.primaryRole;
  const trader = role === "SUPPLIER" || role === "BUYER";
  const area = role === "SUPPLIER" ? "supplier" : "buyer";

  return (
    <main className={trader ? "mx-auto w-full max-w-6xl px-4 pb-10" : "mx-auto w-full max-w-3xl px-4 pb-10"}>
      <PageHeader
        title={t("profile.title")}
        accent={t("profile.titleAccent")}
        badge={legal ? <StatusBadge group="verification" code={legal.verificationStatus} /> : <ToneBadge tone="info">{ROLE_LABEL[role]}</ToneBadge>}
        description={trader ? t("profile.subtitle") : t("profile.subtitleStaff")}
        actions={
          trader && (
            <Button variant="outline" asChild className="max-sm:h-11">
              <Link to={`/${area}/users/${account.userId}`}>
                <Eye /> {t("profile.previewPublic")}
              </Link>
            </Button>
          )
        }
      />

      <div className={trader ? "grid items-start gap-5 lg:grid-cols-3" : ""}>
        <div className={trader ? "flex min-w-0 flex-col gap-5 lg:col-span-2" : "flex flex-col gap-5"}>
          <AccountCard profile={profile} onChange={onChange} />
          {legal && <LegalCard legal={legal} supplier={role === "SUPPLIER"} />}
          <OperatingForm profile={profile} onChange={onChange} />
        </div>
        {trader && (
          <aside className="flex min-w-0 flex-col gap-5">
            {role === "SUPPLIER" ? <AreasCard summary={profile.areasSummary} /> : <WarehousesCard />}
            <NotificationSettings area={area} contact={{ email: profile.operating.contactEmail ?? profile.operating.businessEmail ?? account.loginEmail ?? "", phone: profile.operating.contactPhone ?? profile.operating.businessPhone ?? "" }} />
          </aside>
        )}
      </div>
    </main>
  );
}

function AccountCard({ profile, onChange }: { profile: PersonalProfile; onChange: (next: PersonalProfile) => void }) {
  const { account, operating, legal } = profile;
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // The same name as the menu bar, so both show the same initials.
  const name = operating.contactName || [operating.lastName, operating.firstName].filter(Boolean).join(" ") || legal?.legalName || account.username;

  const change = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    setError("");
    try {
      await action();
      onChange(await profileApi.mine());
      toast.success(done);
    } catch (cause) {
      setError(cause instanceof ApiError ? (cause.fields.file ?? cause.message) : t("controls.loadFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard title={t("profile.avatarAndAccount")}>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={name} photo={account.avatarUrl} size={80} />
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="max-sm:h-11" disabled={busy} onClick={() => fileRef.current?.click()}>
              <Camera /> {t("profile.changeAvatar")}
            </Button>
            {account.avatarUrl && (
              <Button type="button" variant="ghost" className="max-sm:h-11" disabled={busy} onClick={() => void change(profileApi.removeAvatar, t("profile.avatarRemovedToast"))}>
                <Trash2 /> {t("profile.removeAvatar")}
              </Button>
            )}
          </div>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">{t("profile.avatarHint")}</p>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void change(() => profileApi.uploadAvatar(file), t("profile.avatarSavedToast"));
            }}
          />
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Locked label={t("profile.username")} value={account.username} />
        <Locked label={t("profile.signInEmail")} value={account.loginEmail} />
        <Locked label={t("profile.role")} value={ROLE_LABEL[account.primaryRole]} />
        <Locked label={t("profile.memberSince")} value={dayText(account.memberSince)} />
      </div>
      {isKeycloakAuthenticated() && (
        <Button type="button" variant="outline" className="mt-4 max-sm:h-11" onClick={() => void openAccountConsole().catch(console.error)}>
          <KeyRound /> {t("profile.changePasswordPortal")}
        </Button>
      )}
    </SectionCard>
  );
}

function LegalCard({ legal, supplier }: { legal: NonNullable<PersonalProfile["legal"]>; supplier: boolean }) {
  const individual = legal.entityType === "INDIVIDUAL_FARMER";
  const type = legal.entityType && (supplier ? SUPPLIER_TYPE_LABEL[legal.entityType as SupplierType] : BUSINESS_TYPE_LABEL[legal.entityType as BusinessType]);
  const address = legal.registeredAddress?.split(", ").map(dataLabel).join(", ");
  return (
    <SectionCard
      tone="soft"
      title={t("profile.verifiedLegalTitle")}
      action={
        <ToneBadge tone="neutral" icon={Lock}>
          {t("profile.lockedByVerification")}
        </ToneBadge>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {supplier ? (
          <>
            <Locked label={t("profile.entityType")} value={type} />
            <Locked label={individual ? t("common.fullName") : t("common.legalName")} value={legal.legalName} />
            {!individual && <Locked label={t("common.representative")} value={legal.representative} />}
            <Locked label={t("profile.citizenId")} value={legal.maskedIdentityDocNo} />
            {!individual && <Locked label={t("common.taxCode")} value={legal.taxCode} />}
            <Locked label={t("common.registeredAddress")} value={address} wide />
          </>
        ) : (
          <>
            <Locked label={t("profile.organisationName")} value={legal.legalName} />
            <Locked label={t("profile.entityType")} value={type} />
            <Locked label={t("common.taxCode")} value={legal.taxCode} />
            <Locked label={t("common.legalRepresentative")} value={legal.representative} />
            <Locked label={t("profile.headOffice")} value={address} wide />
          </>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{t("profile.legalFoot")}</p>
        <Button variant="outline" asChild className="max-sm:h-11">
          <Link to={legal.verificationPath}>
            {t("profile.openVerificationPage")} <ArrowRight />
          </Link>
        </Button>
      </div>
    </SectionCard>
  );
}

function OperatingForm({ profile, onChange }: { profile: PersonalProfile; onChange: (next: PersonalProfile) => void }) {
  const role = profile.account.primaryRole;
  const group = role === "SUPPLIER" || role === "BUYER" ? role : "STAFF";
  const fields = FIELDS[group];
  const stored = () => Object.fromEntries(fields.map(({ name }) => [name, profile.operating[name] ?? ""])) as Record<OperatingField, string>;
  const [form, setForm] = useState(stored);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const dirty = fields.some(({ name }) => form[name] !== (profile.operating[name] ?? ""));

  const save = async () => {
    setSaving(true);
    setErrors({});
    try {
      const next = await profileApi.save(form);
      onChange(next);
      setForm(Object.fromEntries(fields.map(({ name }) => [name, next.operating[name] ?? ""])) as Record<OperatingField, string>);
      toast.success(t("profile.savedToast"));
    } catch (cause) {
      if (cause instanceof ApiError && Object.keys(cause.fields).length > 0) {
        setErrors(cause.fields);
        requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      }
      else toast.error(cause instanceof Error ? cause.message : t("controls.loadFailed"));
    } finally {
      setSaving(false);
    }
  };

  const title = { SUPPLIER: t("profile.contactTitle"), BUYER: t("profile.buyerContactTitle"), STAFF: t("profile.staffContactTitle") }[group];
  return (
    <SectionCard title={title} description={group === "STAFF" ? undefined : group === "SUPPLIER" ? t("profile.contactHint") : t("profile.buyerContactHint")}>
      <form
        ref={formRef}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((field) => (
            <FormField key={field.name} label={field.label} optional={field.optional} error={errors[field.name]} className={field.long ? "sm:col-span-2" : undefined}>
              {(control) => {
                const common = { ...control, value: form[field.name], maxLength: field.max };
                return field.long ? (
                  <Textarea {...common} rows={3} onChange={(event) => setForm({ ...form, [field.name]: event.target.value })} />
                ) : (
                  <Input {...common} type={field.type} inputMode={field.type} onChange={(event) => setForm({ ...form, [field.name]: event.target.value })} />
                );
              }}
            </FormField>
          ))}
        </div>
        <div className="mt-4 flex justify-end gap-2 max-sm:*:flex-1">
          <Button
            type="button"
            variant="outline"
            className="max-sm:h-11"
            disabled={!dirty || saving}
            onClick={() => {
              setForm(stored());
              setErrors({});
            }}
          >
            {t("common.cancel")}
          </Button>
          <Button type="submit" className="max-sm:h-11" disabled={!dirty || saving}>
            {saving ? t("common.saving") : t("common.saveChanges")}
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}

function SideCard({ title, facts, to, action }: { title: string; facts: [string, ReactNode][]; to: string; action: string }) {
  return (
    <SectionCard title={title}>
      <DetailList columns={1} items={facts} />
      <Button variant="outline" asChild className="mt-4 w-full max-sm:h-11">
        <Link to={to}>
          {action} <ArrowRight />
        </Link>
      </Button>
    </SectionCard>
  );
}

const AreasCard = ({ summary }: { summary: PersonalProfile["areasSummary"] }) => (
  <SideCard
    title={t("common.productionAreas")}
    facts={[
      [t("profile.declaredAreasCount"), summary?.totalAreas ?? 0],
      [t("profile.verifiedAreasCount"), summary?.verifiedAreas ?? 0],
      [t("profile.totalArea"), `${Number(summary?.totalAreaHa ?? 0).toLocaleString(LOCALE)} ha`],
    ]}
    to="/supplier/areas"
    action={t("profile.manageAreas")}
  />
);

function WarehousesCard() {
  const { addresses } = useBuyerData();
  return (
    <SideCard
      title={t("profile.warehouses")}
      facts={[
        [t("profile.warehouseCount"), addresses.length],
        [t("profile.defaultWarehouse"), addresses[0]?.label ?? "—"],
      ]}
      to="/buyer/delivery-points"
      action={t("profile.openAddressBook")}
    />
  );
}

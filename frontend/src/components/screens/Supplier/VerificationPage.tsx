// SUP-02: the supplier's identity with a production area, sent for review as a named profile. A verified supplier sees
// the data in effect and can send further profiles.
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { LoadError, ListSkeleton } from "@/components/farmora/display";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { NewerProfile, VerificationSteps } from "@/components/verification/profileParts";
import { ownProfiles, refreshSummary, supplierApi, useResource } from "@/lib/verification/api";
import type { Area, OwnProfile, SupplierProfile } from "@/lib/verification/types";
import { t } from "@/i18n";
import { syncVerification } from "./model/store";
import { IdentityForm, type FormKind } from "./verification/IdentityForm";
import { IdentitySummary } from "./verification/IdentitySummary";

type Page = { profile: SupplierProfile; areas: Area[]; sent: OwnProfile[] };

export default function VerificationPage() {
  const page = useResource<Page>(async () => {
    const [profile, areas, sent] = await Promise.all([supplierApi.profile(), supplierApi.areas(), ownProfiles()]);
    return { profile, areas, sent };
  });
  const [form, setForm] = useState<FormKind | null>(null);
  const profile = page.data?.profile;

  useEffect(() => {
    if (profile) syncVerification(profile, null);
  }, [profile]);

  if (!profile || !page.data) {
    return <main className="ph-main bf-page pt-6">{page.error ? <LoadError onRetry={() => void page.reload()} /> : <ListSkeleton />}</main>;
  }

  const { areas, sent } = page.data;
  const { status } = profile.review;
  const verified = status === "VERIFIED";
  const waiting = status === "PENDING_VERIFICATION" || status === "UNDER_REVIEW";
  const latest = sent[0];
  const kind = verified ? form : waiting ? null : "first";

  const onChange = ({ profile: nextProfile, area }: { profile?: SupplierProfile; area?: Area }) => {
    page.replace(
      (current) =>
        current && {
          ...current,
          ...(nextProfile && { profile: nextProfile }),
          ...(area && { areas: current.areas.some((item) => item.id === area.id) ? current.areas.map((item) => (item.id === area.id ? area : item)) : [...current.areas, area] }),
        },
    );
    void refreshSummary();
  };

  return (
    <main className="ph-main bf-page">
      <PageHeader
        title={verified ? t("supplier.verification.verifiedTitle") : t("supplier.verification.title")}
        accent={verified ? t("supplier.verification.verifiedAccent") : t("supplier.verification.accent")}
        description={verified ? t("verification.checkedAndLocked") : t("supplier.verification.oneSubmission")}
        badge={<StatusBadge group="verification" code={status} />}
        actions={
          verified &&
          !form &&
          latest?.status !== "PENDING_VERIFICATION" && (
            <Button variant="outline" onClick={() => setForm("new")}>
              <Plus /> {t("verification.newProfile")}
            </Button>
          )
        }
      />
      <div className="flex flex-col gap-4">
        {!verified && <VerificationSteps status={status} />}
        {kind ? (
          <IdentityForm
            key={kind}
            kind={kind}
            profile={profile}
            areas={areas}
            latest={latest}
            onChange={onChange}
            onSent={() => {
              setForm(null);
              void page.reload();
            }}
            onCancel={() => setForm(null)}
          />
        ) : (
          <>
            {verified && <NewerProfile profile={latest} onEdit={() => setForm("edit")} />}
            <IdentitySummary profile={profile} areas={areas} sent={sent} onChange={onChange} />
          </>
        )}
      </div>
    </main>
  );
}

// BUY-02: the buyer's organisation and its representative, sent for review as a named profile. A verified buyer sees
// the data in effect and can send further profiles.
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { LoadError, ListSkeleton } from "@/components/farmora/display";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { NewerProfile, VerificationSteps } from "@/components/verification/profileParts";
import { buyerApi, ownProfiles, refreshSummary, useResource } from "@/lib/verification/api";
import type { BuyerProfile, OwnProfile } from "@/lib/verification/types";
import { t } from "@/i18n";
import { syncBuyerProfile } from "./model/store";
import { CompanyForm, type FormKind } from "./sections/CompanyForm";
import { CompanySummary } from "./sections/CompanySummary";

type Page = { profile: BuyerProfile; sent: OwnProfile[] };

export default function CompanyPage() {
  const page = useResource<Page>(async () => {
    const [profile, sent] = await Promise.all([buyerApi.profile(), ownProfiles()]);
    return { profile, sent };
  });
  const [form, setForm] = useState<FormKind | null>(null);
  const profile = page.data?.profile;

  useEffect(() => {
    if (profile) syncBuyerProfile(profile);
  }, [profile]);

  if (!profile || !page.data) {
    return <main className="ph-main bf-page pt-6">{page.error ? <LoadError onRetry={() => void page.reload()} /> : <ListSkeleton />}</main>;
  }

  const { sent } = page.data;
  const { status } = profile.review;
  const verified = status === "VERIFIED";
  const waiting = status === "PENDING_VERIFICATION" || status === "UNDER_REVIEW";
  const latest = sent[0];
  const kind = verified ? form : waiting ? null : "first";

  const onChange = (next: BuyerProfile) => {
    page.replace((current) => current && { ...current, profile: next });
    void refreshSummary();
  };

  return (
    <main className="ph-main bf-page">
      <PageHeader
        title={verified ? t("buyer.verification.verifiedTitle") : t("buyer.verification.title")}
        accent={verified ? t("buyer.verification.verifiedAccent") : t("buyer.verification.accent")}
        description={verified ? t("verification.checkedAndLocked") : t("buyer.verification.oneSubmission")}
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
          <CompanyForm
            key={kind}
            kind={kind}
            profile={profile}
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
            <CompanySummary profile={profile} sent={sent} onChange={onChange} />
          </>
        )}
      </div>
    </main>
  );
}

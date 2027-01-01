// BUY-02: the buyer's organisation and its representative, sent for review in one go.
import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { LoadError, ListSkeleton } from "@/components/farmora/display";
import { ConfirmDialog } from "@/components/farmora/dialogs";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { VerificationSteps } from "@/components/verification/profileParts";
import { buyerApi, refreshSummary, useResource } from "@/lib/verification/api";
import type { BuyerProfile } from "@/lib/verification/types";
import { t } from "@/i18n";
import { syncBuyerProfile } from "./model/store";
import { CompanyForm } from "./sections/CompanyForm";
import { CompanySummary } from "./sections/CompanySummary";

export default function CompanyPage() {
  const record = useResource(() => buyerApi.profile());
  const [unlocked, setUnlocked] = useState(false);
  const profile = record.data;

  useEffect(() => {
    if (profile) syncBuyerProfile(profile);
  }, [profile]);

  if (!profile) {
    return <main className="ph-main bf-page pt-6">{record.error ? <LoadError onRetry={() => void record.reload()} /> : <ListSkeleton />}</main>;
  }

  const onChange = (next: BuyerProfile) => {
    record.replace(next);
    void refreshSummary();
  };
  const { status } = profile.review;
  const verified = status === "VERIFIED";
  const editable = status === "NOT_SUBMITTED" || status === "NEEDS_ADDITIONAL_INFORMATION" || status === "REJECTED";

  return (
    <main className="ph-main bf-page">
      <PageHeader
        title={verified ? t("buyer.verification.verifiedTitle") : t("buyer.verification.title")}
        accent={verified ? t("buyer.verification.verifiedAccent") : t("buyer.verification.accent")}
        description={verified ? t("verification.checkedAndLocked") : t("buyer.verification.oneSubmission")}
        badge={<StatusBadge group="verification" code={status} />}
        actions={
          verified &&
          !unlocked && (
            <ConfirmDialog
              trigger={
                <Button variant="outline">
                  <Lock /> {t("verification.updateLegalDetails")}
                </Button>
              }
              title={t("buyer.verification.unlockTitle")}
              description={t("buyer.verification.unlockEffect")}
              confirmLabel={t("verification.unlock")}
              onConfirm={() => setUnlocked(true)}
            />
          )
        }
      />
      <div className="flex flex-col gap-4">
        <VerificationSteps status={status} />
        {editable || (verified && unlocked) ? <CompanyForm profile={profile} onChange={onChange} onDone={() => setUnlocked(false)} /> : <CompanySummary profile={profile} onChange={onChange} />}
      </div>
    </main>
  );
}

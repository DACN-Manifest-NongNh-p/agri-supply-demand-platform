// SUP-02: the supplier's identity and first production area, sent for review in one go.
import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { LoadError, ListSkeleton } from "@/components/farmora/display";
import { ConfirmDialog } from "@/components/farmora/dialogs";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { VerificationSteps } from "@/components/verification/profileParts";
import { lotApi } from "@/lib/supply/api";
import { refreshSummary, supplierApi, useResource } from "@/lib/verification/api";
import type { Area, SupplierProfile } from "@/lib/verification/types";
import { t } from "@/i18n";
import { syncVerification } from "./model/store";
import { IdentityForm } from "./verification/IdentityForm";
import { IdentitySummary } from "./verification/IdentitySummary";

type Page = { profile: SupplierProfile; area: Area | null };

/** How many lots buyers see now; they are hidden while the identity is checked again. */
const lotsOnSale = async () => (await lotApi.list()).filter((lot) => lot.status === "PUBLISHED" || lot.status === "PARTIALLY_RESERVED").length;

export default function VerificationPage() {
  const page = useResource<Page>(async () => {
    const [profile, areas] = await Promise.all([supplierApi.profile(), supplierApi.areas()]);
    return { profile, area: areas[0] ?? null };
  });
  const [unlocked, setUnlocked] = useState(false);
  const profile = page.data?.profile;
  const status = profile?.review.status;
  const verified = status === "VERIFIED";
  const onSale = useResource<number | null>(() => (verified ? lotsOnSale() : Promise.resolve(null)), [verified]).data;

  useEffect(() => {
    if (profile) syncVerification(profile, null);
  }, [profile]);

  if (!profile || !status || !page.data) {
    return <main className="ph-main bf-page pt-6">{page.error ? <LoadError onRetry={() => void page.reload()} /> : <ListSkeleton />}</main>;
  }

  const onChange = (next: Partial<Page>) => {
    page.replace((current) => current && { ...current, ...next });
    void refreshSummary();
  };
  const editable = status === "NOT_SUBMITTED" || status === "NEEDS_ADDITIONAL_INFORMATION" || status === "REJECTED";
  const editing = editable || (verified && unlocked);

  return (
    <main className="ph-main bf-page">
      <PageHeader
        title={verified ? t("supplier.verification.verifiedTitle") : t("supplier.verification.title")}
        accent={verified ? t("supplier.verification.verifiedAccent") : t("supplier.verification.accent")}
        description={verified ? t("verification.checkedAndLocked") : t("supplier.verification.oneSubmission")}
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
              title={t("supplier.verification.unlockTitle")}
              description={t("supplier.verification.unlockEffect")}
              facts={onSale === null ? undefined : [[t("supplier.verification.lotsToHide"), onSale]]}
              confirmLabel={t("verification.unlock")}
              onConfirm={() => setUnlocked(true)}
            />
          )
        }
      />
      <div className="flex flex-col gap-4">
        <VerificationSteps status={status} />
        {editing ? (
          <IdentityForm profile={profile} area={page.data.area} onChange={onChange} onDone={() => setUnlocked(false)} />
        ) : (
          <IdentitySummary profile={profile} area={page.data.area} onChange={onChange} />
        )}
      </div>
    </main>
  );
}

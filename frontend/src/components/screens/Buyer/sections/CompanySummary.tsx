// BUY-02 when nothing can be edited: the legal details, the trust label and the past reviews.
import type { ReactNode } from "react";
import { ShieldCheck, Warehouse } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { DetailList, SectionCard } from "@/components/farmora/display";
import { Button } from "@/components/ui/button";
import { LegalNotice, PhoneEditor, SentProfiles, TrustLine } from "@/components/verification/profileParts";
import { formatCalendarDate } from "@/lib/format";
import { buyerApi } from "@/lib/verification/api";
import { addressLine, buyerInput } from "@/lib/verification/forms";
import { BUSINESS_TYPE_LABEL } from "@/lib/verification/labels";
import type { BusinessType, BuyerProfile, OwnProfile } from "@/lib/verification/types";
import { t } from "@/i18n";

export function CompanySummary({ profile, sent, onChange }: { profile: BuyerProfile; sent: OwnProfile[]; onChange: (next: BuyerProfile) => void }) {
  const { review } = profile;
  const verified = review.status === "VERIFIED";
  const details: [string, ReactNode][] = [
    [t("verification.kind"), BUSINESS_TYPE_LABEL[profile.businessType as BusinessType] ?? "—"],
    [t("verification.organisationName"), profile.businessName || "—"],
    [t("common.taxCode"), profile.taxCode || profile.businessRegNo || "—"],
    [t("common.representative"), profile.repName || "—"],
    [t("common.address"), addressLine(profile.streetAddress, profile.ward, profile.province) || "—"],
  ];
  return (
    <>
      <LegalNotice review={review} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <SectionCard title={t("verification.legalDetails")} description={verified ? t("verification.legalLockedHint") : undefined}>
          <div className="flex flex-col gap-4">
            <DetailList items={details} />
            <PhoneEditor
              phone={profile.businessPhone ?? ""}
              editable={verified}
              onSave={async (businessPhone) => {
                onChange(await buyerApi.save({ ...buyerInput(profile), businessPhone }));
                toast.success(t("verification.phoneChanged"));
              }}
            />
          </div>
        </SectionCard>
        <SectionCard title={verified ? t("verification.trust") : t("buyer.navigation.warehouses")}>
          <div className="flex flex-col gap-4">
            {verified && (
              <TrustLine icon={ShieldCheck} done title={t("landing.trustLabels.identity")}>
                {review.verifiedAt && t("verification.papersCheckedOn", { date: formatCalendarDate(review.verifiedAt) })}
              </TrustLine>
            )}
            <Button asChild variant="outline" className="self-start">
              <Link to="/buyer/delivery-points">
                <Warehouse /> {t("buyer.verification.openWarehouses")}
              </Link>
            </Button>
          </div>
        </SectionCard>
      </div>
      <SentProfiles profiles={sent} />
    </>
  );
}

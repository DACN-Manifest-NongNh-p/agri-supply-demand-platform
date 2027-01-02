// SUP-02 when nothing can be edited: the legal details, how far buyers can trust them, and the past reviews.
import type { ReactNode } from "react";
import { MapPinCheck, MapPinOff, ShieldCheck, Upload } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { DetailList, SectionCard } from "@/components/farmora/display";
import { Button } from "@/components/ui/button";
import { LegalNotice, PhoneEditor, SentProfiles, TrustLine } from "@/components/verification/profileParts";
import { formatCalendarDate, formatNumber } from "@/lib/format";
import { supplierApi } from "@/lib/verification/api";
import { addressLine, localAddress, maskId } from "@/lib/verification/forms";
import { SUPPLIER_TYPE_LABEL } from "@/lib/verification/labels";
import type { Area, OwnProfile, SupplierProfile, SupplierType } from "@/lib/verification/types";
import { t } from "@/i18n";
import { identityInput } from "./identity";

export function IdentitySummary({ profile, areas, sent, onChange }: { profile: SupplierProfile; areas: Area[]; sent: OwnProfile[]; onChange: (next: { profile: SupplierProfile }) => void }) {
  const { review } = profile;
  const verified = review.status === "VERIFIED";
  const checked = areas.find((item) => item.review.status === "VERIFIED");
  const area = checked ?? areas[0];
  const origin = !!checked;
  const farmer = profile.supplierType === "INDIVIDUAL_FARMER";
  const details: [string, ReactNode][] = [
    [t("verification.kind"), SUPPLIER_TYPE_LABEL[profile.supplierType as SupplierType] ?? "—"],
    [farmer ? t("common.fullName") : t("verification.organisationName"), profile.legalName || "—"],
    ...(farmer
      ? []
      : ([
          [t("common.taxCode"), profile.taxCode || "—"],
          [t("common.representative"), profile.representative || "—"],
        ] as [string, ReactNode][])),
    [t("verification.citizenIdNumber"), profile.identityDocNo ? <span aria-label={t("verification.endsWith", { digits: profile.identityDocNo.slice(-3) })}>{maskId(profile.identityDocNo)}</span> : "—"],
    [t("verification.contactAddress"), localAddress(profile.address) || "—"],
  ];

  return (
    <>
      <LegalNotice review={review} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <SectionCard title={t("verification.legalDetails")} description={verified ? t("verification.legalLockedHint") : undefined}>
          <div className="flex flex-col gap-4">
            <DetailList items={details} />
            <PhoneEditor
              phone={profile.contactPhone ?? ""}
              editable={verified}
              onSave={async (contactPhone) => {
                onChange({ profile: await supplierApi.save({ ...identityInput(profile), contactPhone }) });
                toast.success(t("verification.phoneChanged"));
              }}
            />
          </div>
        </SectionCard>
        <SectionCard title={t("verification.trust")} description={t("supplier.verification.trustHint")}>
          <div className="flex flex-col gap-4">
            {verified && (
              <TrustLine icon={ShieldCheck} done title={t("landing.trustLabels.identity")}>
                {review.verifiedAt && t("verification.papersCheckedOn", { date: formatCalendarDate(review.verifiedAt) })}
              </TrustLine>
            )}
            <TrustLine icon={origin ? MapPinCheck : MapPinOff} done={origin} title={origin ? t("landing.trustLabels.origin") : t("supplier.verification.originDeclared")}>
              {area && t("supplier.verification.areaLine", { name: area.areaName, place: addressLine(null, area.ward, area.province), hectares: formatNumber(area.totalAreaHa) })}
            </TrustLine>
            {!origin && (
              <Button asChild variant="outline" className="self-start">
                <Link to="/supplier/areas">
                  <Upload /> {t("supplier.verification.addLandPapers")}
                </Link>
              </Button>
            )}
          </div>
        </SectionCard>
      </div>
      <SentProfiles profiles={sent} />
    </>
  );
}

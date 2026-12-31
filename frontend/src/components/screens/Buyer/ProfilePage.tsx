import { ArrowRight, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { ProfilePage } from "@/components/profile/ProfilePage";
import { IdentityCard, StatusBadge, type IdentityRow } from "@/components/profile/IdentityCard";
import type { Profile } from "@/components/profile/profileStore";
import { buyerApi, useResource } from "@/lib/verification/api";
import { BUSINESS_TYPE_LABEL, ownerCanEdit, STATUS_LABEL } from "@/lib/verification/labels";
import type { BusinessType, BuyerProfile, BuyerProfileInput, Frequency, RepType } from "@/lib/verification/types";
import { useBuyerData } from "./model/store";
import { t } from "@/i18n";

const REP_LABEL: Record<string, string> = { LEGAL_REPRESENTATIVE: t("common.legalRepresentative"), AUTHORIZED_REPRESENTATIVE: t("buyer.profile.authorizedRepresentative") };

function identityRows(profile: BuyerProfile | null): IdentityRow[] {
  if (!profile) return [];
  const rep = [profile.repName, profile.repPosition].filter(Boolean).join(" · ");
  return [
    { label: t("common.businessName"), value: profile.businessName },
    { label: t("buyer.common.businessType"), value: profile.businessType ? BUSINESS_TYPE_LABEL[profile.businessType as BusinessType] : null },
    { label: t("common.registrationNumber"), value: profile.businessRegNo },
    { label: t("common.taxCode"), value: profile.taxCode },
    { label: profile.repType ? REP_LABEL[profile.repType] ?? t("common.representative") : t("common.representative"), value: rep },
    { label: t("buyer.profile.representativesContact"), value: [profile.repEmail, profile.repPhone].filter(Boolean).join(" · ") },
    { label: t("buyer.profile.headOffice"), value: [profile.streetAddress, profile.ward, profile.province].filter(Boolean).join(", "), wide: true },
  ];
}

function DeliveryPointsCard() {
  const { addresses } = useBuyerData();
  const main = addresses[0];
  return (
    <section className="ph-card pf-section" aria-labelledby="pf-points">
      <div className="pf-section-head">
        <h2 id="pf-points">
          <MapPin size={18} /> {t("buyer.common.deliveryPoints")}
        </h2>
      </div>
      <p className="ph-muted">
        {t("buyer.profile.whereSuppliersDeliverChangeAnytime", { addresses: addresses.length, points: addresses.length === 1 ? t("buyer.profile.point") : t("buyer.profile.points"), main: main && t("buyer.profile.defaultLabel", { label: main.label }) })}
      </p>
      <div className="pf-aside-actions">
        <Link to="/buyer/delivery-points" className="ph-btn">
          {t("buyer.common.manageDeliveryPoints")} <ArrowRight size={15} />
        </Link>
      </div>
    </section>
  );
}

function inputOf(profile: BuyerProfile): BuyerProfileInput {
  return {
    businessName: profile.businessName ?? "",
    businessType: (profile.businessType as BusinessType) ?? "",
    businessRegNo: profile.businessRegNo ?? "",
    taxCode: profile.taxCode ?? "",
    industry: profile.industry ?? "",
    businessDescription: profile.businessDescription ?? "",
    website: profile.website ?? "",
    businessEmail: profile.businessEmail ?? "",
    businessPhone: profile.businessPhone ?? "",
    country: profile.country ?? "VN",
    province: profile.province ?? "",
    ward: profile.ward ?? "",
    streetAddress: profile.streetAddress ?? "",
    addressPlaceRef: profile.addressPlaceRef,
    repName: profile.repName ?? "",
    repPosition: profile.repPosition ?? "",
    repEmail: profile.repEmail ?? "",
    repPhone: profile.repPhone ?? "",
    repType: (profile.repType as RepType) ?? "",
    expectedPurchaseVolume: profile.expectedPurchaseVolume ?? "",
    procurementFrequency: (profile.procurementFrequency as Frequency) ?? "",
    procurementProductIds: profile.procurementProductIds ?? [],
    preferredProvinces: profile.preferredProvinces ?? [],
  };
}

export default function BuyerProfilePage() {
  const record = useResource(() => buyerApi.profile(), []);
  const profile = record.data;
  const status = profile?.review.status ?? null;

  // Phone, email, website, description and volume are on the verification record but are not checked again.
  const saveOperating = async (draft: Profile) => {
    if (!profile?.created) return null;
    const current = inputOf(profile);
    const operating = {
      businessPhone: draft.phone,
      businessEmail: draft.email,
      website: draft.org.website,
      businessDescription: draft.org.about,
      expectedPurchaseVolume: draft.org.volume,
    };
    if ((Object.keys(operating) as (keyof typeof operating)[]).every((key) => current[key] === operating[key])) return null;
    if (!ownerCanEdit(profile.review.status)) {
      return t("buyer.profile.savedProfileVerificationRecordKeepsOld", { status: STATUS_LABEL[profile.review.status].toLowerCase() });
    }
    await buyerApi.save({ ...current, ...operating });
    await record.reload();
    return null;
  };

  return (
    <ProfilePage
      area="buyer"
      roleLabel={t("common.buyer")}
      badge={status && <p className="pf-hero-badge">{t("common.business")} <StatusBadge status={status} /></p>}
      identity={
        <IdentityCard
          title={t("common.businessIdentity")}
          status={status}
          rows={identityRows(profile)}
          to="/buyer/company"
          loading={!profile && !record.error}
          error={record.error?.message}
        />
      }
      aside={<DeliveryPointsCard />}
      onSaveOperating={saveOperating}
    />
  );
}

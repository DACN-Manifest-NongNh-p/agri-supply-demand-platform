import { ArrowRight, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { ProfilePage } from "@/components/profile/ProfilePage";
import { IdentityCard, StatusBadge, type IdentityRow } from "@/components/profile/IdentityCard";
import type { Profile } from "@/components/profile/profileStore";
import { buyerApi, useResource } from "@/lib/verification/api";
import { BUSINESS_TYPE_LABEL, ownerCanEdit, STATUS_LABEL } from "@/lib/verification/labels";
import type { BusinessType, BuyerProfile, BuyerProfileInput, Frequency, RepType } from "@/lib/verification/types";
import { useBuyerData } from "./model/store";

const REP_LABEL: Record<string, string> = { LEGAL_REPRESENTATIVE: "Legal representative", AUTHORIZED_REPRESENTATIVE: "Authorized representative" };

function identityRows(profile: BuyerProfile | null): IdentityRow[] {
  if (!profile) return [];
  const rep = [profile.repName, profile.repPosition].filter(Boolean).join(" · ");
  return [
    { label: "Business name", value: profile.businessName },
    { label: "Business type", value: profile.businessType ? BUSINESS_TYPE_LABEL[profile.businessType as BusinessType] : null },
    { label: "Registration number", value: profile.businessRegNo },
    { label: "Tax code", value: profile.taxCode },
    { label: profile.repType ? REP_LABEL[profile.repType] ?? "Representative" : "Representative", value: rep },
    { label: "Representative's contact", value: [profile.repEmail, profile.repPhone].filter(Boolean).join(" · ") },
    { label: "Head office", value: [profile.streetAddress, profile.ward, profile.province].filter(Boolean).join(", "), wide: true },
  ];
}

function DeliveryPointsCard() {
  const { addresses } = useBuyerData();
  const main = addresses[0];
  return (
    <section className="ph-card pf-section" aria-labelledby="pf-points">
      <div className="pf-section-head">
        <h2 id="pf-points">
          <MapPin size={18} /> Delivery points
        </h2>
      </div>
      <p className="ph-muted">
        {addresses.length} {addresses.length === 1 ? "point" : "points"}
        {main && ` · default ${main.label}`}. Where suppliers deliver; change them anytime.
      </p>
      <div className="pf-aside-actions">
        <Link to="/buyer/delivery-points" className="ph-btn">
          Manage delivery points <ArrowRight size={15} />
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
      return `Saved on your profile. Your verification record keeps the old details while it is ${STATUS_LABEL[profile.review.status].toLowerCase()}.`;
    }
    await buyerApi.save({ ...current, ...operating });
    await record.reload();
    return null;
  };

  return (
    <ProfilePage
      area="buyer"
      roleLabel="Buyer"
      badge={status && <p className="pf-hero-badge">Business <StatusBadge status={status} /></p>}
      identity={
        <IdentityCard
          title="Business identity"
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

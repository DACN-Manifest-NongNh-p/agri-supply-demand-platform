import { ArrowRight, MapPin, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { ProfilePage } from "@/components/profile/ProfilePage";
import { IdentityCard, StatusBadge, type IdentityRow } from "@/components/profile/IdentityCard";
import type { Profile } from "@/components/profile/profileStore";
import { supplierApi, useResource } from "@/lib/verification/api";
import { ownerCanEdit, STATUS_LABEL, SUPPLIER_TYPE_LABEL } from "@/lib/verification/labels";
import type { Area, SupplierProfile, SupplierProfileInput, SupplierType } from "@/lib/verification/types";

/** The rows a coordinator verifies, by type: a farmer by citizen ID, a business by its registration. */
function identityRows(profile: SupplierProfile | null): IdentityRow[] {
  if (!profile) return [];
  const type = profile.supplierType as SupplierType | null;
  const individual = type === "INDIVIDUAL_FARMER";
  return [
    { label: "Type", value: type ? SUPPLIER_TYPE_LABEL[type] : null },
    { label: individual ? "Full name (as on ID)" : "Legal name", value: profile.legalName },
    { label: "Legal representative", value: individual ? null : profile.representative },
    { label: individual ? "Citizen ID number" : "Representative's citizen ID", value: profile.identityDocNo },
    { label: type === "ENTERPRISE" ? "Enterprise / tax code" : "Tax code", value: profile.taxCode },
    { label: "Registration number", value: profile.businessRegNo },
    { label: "Registered address", value: profile.address, wide: true },
  ];
}

/** Production areas are verified one by one, apart from the identity (B0). */
function AreasCard({ areas, loading }: { areas: Area[]; loading: boolean }) {
  const verified = areas.filter((area) => area.review.status === "VERIFIED");
  const hectares = verified.reduce((sum, area) => sum + Number(area.totalAreaHa || 0), 0);
  return (
    <section className="ph-card pf-section" aria-labelledby="pf-areas">
      <div className="pf-section-head">
        <h2 id="pf-areas">
          <MapPin size={18} /> Production areas
        </h2>
      </div>
      <p className="ph-muted">
        {loading ? "Loading…" : `${verified.length} of ${areas.length} verified${verified.length ? ` · ${hectares.toLocaleString("en-GB")} ha` : ""}. Each area is checked on its own.`}
      </p>
      {areas.length > 0 && (
        <ul className="pf-area-list">
          {areas.map((area) => (
            <li key={area.id}>
              <Link to={`/supplier/areas/${area.id}`}>
                <span>
                  <strong>{area.areaName || area.areaCode}</strong>
                  <small>
                    {[area.province, `${Number(area.totalAreaHa).toLocaleString("en-GB")} ha`, area.puc && `PUC ${area.puc}`].filter(Boolean).join(" · ")}
                  </small>
                </span>
                <StatusBadge status={area.review.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="pf-aside-actions">
        <Link to="/supplier/areas" className="ph-btn">
          Manage areas <ArrowRight size={15} />
        </Link>
        <Link to="/supplier/areas/new" className="ph-link-btn">
          <Plus size={14} /> Register a new area
        </Link>
      </div>
    </section>
  );
}

function inputOf(profile: SupplierProfile): SupplierProfileInput {
  return {
    supplierType: (profile.supplierType as SupplierType) ?? "",
    legalName: profile.legalName ?? "",
    address: profile.address ?? "",
    contactName: profile.contactName ?? "",
    contactPhone: profile.contactPhone ?? "",
    contactEmail: profile.contactEmail ?? "",
    representative: profile.representative ?? "",
    taxCode: profile.taxCode ?? "",
    businessRegNo: profile.businessRegNo ?? "",
    identityDocNo: profile.identityDocNo ?? "",
  };
}

export default function SupplierProfilePage() {
  const record = useResource(() => supplierApi.profile(), []);
  const areas = useResource(() => supplierApi.areas(), []);
  const profile = record.data;
  const status = profile?.review.status ?? null;

  // The contact phone and email are also on the verification record; they are not checked again (non-critical).
  const saveOperating = async (draft: Profile) => {
    if (!profile?.created) return null;
    const contact = { contactName: draft.name, contactPhone: draft.phone, contactEmail: draft.email };
    const current = inputOf(profile);
    if (current.contactPhone === contact.contactPhone && current.contactEmail === contact.contactEmail) return null;
    if (!ownerCanEdit(profile.review.status)) {
      return `Saved on your profile. Your verification record keeps the old contact while it is ${STATUS_LABEL[profile.review.status].toLowerCase()}.`;
    }
    await supplierApi.save({ ...current, ...contact, contactName: current.contactName || contact.contactName });
    await record.reload();
    return null;
  };

  return (
    <ProfilePage
      area="supplier"
      roleLabel="Supplier"
      badge={status && <p className="pf-hero-badge">Identity <StatusBadge status={status} /></p>}
      identity={
        <IdentityCard
          title="Business identity"
          status={status}
          rows={identityRows(profile)}
          to="/supplier/verification"
          loading={!profile && !record.error}
          error={record.error?.message}
        />
      }
      aside={<AreasCard areas={areas.data ?? []} loading={!areas.data && !areas.error} />}
      onSaveOperating={saveOperating}
    />
  );
}

// What a supplier or buyer declared for verification, in the shape of their profile. The layouts call
// these each time the verification record is loaded, so the profile (and the card others see) follows it.
import { BUSINESS_TYPE_LABEL, SUPPLIER_TYPE_LABEL } from "@/lib/verification/labels";
import type { Area, BusinessType, BuyerProfile, SupplierProfile, SupplierType } from "@/lib/verification/types";
import { syncVerifiedDetails } from "./profileStore";

const joinAddress = (...parts: (string | null | undefined)[]) => parts.map((part) => part?.trim()).filter(Boolean).join(", ");

export function syncSupplierDetails(profile: SupplierProfile | null, areas: Area[] | null) {
  if (!profile?.created && !areas?.length) return;
  const provinces = [...new Set((areas ?? []).map((area) => area.province).filter(Boolean))];
  const products = [...new Set((areas ?? []).flatMap((area) => area.crops.map((crop) => crop.productName)))];
  const hectares = (areas ?? []).reduce((sum, area) => sum + Number(area.totalAreaHa || 0), 0);
  syncVerifiedDetails("supplier", {
    name: profile?.legalName ?? undefined,
    type: profile?.supplierType ? SUPPLIER_TYPE_LABEL[profile.supplierType as SupplierType] : undefined,
    address: profile?.address ?? undefined,
    taxId: profile?.taxCode || profile?.businessRegNo || undefined,
    phone: profile?.contactPhone ?? undefined,
    email: profile?.contactEmail ?? undefined,
    region: provinces.join(", ") || undefined,
    products: products.length ? products : undefined,
    hectares: areas?.length ? Math.round(hectares * 100) / 100 : undefined,
  });
}

export function syncBuyerDetails(profile: BuyerProfile | null) {
  if (!profile?.created) return;
  syncVerifiedDetails("buyer", {
    name: profile.businessName ?? undefined,
    type: profile.businessType ? BUSINESS_TYPE_LABEL[profile.businessType as BusinessType] : undefined,
    title: profile.repPosition ?? undefined,
    address: joinAddress(profile.streetAddress, profile.ward, profile.province) || undefined,
    region: profile.province ?? undefined,
    taxId: profile.taxCode || profile.businessRegNo || undefined,
    website: profile.website ?? undefined,
    phone: profile.businessPhone ?? undefined,
    email: profile.businessEmail ?? undefined,
    about: profile.businessDescription ?? undefined,
    volume: profile.expectedPurchaseVolume ?? undefined,
  });
}

// The signed-in user's own profile (USR-01) and what others see of a supplier or buyer (USR-02).
import { useEffect, useSyncExternalStore } from "react";
import { LOCALE } from "@/i18n";
import { apiRequest } from "@/lib/api";
import { isKeycloakAuthenticated, type AppRole } from "@/lib/keycloak";

export type PersonalProfile = {
  account: { userId: string; username: string; loginEmail: string | null; emailVerified: boolean; primaryRole: AppRole; memberSince: string | null; avatarUrl: string | null };
  /** null for coordinators and admins. */
  legal: {
    verificationStatus: string;
    verifiedAt: string | null;
    entityType: string | null;
    legalName: string | null;
    representative: string | null;
    maskedIdentityDocNo: string | null;
    taxCode: string | null;
    registeredAddress: string | null;
    verificationPath: string;
  } | null;
  operating: Record<OperatingField, string | null>;
  areasSummary: { totalAreas: number; verifiedAreas: number; totalAreaHa: number } | null;
};

export type OperatingField =
  | "firstName"
  | "lastName"
  | "phone"
  | "contactName"
  | "contactPhone"
  | "contactEmail"
  | "businessPhone"
  | "businessEmail"
  | "industry"
  | "website"
  | "expectedPurchaseVolume"
  | "businessDescription";

export type UserCard = {
  userId: string;
  role: "SUPPLIER" | "BUYER";
  displayName: string | null;
  avatarUrl: string | null;
  entityType: string | null;
  province: string | null;
  memberSince: string | null;
  identityVerified: boolean;
  staffVisibleStatus: string | null;
  verifiedAreaCount: number;
  totalAreaCount: number;
  openLotCount: number;
  openDemandCount: number;
  confirmedTradeCount: number;
  contactUnlocked: boolean;
  unlockedPhone: string | null;
};

export type PublicArea = { areaCode: string; name: string | null; ward: string | null; province: string | null; totalAreaHa: number | null; originVerified: boolean; verifiedPuc: string | null };
export type PublicLot = { lotCode: string; productName: string; productNameVi: string | null; varietyName: string; gradeName: string | null; availableQuantity: number; unit: string; availableFrom: string | null; availableTo: string | null; originVerified: boolean };
export type PublicDemand = { demandCode: string; title: string | null; productName: string; productNameVi: string | null; varietyName: string | null; quantity: number; unit: string; itemCount: number; submissionDueAt: string | null };
export type SharedTrade = { transactionCode: string; productName: string; productNameVi: string | null; quantity: number | null; unit: string | null; agreedPrice: number | null; contractStatus: string | null; confirmedAt: string | null };

export type PublicProfile = {
  card: UserCard;
  selfPreview: boolean;
  accountEnabled: boolean | null;
  verifiedAt: string | null;
  industry: string | null;
  businessDescription: string | null;
  website: string | null;
  expectedPurchaseVolume: string | null;
  /** null while contact details are closed to the viewer. */
  contact: { contactName: string | null; contactPhone: string | null; contactEmail: string | null; address: string | null; taxCode: string | null } | null;
  areas: PublicArea[];
  openLots: PublicLot[];
  openDemands: PublicDemand[];
  sharedTrades: SharedTrade[];
};

// ── My profile, shared by the page and the menu bar ─────────────────────

let mine: PersonalProfile | null = null;
let loading: Promise<PersonalProfile> | null = null;
const listeners = new Set<() => void>();

function keep(next: PersonalProfile) {
  mine = next;
  listeners.forEach((listener) => listener());
  return next;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const keepAvatar = ({ avatarUrl }: { avatarUrl: string | null }) => {
  if (mine) keep({ ...mine, account: { ...mine.account, avatarUrl } });
};

export const profileApi = {
  mine: async () => keep(await apiRequest<PersonalProfile>("api/me/profile")),
  save: async (body: Partial<Record<OperatingField, string>>) => keep(await apiRequest<PersonalProfile>("api/me/profile", "PUT", body)),
  uploadAvatar: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    keepAvatar(await apiRequest<{ avatarUrl: string }>("api/me/avatar", "POST", form));
  },
  removeAvatar: async () => keepAvatar(await apiRequest<{ avatarUrl: null }>("api/me/avatar", "DELETE")),
  publicProfile: (userId: string) => apiRequest<PublicProfile>(`api/users/${encodeURIComponent(userId)}/public-profile`),
};

/** The signed-in user's profile for the menu bar; null until it arrives. */
export function useMyProfile() {
  const profile = useSyncExternalStore(subscribe, () => mine);
  useEffect(() => {
    if (mine || loading || !isKeycloakAuthenticated()) return;
    // A failure leaves the menu with the name from the sign-in.
    loading = profileApi.mine();
    loading.catch(() => undefined).finally(() => (loading = null));
  }, []);
  return profile;
}

// ── Hover cards, kept for the visit ─────────────────────────────────────

const cards = new Map<string, UserCard>();

export const peekCard = (userId: string) => cards.get(userId) ?? null;

export async function loadCard(userId: string) {
  const kept = cards.get(userId);
  if (kept) return kept;
  const card = await apiRequest<UserCard>(`api/users/${encodeURIComponent(userId)}/card`);
  cards.set(userId, card);
  return card;
}

/** "05/11/2026"; empty when there is no date. */
export const dayText = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString(LOCALE, { day: "2-digit", month: "2-digit", year: "numeric" }) : "");

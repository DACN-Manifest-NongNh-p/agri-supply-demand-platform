// The signed-in user's profile per area (demo): who they are and the farm or company they act for.
// Kept in this browser until the backend stores profiles; every component reading it updates together.
import { useSyncExternalStore } from "react";
import { getKeycloakIdentity, getKeycloakUsername, isKeycloakAuthenticated } from "@/lib/keycloak";
import { buyer } from "@/components/screens/Buyer/data/mockBuyer";
import { t } from "@/i18n";

export type ProfileArea = "buyer" | "supplier" | "coordinator";

/** Details the owner can show to the other side of the market or keep for Farmora and the coordinator. */
export type ProfileField =
  | "contact"
  | "email"
  | "phone"
  | "address"
  | "taxId"
  | "website"
  | "volume"
  | "certifications"
  | "hectares"
  | "products"
  | "about";

export const PROFILE_FIELD_LABEL: Record<ProfileField, string> = {
  contact: t("profile.contactPersonJobTitle"),
  email: t("common.email"),
  phone: t("common.phone"),
  address: t("common.businessAddress"),
  taxId: t("profile.taxBusinessRegistrationNumber"),
  website: t("common.website"),
  volume: t("profile.typicalVolume"),
  certifications: t("common.certifications"),
  hectares: t("profile.growingArea"),
  products: t("common.products"),
  about: t("common.about"),
};

/** True = buyers and suppliers can see it; false = only you, the coordinator and Farmora see it. */
export type Visibility = Record<ProfileField, boolean>;

export const DEFAULT_VISIBILITY: Visibility = {
  contact: true,
  email: false,
  phone: false,
  address: false,
  taxId: false,
  website: true,
  volume: true,
  certifications: true,
  hectares: true,
  products: true,
  about: true,
};

export type Profile = {
  name: string;
  title: string;
  email: string;
  phone: string;
  /** Square photo as a data URL, or null for initials. */
  photo: string | null;
  org: {
    name: string;
    type: string;
    region: string;
    /** Growing area in hectares (suppliers); null until filled in. */
    hectares: number | null;
    products: string[];
    about: string;
    /** Registered business address (not a delivery point). */
    address: string;
    taxId: string;
    website: string;
    /** How much the farm sells or the company buys, in the owner's words ("about 20 t a month"). */
    volume: string;
    /** VietGAP, GlobalGAP, organic… (suppliers). */
    certifications: string[];
  };
  /** Which details the other side of the market sees. */
  visibility: Visibility;
};

// A real account starts with only what Keycloak knows (name, email); the rest is filled in on the
// profile page. The demo (nobody signed in) shows the sample farm and company.
function blank(): Profile {
  const identity = getKeycloakIdentity();
  return {
    name: identity.name || getKeycloakUsername(),
    title: "",
    email: identity.email,
    phone: identity.phone,
    photo: null,
    org: { name: "", type: "", region: "", hectares: null, products: [], about: "", address: "", taxId: "", website: "", volume: "", certifications: [] },
    visibility: { ...DEFAULT_VISIBILITY },
  };
}

function defaults(area: ProfileArea): Profile {
  if (isKeycloakAuthenticated()) return blank();
  if (area === "supplier") {
    return {
      name: "Nguyen Thi Hoa",
      title: t("profile.cooperativeManager"),
      email: "hoa@hoaphat.coop",
      phone: "0912 345 678",
      photo: null,
      org: {
        name: "Hoa Phat Dragon Fruit Cooperative",
        type: "Cooperative",
        region: "Ham Thuan Nam, Binh Thuan",
        hectares: 42,
        products: ["Dragon fruit", "Mango", "Pomelo"],
        about: t("profile.familyCooperativeGrowingVietGAPDragonFruit"),
        address: t("profile.hamlet3HamThuanNamBinh"),
        taxId: "3400 112 857",
        website: "hoaphat.coop",
        volume: t("profile.about25TMonthSeason"),
        certifications: ["VietGAP", "GlobalGAP"],
      },
      visibility: { ...DEFAULT_VISIBILITY },
    };
  }
  if (area === "coordinator") return { ...blank(), name: t("profile.demoCoordinator") };
  return {
    name: buyer.contact,
    title: buyer.role,
    email: "anh.tran@greenbasket.vn",
    phone: "0903 222 118",
    photo: null,
    org: {
      name: buyer.name,
      type: buyer.type,
      region: "District 7, Ho Chi Minh City",
      hectares: null,
      products: buyer.products,
      about: t("profile.supermarketChain24StoresHoChi"),
      address: "12 Nguyen Huu Tho, Tan Hung, District 7, Ho Chi Minh City",
      taxId: "0313 554 201",
      website: "greenbasket.vn",
      volume: "40–60 t of fruit a month",
      certifications: [],
    },
    visibility: { ...DEFAULT_VISIBILITY },
  };
}

// One saved profile per account (and one for the demo), so two accounts on this browser stay apart.
const storageKey = (area: ProfileArea) => `farmora-profile-${area}-${getKeycloakUsername() || "demo"}`;

function load(area: ProfileArea): Profile {
  const base = defaults(area);
  try {
    const saved = localStorage.getItem(storageKey(area));
    if (!saved) return base;
    const parsed = JSON.parse(saved) as Partial<Profile>;
    const merged = { ...base, ...parsed, org: { ...base.org, ...parsed.org }, visibility: { ...base.visibility, ...parsed.visibility } };
    // The person's name belongs to the account (Keycloak), not to the profile.
    if (isKeycloakAuthenticated() && base.name) merged.name = base.name;
    return merged;
  } catch {
    return base;
  }
}

const cache = new Map<ProfileArea, Profile>();
const listeners = new Set<() => void>();

function read(area: ProfileArea) {
  let profile = cache.get(area);
  if (!profile) {
    profile = load(area);
    cache.set(area, profile);
  }
  return profile;
}

export function saveProfile(area: ProfileArea, profile: Profile) {
  cache.set(area, profile);
  try {
    localStorage.setItem(storageKey(area), JSON.stringify(profile));
  } catch {
    // Too large or storage blocked: kept for this visit only.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useProfile(area: ProfileArea) {
  return useSyncExternalStore(subscribe, () => read(area));
}

/** The saved profile outside React (the party directory reads it). */
export function getProfile(area: ProfileArea) {
  return read(area);
}

export function subscribeProfiles(listener: () => void) {
  return subscribe(listener);
}

/**
 * What the user declared for verification, copied into their profile each time it is loaded from the
 * server: the verification record is the source of the business identity, so the card others see shows
 * what the coordinator checks. Empty values leave the profile as it is; details only the profile has
 * (photo, about, products, visibility) are never touched.
 */
export type VerifiedDetails = Partial<Pick<Profile, "title" | "phone" | "email">> & Partial<Omit<Profile["org"], "hectares" | "certifications">> & { hectares?: number | null };

export function syncVerifiedDetails(area: ProfileArea, details: VerifiedDetails) {
  const current = read(area);
  const has = (value: unknown) => (Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && String(value).trim() !== "");
  const pick = <T,>(value: T | undefined, fallback: T) => (has(value) ? (value as T) : fallback);
  const next: Profile = {
    ...current,
    title: pick(details.title, current.title),
    phone: pick(details.phone, current.phone),
    email: pick(details.email, current.email),
    org: {
      ...current.org,
      name: pick(details.name, current.org.name),
      type: pick(details.type, current.org.type),
      region: pick(details.region, current.org.region),
      address: pick(details.address, current.org.address),
      taxId: pick(details.taxId, current.org.taxId),
      website: pick(details.website, current.org.website),
      volume: pick(details.volume, current.org.volume),
      about: pick(details.about, current.org.about),
      products: pick(details.products, current.org.products),
      hectares: details.hectares ?? current.org.hectares,
    },
  };
  if (JSON.stringify(next) !== JSON.stringify(current)) saveProfile(area, next);
}

/** "Tran Minh Anh" → "TA"; one word gives one letter. */
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/** Shrinks a picked image to a centred square so it fits in browser storage. */
export function squarePhoto(file: File, size = 240): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const side = Math.min(image.width, image.height);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      canvas.getContext("2d")?.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(t("profile.couldNotReadImage")));
    };
    image.src = url;
  });
}

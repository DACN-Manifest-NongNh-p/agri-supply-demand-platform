// Calls to the supply management endpoints (SRD-02). Every call goes out signed in, except the catalog.
import { serverText } from "@/i18n";
import { useEffect, useState } from "react";
import { apiFetch, apiRequest, getPublic, openProtectedFile } from "@/lib/api";
import type {
  Capacity,
  Catalog,
  Lot,
  LotBasics,
  LotQuality,
  LotSummary,
  LotTerms,
  LotVersion,
  MarketFilter,
  MarketLotDetail,
  MarketPage,
  Plan,
  PlanChange,
  PlanInput,
  PublishCheck,
  QuantityEvent,
  ServerNotification,
} from "./types";

/** Blank text goes to the server as null, so "not filled in" is one value. Nested objects and arrays too. */
function clean<T>(value: T): T {
  if (typeof value === "string") return (value.trim() === "" ? null : value) as T;
  if (Array.isArray(value)) return value.map((item) => clean(item)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, key === "attributes" ? item : clean(item)])) as T;
  }
  return value;
}

const query = (params: Record<string, string | number | boolean | undefined | null>) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  });
  const text = search.toString();
  return text ? `?${text}` : "";
};

export const planApi = {
  list: (filter: { areaId?: string; season?: string; year?: number; status?: string; usable?: boolean } = {}) => apiRequest<Plan[]>(`api/supplier/plans${query(filter)}`),
  get: (id: string) => apiRequest<Plan>(`api/supplier/plans/${id}`),
  capacity: (areaId: string, from: string, to: string, excludePlanId?: string) => apiRequest<Capacity>(`api/supplier/plans/capacity${query({ areaId, from, to, excludePlanId })}`),
  create: (input: PlanInput) => apiRequest<Plan>("api/supplier/plans", "POST", clean(input)),
  update: (id: string, input: PlanInput) => apiRequest<Plan>(`api/supplier/plans/${id}`, "PUT", clean(input)),
  changes: (id: string) => apiRequest<PlanChange[]>(`api/supplier/plans/${id}/changes`),
  close: (id: string) => apiRequest<Plan>(`api/supplier/plans/${id}/close`, "POST"),
  cancel: (id: string) => apiRequest<Plan>(`api/supplier/plans/${id}/cancel`, "POST"),
};

export type LotSections = { basics?: LotBasics; quality?: LotQuality; terms?: LotTerms };
export type LotSource = { productionPlanId: string } | { quickPlan: { productionAreaId: string; varietyId: number; cultivationAreaHa: number } };

export const lotApi = {
  list: (filter: { status?: string; planId?: string } = {}) => apiRequest<LotSummary[]>(`api/supplier/lots${query(filter)}`),
  get: (id: string) => apiRequest<Lot>(`api/supplier/lots/${id}`),
  /** From a plan, or from an area and a variety: the server then makes the season plan too. */
  create: (source: LotSource, basics: LotBasics) => apiRequest<Lot>("api/supplier/lots", "POST", { ...source, basics: clean(basics) }),
  saveDraft: (id: string, sections: LotSections) => apiRequest<Lot>(`api/supplier/lots/${id}`, "PUT", clean(sections)),
  addEvidence: (id: string, evidenceType: string, file: File, description?: string) => {
    const form = new FormData();
    form.append("evidenceType", evidenceType);
    form.append("file", file);
    if (description) form.append("description", description);
    return apiRequest<Lot>(`api/supplier/lots/${id}/evidence`, "POST", form);
  },
  removeEvidence: (id: string, evidenceId: string) => apiRequest<Lot>(`api/supplier/lots/${id}/evidence/${evidenceId}`, "DELETE"),
  openEvidence: (id: string, evidenceId: string) => openProtectedFile(`api/supplier/lots/${id}/evidence/${evidenceId}/file`),
  confirmAccuracy: (id: string) => apiRequest<Lot>(`api/supplier/lots/${id}/confirm-accuracy`, "POST"),
  publishCheck: (id: string) => apiRequest<PublishCheck>(`api/supplier/lots/${id}/publish-check`),
  publish: (id: string, overPlanReason?: string) => apiRequest<Lot>(`api/supplier/lots/${id}/publish`, "POST", { overPlanReason: overPlanReason || null }),
  revise: (id: string, change: LotSections & { reason: string; confirmAccuracy?: boolean; overPlanReason?: string }) =>
    apiRequest<Lot>(`api/supplier/lots/${id}/revise`, "POST", { ...clean(change), confirmAccuracy: change.confirmAccuracy ?? null }),
  extend: (id: string, availableUntil: string, reason?: string) => apiRequest<Lot>(`api/supplier/lots/${id}/extend`, "POST", { availableUntil, reason: reason || null }),
  cancel: (id: string, reason?: string) => apiRequest<Lot>(`api/supplier/lots/${id}/cancel`, "POST", { reason: reason || null }),
  copy: (id: string) => apiRequest<Lot>(`api/supplier/lots/${id}/copy`, "POST"),
  versions: (id: string) => apiRequest<LotVersion[]>(`api/supplier/lots/${id}/versions`),
  quantityEvents: (id: string) => apiRequest<QuantityEvent[]>(`api/supplier/lots/${id}/quantity-events`),
};

export const marketApi = {
  search: (filter: MarketFilter) => apiRequest<MarketPage>(`api/market/lots${query(filter as Record<string, string | number | boolean | undefined>)}`),
  get: (lotCode: string) => apiRequest<MarketLotDetail>(`api/market/lots/${encodeURIComponent(lotCode)}`),
  openEvidence: (lotCode: string, evidenceId: string) => openProtectedFile(`api/market/lots/${encodeURIComponent(lotCode)}/evidence/${evidenceId}/file`),
  evidencePath: (lotCode: string, evidenceId: string) => `api/market/lots/${encodeURIComponent(lotCode)}/evidence/${evidenceId}/file`,
};

export const notificationApi = {
  list: async () => {
    const items = await apiRequest<ServerNotification[]>("api/notifications");
    return items.map((item) => ({ ...item, title: serverText(item.title), body: serverText(item.body) }));
  },
  read: (id: number) => apiRequest<void>(`api/notifications/${id}/read`, "POST"),
};

// ── Shared catalog ────────────────────────────────────────────────────────────

const EMPTY_CATALOG: Catalog = { units: [], varieties: [], grades: [], qualityAttributes: [], standards: [], zones: [] };
let catalogLoading: Promise<Catalog> | null = null;

/** Units, varieties, grades, quality attributes, standards and zones; loaded once per visit. */
export function useCatalog(): Catalog {
  const [catalog, setCatalog] = useState<Catalog>(EMPTY_CATALOG);
  useEffect(() => {
    catalogLoading ??= getPublic<Catalog>("api/public/catalog").catch(() => {
      catalogLoading = null;
      return EMPTY_CATALOG;
    });
    let live = true;
    void catalogLoading.then((value) => live && setCatalog(value));
    return () => {
      live = false;
    };
  }, []);
  return catalog;
}

// ── Protected images ──────────────────────────────────────────────────────────

const imageCache = new Map<string, Promise<string>>();

/** An evidence picture behind the user's token, as an object URL; one fetch per path per visit. */
export function useProtectedImage(path: string | null) {
  const [loaded, setLoaded] = useState<{ path: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!path) return;
    let live = true;
    let pending = imageCache.get(path);
    if (!pending) {
      pending = apiFetch(path)
        .then((response) => (response.ok ? response.blob() : Promise.reject(new Error(String(response.status)))))
        .then((blob) => URL.createObjectURL(blob));
      pending.catch(() => imageCache.delete(path!));
      imageCache.set(path, pending);
    }
    pending.then((value) => live && setLoaded({ path, url: value })).catch(() => live && setLoaded({ path, url: null }));
    return () => {
      live = false;
    };
  }, [path]);
  return path && loaded?.path === path ? loaded.url : null;
}

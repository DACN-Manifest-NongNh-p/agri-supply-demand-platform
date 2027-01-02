// Calls to /api/admin (ADMIN only). A product change is also applied to the site store, so the rest of
// the app shows it straight away.
import { apiJson } from "@/lib/api";
import type { AdminHomeView } from "@/lib/admin/home";
import { updateSite, type CatalogProduct } from "@/lib/site";

export const adminHome = () => apiJson<AdminHomeView>("api/admin/home");

export async function listProducts() {
  const all = await apiJson<CatalogProduct[]>("api/admin/products");
  updateSite({ products: all.filter((product) => product.active) });
  return all;
}

export async function saveProduct(product: CatalogProduct) {
  const body = { ...product, nameVi: product.nameVi || null };
  if (product.id === undefined) await apiJson<CatalogProduct>("api/admin/products", "POST", body);
  else await apiJson<CatalogProduct>(`api/admin/products/${product.id}`, "PUT", body);
  return listProducts();
}

/** A Farmora account as stored in app_user (copied from Keycloak). Sign-in times are null until the person opens the app. */
export type AppUser = {
  id: string;
  username: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  emailVerified: boolean;
  enabled: boolean;
  accountType: string | null;
  roles: string[];
  registeredAt: string | null;
  firstSeenAt: string | null;
  lastSeenAt: string | null;
  syncedAt: string | null;
};

export function listUsers() {
  return apiJson<AppUser[]>("api/admin/users");
}

/** Copies every account from Keycloak into app_user and returns the updated list. */
export function syncUsers() {
  return apiJson<{ fromKeycloak: number; syncedAt: string; users: AppUser[] }>("api/admin/users/sync", "POST");
}

const KEYCLOAK_URL = import.meta.env.VITE_KEYCLOAK_URL ?? "http://localhost:8081";
const KEYCLOAK_REALM = import.meta.env.VITE_KEYCLOAK_REALM ?? "agri-platform";

/** Keycloak's admin console for the Farmora realm (users, passwords, roles). */
export const KEYCLOAK_CONSOLE = `${KEYCLOAK_URL}/admin/${KEYCLOAK_REALM}/console/`;

/** One user's page in the Keycloak console. */
export const keycloakUserUrl = (id: string) => `${KEYCLOAK_CONSOLE}#/${KEYCLOAK_REALM}/users/${id}/settings`;

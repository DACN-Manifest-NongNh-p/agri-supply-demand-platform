import { getAccessToken } from "@/lib/keycloak";
import { serverText, t } from "@/i18n";

export const apiBaseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:8082";

let activeApiRequests = 0;

/** Number of in-flight API requests, so the assistant's settle detector waits for async data to arrive. */
export function getActiveApiRequests() {
  return activeApiRequests;
}

async function trackedFetch(input: URL | RequestInfo, init?: RequestInit) {
  activeApiRequests++;
  try {
    return await fetch(input, init);
  } finally {
    activeApiRequests = Math.max(0, activeApiRequests - 1);
  }
}

export async function apiFetch(path: string, init: RequestInit = {}) {
  const token = await getAccessToken();
  if (!token) throw new Error(t("app.signBeforeCallingApi"));

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);

  return trackedFetch(new URL(path, `${apiBaseUrl}/`), { ...init, headers });
}

/** A failed API call, with the server's explanation when it sent one (problem details "detail"). */
export class ApiError extends Error {
  readonly status: number;
  /** Field → message, from a 422 answer ("errors" of the problem details). */
  readonly fields: Record<string, string>;

  constructor(message: string, status: number, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

async function readJson<T>(response: Response): Promise<T> {
  if (response.ok) return (response.status === 204 ? undefined : await response.json()) as T;
  let detail = "";
  let fields: Record<string, string> = {};
  try {
    const body = await response.json();
    detail = body.detail ?? body.message ?? "";
    if (body.errors && typeof body.errors === "object") fields = body.errors;
  } catch {
    // No JSON body; the status says enough.
  }
  const fallback =
    response.status === 401 ? t("app.signAgainContinue") : response.status === 403 ? t("app.accountNotAllowedDo") : t("app.theServerAnswered", { status: response.status });
  const fieldTexts = Object.fromEntries(Object.entries(fields).map(([field, text]) => [field, serverText(text)]));
  throw new ApiError(serverText(detail) || fallback, response.status, fieldTexts);
}

/** GET a public endpoint (no sign-in). */
export async function getPublic<T>(path: string, signal?: AbortSignal): Promise<T> {
  return readJson<T>(await trackedFetch(new URL(path, `${apiBaseUrl}/`), { signal }));
}

/**
 * Records the signed-in user in the app database (app_user), copied from their Keycloak token.
 * Called once per page load after sign-in; a failure only means the user list is a visit behind.
 */
export async function recordSignIn() {
  try {
    await apiJson("api/me");
  } catch (error) {
    console.warn("Could not record the sign-in.", error);
  }
}

/** Signed-in JSON call: sends `body` as JSON, returns the parsed response. */
export async function apiJson<T>(
  path: string,
  method: "GET" | "POST" | "PUT" | "DELETE" = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await apiFetch(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  return readJson<T>(response);
}

/** Signed-in multipart upload (e.g. a voice recording); the browser sets the multipart boundary itself. */
export async function apiForm<T>(path: string, form: FormData, signal?: AbortSignal): Promise<T> {
  return readJson<T>(await apiFetch(path, { method: "POST", body: form, signal }));
}

/** Signed-in call with any method: a FormData body goes as multipart, anything else as JSON. */
export async function apiRequest<T>(path: string, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET", body?: unknown, signal?: AbortSignal): Promise<T> {
  const form = body instanceof FormData;
  const response = await apiFetch(path, {
    method,
    headers: body === undefined || form ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    signal,
  });
  return readJson<T>(response);
}

/** Signed-in download to show on the page. Whoever asks for it gives the address back with URL.revokeObjectURL. */
export async function fetchProtectedFile(path: string) {
  const response = await apiFetch(path);
  if (!response.ok) await readJson(response);
  return URL.createObjectURL(await response.blob());
}

/** Signed-in download, opened in a new tab (documents are served with the user's token, not a public link). */
export async function openProtectedFile(path: string) {
  const tab = window.open("", "_blank");
  try {
    const url = await fetchProtectedFile(path);
    if (tab) tab.location.href = url;
    else window.location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    tab?.close();
    throw error;
  }
}

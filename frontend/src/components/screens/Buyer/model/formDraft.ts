// A purchase form half filled in, kept in this tab while the buyer adds a warehouse on another page.
const keyOf = (path: string) => `farmora.buyer.form:${path}`;

export function keepDraft(path: string, draft: unknown) {
  try {
    sessionStorage.setItem(keyOf(path), JSON.stringify(draft));
  } catch {
    // Storage is full or blocked: the form opens empty again.
  }
}

export function dropDraft(path: string) {
  sessionStorage.removeItem(keyOf(path));
}

/** What was kept, only when the warehouse page sent the buyer back (router state `resume`). */
export function keptDraft<T>(path: string, state: unknown): T | null {
  if (!(state as { resume?: boolean } | null)?.resume) return null;
  try {
    return JSON.parse(sessionStorage.getItem(keyOf(path)) ?? "null") as T | null;
  } catch {
    return null;
  }
}

/** The warehouse just added, to be selected in the form. */
export const addedAddressId = (state: unknown) => (state as { addressId?: string } | null)?.addressId;

/** Where "Add a warehouse" leads, and the way back to the form. */
export const addWarehousePath = (path: string) => `/buyer/delivery-points?add=1&returnTo=${encodeURIComponent(path)}`;

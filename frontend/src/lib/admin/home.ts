// The administrator's home page: what the server returns, and what is counted or sorted from it.
export type DocumentKind = "GUIDE" | "FAQ" | "TERMS" | "PRIVACY";
/** publishedVersion null: never published. assistantCurrent null: never published, or the assistant could not be read. */
export type DocumentState = { id: number; kind: DocumentKind; title: string; publishedVersion: number | null; publishedAt: string | null; hasDraft: boolean; assistantCurrent: boolean | null };
export type AssistantState = "READY" | "OUTDATED" | "RUNNING" | "UNAVAILABLE";

export type AdminHomeView = {
  /** Oldest month first; month as "2026-12". */
  registrations: { month: string; suppliers: number; buyers: number }[];
  categories: { code: string; name: string; products: number; withoutGrades: number }[];
  documents: DocumentState[];
  assistant: AssistantState;
  indexedAt: string | null;
  answersEnabled: boolean;
  outdatedDocuments: number | null;
};

/** Counts on the apps: documents with a draft to publish, and documents the assistant has not read yet. */
export function adminBadges(home: AdminHomeView | null) {
  const drafts = (...kinds: DocumentKind[]) => home?.documents.filter((document) => document.hasDraft && kinds.includes(document.kind)).length ?? 0;
  return { guides: drafts("GUIDE", "FAQ"), terms: drafts("TERMS"), privacy: drafts("PRIVACY"), knowledge: home?.outdatedDocuments ?? null };
}

const urgency = (document: DocumentState) => (document.publishedVersion === null ? 0 : document.hasDraft || document.assistantCurrent === false ? 1 : 2);

/** Never published first, then those with work left, then the latest published. */
export const documentsToShow = (documents: DocumentState[], limit = 4) =>
  [...documents].sort((a, b) => urgency(a) - urgency(b) || (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "")).slice(0, limit);

/** The page where a document is edited. */
export const documentPath = ({ id, kind }: DocumentState) => (kind === "PRIVACY" ? "/admin/privacy" : `/admin/${kind === "TERMS" ? "terms" : "guides"}/${id}`);

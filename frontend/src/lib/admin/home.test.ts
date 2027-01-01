import { describe, expect, it } from "vitest";
import { adminBadges, documentPath, documentsToShow, type AdminHomeView, type DocumentState } from "./home";

const document = (id: number, over: Partial<DocumentState> = {}): DocumentState => ({ id, kind: "GUIDE", title: `D${id}`, publishedVersion: 1, publishedAt: `2026-12-0${id}`, hasDraft: false, assistantCurrent: true, ...over });
const home = (documents: DocumentState[], outdatedDocuments: number | null = 0): AdminHomeView => ({ registrations: [], categories: [], documents, assistant: "READY", indexedAt: null, answersEnabled: true, outdatedDocuments });

describe("admin home", () => {
  it("counts drafts on the app that edits them", () => {
    const documents = [document(1, { hasDraft: true }), document(2, { kind: "FAQ", hasDraft: true }), document(3, { kind: "TERMS", hasDraft: true }), document(4, { kind: "PRIVACY" })];
    expect(adminBadges(home(documents, 3))).toEqual({ guides: 2, terms: 1, privacy: 0, knowledge: 3 });
  });

  it("shows no count for the knowledge base when the assistant could not be read", () => {
    expect(adminBadges(home([], null)).knowledge).toBeNull();
    expect(adminBadges(null)).toEqual({ guides: 0, terms: 0, privacy: 0, knowledge: null });
  });

  it("puts documents never published first, then those with work left, then the newest", () => {
    const documents = [document(1), document(2), document(3, { hasDraft: true }), document(4, { publishedVersion: null, publishedAt: null, hasDraft: true }), document(5, { assistantCurrent: false })];
    expect(documentsToShow(documents).map(({ id }) => id)).toEqual([4, 5, 3, 2]);
  });

  it("links each kind to its page", () => {
    expect(documentPath(document(7, { kind: "FAQ" }))).toBe("/admin/guides/7");
    expect(documentPath(document(7, { kind: "TERMS" }))).toBe("/admin/terms/7");
    expect(documentPath(document(7, { kind: "PRIVACY" }))).toBe("/admin/privacy");
  });
});

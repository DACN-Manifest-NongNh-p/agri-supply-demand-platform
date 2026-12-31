// Form state shared by the verification forms: the documents typed in place (usePapers), the documents a
// coordinator asked for, and a draft that starts again from what the server holds (useDraft).
import { useMemo, useState } from "react";
import { fieldsOf, missingFields } from "@/lib/verification/documentFields";
import type { DecisionRecord, Doc, Review } from "@/lib/verification/types";
import { t } from "@/i18n";

/**
 * A form's draft, reset to `saved` whenever `version` changes (by default, whenever `saved` is a new value).
 * Adjusting state while rendering, as React recommends, instead of in an effect that renders twice.
 */
export function useDraft<T>(saved: T, version: unknown = saved) {
  const [draft, setDraft] = useState<T>(saved);
  const [base, setBase] = useState(version);
  if (!Object.is(base, version)) {
    setBase(version);
    setDraft(saved);
  }
  return [draft, setDraft] as const;
}

/** Values typed into a document, kept apart for each type. */
type PaperValues = Record<string, Record<string, string>>;

const usableDoc = (doc?: Doc) => !!doc && (doc.status === "PENDING" || doc.status === "ACCEPTED");

/**
 * The documents of a form, filled in place next to the details they prove and saved with the form.
 * types: the documents shown; documents: what the server holds.
 */
export function usePapers(types: string[], documents: Doc[]) {
  const latest = useMemo(() => Object.fromEntries(types.map((type) => [type, documents.filter((doc) => doc.documentType === type).at(-1)])), [types, documents]);
  const saved = useMemo<PaperValues>(() => Object.fromEntries(types.map((type) => [type, Object.fromEntries(fieldsOf(type).map((field) => [field.key, latest[type]?.details?.[field.key] ?? ""]))])), [types, latest]);
  // What the server holds changed (a save, a new decision): start again from it.
  const [values, setValues] = useDraft<PaperValues>(saved, JSON.stringify(saved));

  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const changed = types.filter((type) => JSON.stringify(values[type] ?? {}) !== JSON.stringify(saved[type] ?? {}));
  const missingOf = (type: string) => missingFields(type, values[type] ?? {});
  /** Documents still to fill: not on file and not completely typed in. */
  const incomplete = types.filter((type) => !(usableDoc(latest[type]) && !changed.includes(type)) && missingOf(type).length > 0);
  return {
    types,
    values,
    latest,
    dirty: changed.length > 0,
    changed,
    incomplete,
    missingOf,
    set: (type: string, key: string, value: string) => setValues((current) => ({ ...current, [type]: { ...current[type], [key]: value } })),
    /** Marks the empty required fields of the documents still to fill (after a submit with fields left). */
    showMissing: () => setShown(true),
    /** This document's field errors: the server's when its save failed, and the empty ones once shown. */
    errorsFor: (type: string, server: Record<string, string>) => ({
      ...(shown && incomplete.includes(type) ? Object.fromEntries(missingOf(type).map((key) => [`fields.${key}`, t("common.required")])) : {}),
      ...(failed === type ? server : {}),
    }),
    /** Sends every changed, complete document; returns the last answer, or null when one failed. */
    async save<R>(declare: (type: string, fields: Record<string, string>) => Promise<R | undefined>): Promise<R | null | undefined> {
      let last: R | undefined;
      for (const type of changed) {
        if (missingOf(type).length > 0) continue;
        setFailed(type);
        const next = await declare(type, values[type]);
        if (!next) return null;
        setFailed(null);
        last = next;
      }
      return last;
    },
  };
}

export type Papers = ReturnType<typeof usePapers>;

/** Documents a coordinator asked for in the latest request for more information. */
export function requestedDocuments(review: Review, decisions: DecisionRecord[]) {
  if (review.status !== "NEEDS_ADDITIONAL_INFORMATION") return [];
  const latest = [...decisions].sort((a, b) => a.decidedAt.localeCompare(b.decidedAt)).at(-1);
  return latest?.requestedDocumentTypes ?? [];
}

import i18next from "i18next";
import { LANGUAGES, SOURCE_LANGUAGE, type Language } from "./config";
import { language } from "./language";
import type source from "./locales/en.json";

const NAMESPACE = "translation";

type Join<Messages> = { [Key in keyof Messages & string]: Messages[Key] extends string ? Key : `${Key}.${Join<Messages[Key]>}` }[keyof Messages & string];

/** Every message id in the message files. */
export type MessageId = Join<typeof source>;
export type MessageValues = Record<string, string | number | null | undefined>;

void i18next.init({
  lng: language,
  fallbackLng: SOURCE_LANGUAGE,
  resources: {},
  interpolation: { escapeValue: false },
  initAsync: false,
});

/** Returns a message in the current language, with its placeholders filled in. */
export function t(id: MessageId, values: MessageValues = {}): string {
  return i18next.t(id, { replace: values });
}

/** Returns a message by an id built at run time, or undefined if there is none. */
export function findMessage(id: string, values: MessageValues = {}): string | undefined {
  return i18next.exists(id) ? i18next.t(id, { replace: values }) : undefined;
}

/** Returns one section of a language's messages, keyed by the last part of the id. */
export function messageSection(of: Language, section: string): Record<string, string> {
  return i18next.getResource(of, NAMESPACE, section) ?? {};
}

/** Adds messages to a language, replacing those with the same id unless told to keep them. */
export function addMessages(to: Language, messages: object, keep = false) {
  i18next.addResourceBundle(to, NAMESPACE, messages, true, !keep);
}

const loaded = new Set<Language>();

/** Loads the messages of a language, once. Labels already added from the server (addDataLabels) are kept. */
export async function loadLanguage(id: Language) {
  if (loaded.has(id)) return;
  addMessages(id, (await LANGUAGES[id].load()).default, true);
  loaded.add(id);
}

/** Loads the current and the source language. Must finish before any module that calls t() is imported. */
export async function loadMessages() {
  await Promise.all([...new Set<Language>([language, SOURCE_LANGUAGE])].map(loadLanguage));
}

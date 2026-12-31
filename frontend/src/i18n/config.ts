/** The languages of the app: how each one is named, formatted and loaded. */
export const LANGUAGES = {
  vi: { name: "Tiếng Việt", shortName: "VI", locale: "vi-VN", load: () => import("./locales/vi.json") },
  en: { name: "English", shortName: "EN", locale: "en-GB", load: () => import("./locales/en.json") },
} as const;

export type Language = keyof typeof LANGUAGES;

export const LANGUAGE_IDS = Object.keys(LANGUAGES) as Language[];

/** The language of a visitor who has not chosen one. */
export const DEFAULT_LANGUAGE: Language = import.meta.env.VITE_DEFAULT_LANGUAGE ?? "vi";

/** The language the API writes in; it also fills in for a message missing from the current language. */
export const SOURCE_LANGUAGE = "en" satisfies Language;

export const LANGUAGE_STORAGE_KEY = "farmora.language";

/** Sections of the message files that are looked up by value instead of by a message id in the code. */
export const DATA_SECTION = "data";
export const CODE_SECTION = "codes";
export const SERVER_SECTION = "server";

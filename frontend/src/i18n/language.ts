import { useSyncExternalStore } from "react";
import { DEFAULT_LANGUAGE, LANGUAGE_STORAGE_KEY, LANGUAGES, type Language } from "./config";

/** Checks that a stored value is a language of the app. */
const isLanguage = (value: string | null): value is Language => value !== null && Object.hasOwn(LANGUAGES, value);

/** Reads the visitor's saved language, or the default one. */
function readLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(saved) ? saved : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

/** The current language. */
export let language: Language = readLanguage();

/** The locale that formats dates and numbers in the current language. */
export let LOCALE: string = LANGUAGES[language].locale;

const listeners = new Set<() => void>();

/** Runs after each change of language. */
export function onLanguageChange(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** The current language in a component, which renders again when it changes. The app root uses it for the whole tree. */
export function useLanguage() {
  return useSyncExternalStore(onLanguageChange, () => language);
}

/** For setLanguage (switch.ts): makes a loaded language the current one. */
export function applyLanguage(next: Language, prepare: () => void) {
  language = next;
  LOCALE = LANGUAGES[next].locale;
  document.documentElement.lang = next;
  prepare();
  listeners.forEach((listener) => listener());
}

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

/** The current language. It stays the same until the page reloads. */
export const language: Language = readLanguage();

/** The locale that formats dates and numbers in the current language. */
export const LOCALE: string = LANGUAGES[language].locale;

/** Saves the chosen language and reloads the page in it. */
export function setLanguage(next: Language) {
  if (next === language) return;
  localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
  window.location.reload();
}

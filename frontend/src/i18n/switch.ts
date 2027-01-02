// Changes the language of the open page: nothing reloads, so the address, what was typed and the sign-in stay.
import i18next from "i18next";
import { LANGUAGE_STORAGE_KEY, type Language } from "./config";
import { applyLanguage, language } from "./language";
import { rebuildTranslated } from "./live";
import { loadLanguage } from "./messages";

/** Saves the chosen language, loads its messages and shows the page in it. */
export async function setLanguage(next: Language) {
  if (next === language) return;
  await loadLanguage(next);
  await i18next.changeLanguage(next);
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
  applyLanguage(next, rebuildTranslated);
}

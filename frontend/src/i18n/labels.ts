import { CODE_SECTION, DATA_SECTION, SOURCE_LANGUAGE, type Language } from "./config";
import { language } from "./language";
import { addMessages, findMessage } from "./messages";

/** Turns a stored value into the last part of a message id: words without accents or symbols, in camel case. */
export function toMessageKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word, index) => (index ? word[0].toUpperCase() : word[0].toLowerCase()) + word.slice(1))
    .join("");
}

/** Translates a name kept in the data, such as a crop or a province. A name without a message is returned as it is. */
export function dataLabel(name: string): string {
  return findMessage(`${DATA_SECTION}.${toMessageKey(name)}`) ?? name;
}

/** Translates a status, role or type code. A code without a message is returned in plain lower-case words. */
export function codeLabel(code: string): string {
  const words = code.toLowerCase().replaceAll("_", " ");
  return findMessage(`${CODE_SECTION}.${toMessageKey(words)}`) ?? words;
}

/** Picks a name given in several languages; without one for the current language, translates the source name. */
export function localizedName(names: Record<typeof SOURCE_LANGUAGE, string> & Partial<Record<Language, string | null>>): string {
  return names[language] || dataLabel(names[SOURCE_LANGUAGE]);
}

/** Registers translations of names in the data, given as pairs of source name and translation. */
export function addDataLabels(to: Language, labels: [name: string, translation: string][]) {
  addMessages(to, { [DATA_SECTION]: Object.fromEntries(labels.map(([name, translation]) => [toMessageKey(name), translation])) });
}

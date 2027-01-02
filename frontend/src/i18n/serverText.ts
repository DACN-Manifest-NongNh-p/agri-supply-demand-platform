import { SERVER_SECTION, SOURCE_LANGUAGE } from "./config";
import { dataLabel } from "./labels";
import { language } from "./language";
import { findMessage, messageSection } from "./messages";

type Template = { id: string; pattern: RegExp; placeholders: string[] };

const PLACEHOLDER = /\{\{(\w+)\}\}/g;

let templates: Template[] | undefined;

/** Builds the pattern that recognises a message whatever its placeholders are filled with. */
function toTemplate([key, message]: [string, string]): Template {
  const pattern = message.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(PLACEHOLDER, "(.+?)");
  return { id: `${SERVER_SECTION}.${key}`, pattern: new RegExp(`^${pattern}$`, "s"), placeholders: [...message.matchAll(PLACEHOLDER)].map((match) => match[1]) };
}

/** Returns the templates of the API's messages, those with the most fixed text first. */
function serverTemplates(): Template[] {
  templates ??= Object.entries(messageSection(SOURCE_LANGUAGE, SERVER_SECTION))
    .sort(([, a], [, b]) => fixedLength(b) - fixedLength(a))
    .map(toTemplate);
  return templates;
}

/** Counts the characters of a message outside its placeholders. */
const fixedLength = (message: string) => message.replace(PLACEHOLDER, "").length;

/** Translates a sentence written by the API, including the values inside it. An unknown sentence is returned as it is. */
export function serverText<Text extends string | null | undefined>(text: Text): Text | string {
  if (!text || language === SOURCE_LANGUAGE) return text;
  for (const { id, pattern, placeholders } of serverTemplates()) {
    const match = pattern.exec(text);
    if (match) return findMessage(id, Object.fromEntries(placeholders.map((name, index) => [name, serverText(match[index + 1])]))) ?? text;
  }
  return dataLabel(text);
}

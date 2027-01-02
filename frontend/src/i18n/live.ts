// Keeps what was translated outside a component up to date when the language changes without a reload.
import { LOCALE } from "./language";

const rebuilds: (() => void)[] = [];

/** Puts the new contents into the same array or object, so that whoever holds it sees the new texts. */
function refill(target: object, next: object) {
  if (Array.isArray(target)) {
    target.splice(0, target.length, ...(next as unknown[]));
    return;
  }
  for (const key of Object.keys(target)) if (!(key in next)) delete (target as Record<string, unknown>)[key];
  Object.defineProperties(target, Object.getOwnPropertyDescriptors(next));
}

/**
 * A table of texts declared outside a component, such as the labels of a status. Every such table must be made with
 * this: a plain constant would keep the language the page was opened in.
 */
export function translated<Table extends object>(build: () => Table): Table {
  const table = build();
  rebuilds.push(() => refill(table, build()));
  return table;
}

/** Builds every table again; they run in the order they were declared, so one made from another comes after it. */
export function rebuildTranslated() {
  rebuilds.forEach((rebuild) => rebuild());
}

/** A number or date formatter that follows the language. */
export function localeFormat<Formatter extends { format: (value: never) => string }>(build: (locale: string) => Formatter): Pick<Formatter, "format"> {
  let built: { locale: string; formatter: Formatter } | undefined;
  const format = (value: never) => {
    if (built?.locale !== LOCALE) built = { locale: LOCALE, formatter: build(LOCALE) };
    return built.formatter.format(value);
  };
  return { format: format as Formatter["format"] };
}

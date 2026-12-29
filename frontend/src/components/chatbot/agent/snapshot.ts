// What the assistant "sees": the page's interactive elements as a short numbered list, instead of
// a screenshot. Each element gets a ref number (also written to data-agent-ref) that actions use.

export type SnapshotElement = {
  ref: number;
  kind: string;
  label: string;
  value?: string;
  disabled?: boolean;
  /** Option texts of a <select>, first few only. */
  options?: string[];
  /** ARIA and form states the model needs to judge the result of an action: expanded, selected, invalid… */
  states?: string[];
  /** Help or error text tied to the field (aria-describedby, aria-errormessage, or a field's title). */
  hint?: string;
};

/**
 * Text that is not clickable but tells what the page shows: headings, label–value facts, alerts, and the
 * text of a table row or list item whose buttons follow it ("item").
 */
export type SnapshotContext = {
  /** How many elements come before it, so it is printed in page order. */
  after: number;
  kind: "heading" | "fact" | "alert" | "status" | "item";
  text: string;
  level?: number;
};

export type Snapshot = {
  url: string;
  title: string;
  elements: SnapshotElement[];
  context: SnapshotContext[];
  /** Name of the modal dialog that is open; only its contents are listed then. */
  dialog?: string;
};

const INTERACTIVE = [
  "a[href]",
  "button",
  "input:not([type=hidden])",
  "select",
  "textarea",
  "summary",
  "[role=button]",
  "[role=link]",
  "[role=tab]",
  "[role=menuitem]",
  "[role=menuitemcheckbox]",
  "[role=menuitemradio]",
  "[role=option]",
  "[role=checkbox]",
  "[role=radio]",
  "[role=switch]",
  "[role=slider]",
  "[role=spinbutton]",
  "[data-agent]",
].join(",");

/** Live regions: messages the page shows after an action (errors, saved, counts). */
const REGIONS = "[role=alert],[role=status],[aria-live]:not([aria-live=off])";
/** Headings say which section an element is in; dt/dd pairs carry summaries such as a form's draft. */
const CONTEXT = `h1,h2,h3,dt,${REGIONS}`;

/** The widget's own UI is never part of the page the assistant works on. */
const OWN_UI = ".cw-panel, .cw-bubble, .cw-cursor, .cw-highlight, .cw-badges";

/**
 * A record in a table or a list. Its buttons often say only "Edit" or "Resolve", so the record's own text
 * is listed before them; that is how the agent tells one row from the next.
 */
const RECORD = "tr, li, article, [role=row], [role=listitem], [role=article]";
/** Lists that are menus, tabs or a widget's options, not records. */
const NOT_RECORDS = "nav, header, [role=navigation], [role=menu], [role=menubar], [role=listbox], [role=tablist], [role=toolbar], [role=tree]";

const MAX_ELEMENTS = 200;
// The auctions page alone has more than 80 headings and facts; the page text is cut at 8000 characters anyway.
const MAX_CONTEXT = 200;
const MAX_LABEL = 60;
const MAX_TEXT = 140;
const MAX_RECORD = 240;
/** More controls than this make it a form or a section, not one record. */
const MAX_RECORD_CONTROLS = 12;

let refs = new Map<number, HTMLElement>();

export function elementForRef(ref: number): HTMLElement | null {
  const element = refs.get(ref);
  return element?.isConnected ? element : null;
}

type CheckVisibility = (options?: { checkOpacity?: boolean; checkVisibilityCSS?: boolean }) => boolean;

function isVisible(element: Element) {
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  // A closed <details> shows only its summary. Chrome still gives the rest a size, so without this the
  // agent saw (and could click) buttons the user cannot see, such as "Reopen" under "Reopen submissions".
  const closed = element.closest("details:not([open])");
  if (closed && !Array.from(closed.children).some((child) => child.tagName === "SUMMARY" && child.contains(element))) return false;
  const style = getComputedStyle(element);
  // An unset opacity reads as "" in some engines; only an explicit 0 hides.
  if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity || 1) === 0) return false;
  // Hidden by an ancestor too (content-visibility, opacity), where the browser can tell.
  const check = (element as Element & { checkVisibility?: CheckVisibility }).checkVisibility;
  return typeof check !== "function" || check.call(element, { checkOpacity: true, checkVisibilityCSS: true });
}

/** happy-dom leaves `display` empty where it has no default; a browser never does. */
function isInline(element: Element) {
  const display = getComputedStyle(element).display;
  return display === "inline" || display === "";
}

function blockOf(element: Element, stop: Element) {
  for (let current: Element | null = element; current && current !== stop; current = current.parentElement) {
    if (!isInline(current)) return current;
  }
  return stop;
}

/**
 * The text an element shows outside the controls inside it, whose names are listed on their own lines.
 * Text in different blocks is joined with `joiner`, so the lines of a card or the parts of a label stay apart.
 */
function textAround(container: Element, joiner = " · ") {
  const parts: string[] = [];
  let lastBlock: Element | null = null;
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
    const parent = node.parentElement;
    if (!text || !parent) continue;
    const control = parent.closest(INTERACTIVE);
    if (control && control !== container && container.contains(control)) continue;
    if (parent.closest("[aria-hidden=true]") || !isVisible(parent)) continue;
    const block = blockOf(parent, container);
    if (block === lastBlock) parts[parts.length - 1] += ` ${text}`;
    else parts.push(text);
    lastBlock = block;
  }
  return parts.join(joiner);
}

/** Custom checkboxes and radios often hide the input and show its label instead; the label counts. */
function isShown(element: HTMLElement) {
  if (isVisible(element)) return true;
  return element instanceof HTMLInputElement && Array.from(element.labels ?? []).some((label) => isVisible(label));
}

function clip(text: string, max = MAX_LABEL) {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

function textOfIds(ids: string | null) {
  return (ids ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");
}

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const isField = (element: Element): element is Field =>
  element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement;

/**
 * The words of a field's label, without the controls inside the label: a <select>'s options are not its
 * name. A label whose first control is something else (the profile's Public / Private switch sits before
 * the input) belongs to that control, but the label around the field still names it.
 */
function fieldLabel(field: Field) {
  const labels = field.labels?.length
    ? Array.from(field.labels)
    : [field.closest("label")].filter((label): label is HTMLLabelElement => label !== null);
  return labels.map((label) => textAround(label, " ")).join(" ");
}

// Same order a screen reader would use: explicit names first, visible text last.
export function labelOf(element: HTMLElement) {
  return clip(
    element.getAttribute("aria-label") ||
      textOfIds(element.getAttribute("aria-labelledby")) ||
      element.dataset.agent ||
      (isField(element) ? fieldLabel(element) : "") ||
      element.getAttribute("placeholder") ||
      element.innerText ||
      element.getAttribute("title") ||
      element.getAttribute("name") ||
      "",
  );
}

function headerNames(table: HTMLTableElement) {
  const row = table.tHead?.querySelector("tr");
  return row ? Array.from(row.children).map((cell) => clip(cell.textContent ?? "", 30)) : [];
}

/** A table row as "Column: value" pairs; any other record as its lines of text. */
function recordText(record: HTMLElement, headers: Map<HTMLTableElement, string[]>) {
  if (!(record instanceof HTMLTableRowElement)) return textAround(record);
  const table = record.closest("table");
  const names = table ? (headers.get(table) ?? headerNames(table)) : [];
  if (table) headers.set(table, names);
  return Array.from(record.children)
    .map((cell, index) => {
      const text = clip(textAround(cell, " "));
      if (!text) return "";
      const head = names[index];
      // A cell holding a button or link is named by that control, not by its column.
      return head && !cell.querySelector(INTERACTIVE) && head.toLowerCase() !== text.toLowerCase() ? `${head}: ${text}` : text;
    })
    .filter(Boolean)
    .join(" · ");
}

/** The table row or list item an element belongs to, if it is a record and not a menu or a header row. */
function recordOf(element: HTMLElement, root: ParentNode) {
  const record = element.parentElement?.closest<HTMLElement>(RECORD);
  if (!record || record.closest(NOT_RECORDS) || record.closest("thead")) return null;
  if (root instanceof Element && !root.contains(record)) return null;
  return record;
}

/** One line for a record, or null when it adds nothing to what its own headings and controls say. */
function recordLine(record: HTMLElement, headers: Map<HTMLTableElement, string[]>) {
  // A card with its own heading or label–value lines is described by those already.
  if (record.querySelector("h1, h2, h3, dt")) return null;
  const controls = Array.from(record.querySelectorAll<HTMLElement>(INTERACTIVE)).filter(isShown);
  if (controls.length > MAX_RECORD_CONTROLS) return null;
  const text = recordText(record, headers);
  if (!text) return null;
  // "Full name" before a button already named "Full name: Public" says nothing new.
  const names = controls.map(labelOf).join(" ").toLowerCase();
  return names.includes(text.toLowerCase()) ? null : clip(text, MAX_RECORD);
}

function kindOf(element: HTMLElement) {
  if (element.dataset.date !== undefined) return "input:date"; // ui/DateField
  const role = element.getAttribute("role");
  if (role) return role;
  const tag = element.tagName.toLowerCase();
  if (tag === "a") return "link";
  if (tag === "input") return `input:${(element as HTMLInputElement).type}`;
  return tag;
}

function statesOf(element: HTMLElement) {
  const states: string[] = [];
  const aria = (name: string) => element.getAttribute(name);
  if (aria("aria-expanded") !== null) states.push(aria("aria-expanded") === "true" ? "expanded" : "collapsed");
  if (aria("aria-selected") === "true") states.push("selected");
  if (aria("aria-pressed") === "true") states.push("pressed");
  if (aria("aria-current") && aria("aria-current") !== "false") states.push("current");
  if (aria("aria-invalid") === "true" || element.dataset.invalid) states.push("invalid");
  if ((element as HTMLInputElement).required || aria("aria-required") === "true") states.push("required");
  if ((element as HTMLInputElement).readOnly || aria("aria-readonly") === "true") states.push("read-only");
  return states;
}

/** React Aria dialogs: always modal here, but the library leaves out aria-modal on purpose. */
const ARIA_DIALOG = "[role=dialog][data-rac]";

function isModal(element: HTMLElement) {
  if (element.getAttribute("aria-modal") === "true" || element.matches(ARIA_DIALOG)) return true;
  try {
    return element.matches(":modal");
  } catch {
    return false; // engines without :modal
  }
}

/** The open modal dialog on top, if any: the page behind it cannot be used. */
function modalOnTop() {
  const modals = Array.from(document.querySelectorAll<HTMLElement>(`dialog[open], [aria-modal=true], ${ARIA_DIALOG}`)).filter(
    (element) => !element.closest(OWN_UI) && isVisible(element) && isModal(element),
  );
  return modals.at(-1);
}

function dialogName(dialog: HTMLElement) {
  return clip(
    dialog.getAttribute("aria-label") ||
      textOfIds(dialog.getAttribute("aria-labelledby")) ||
      dialog.querySelector("h1, h2, h3")?.textContent ||
      "",
  );
}

function contextOf(node: HTMLElement): Omit<SnapshotContext, "after"> | null {
  const tag = node.tagName.toLowerCase();
  if (tag === "h1" || tag === "h2" || tag === "h3") {
    const text = clip(node.textContent ?? "", MAX_TEXT);
    return text ? { kind: "heading", level: Number(tag[1]), text } : null;
  }
  if (tag === "dt") {
    let value = node.nextElementSibling;
    while (value && !value.matches("dd, dt")) value = value.nextElementSibling;
    const term = clip(node.textContent ?? "", MAX_LABEL);
    const detail = value?.matches("dd") ? clip(value.textContent ?? "", MAX_TEXT) : "";
    return term ? { kind: "fact", text: `${term}: ${detail || "—"}` } : null;
  }
  // A region inside another region is read as part of the outer one.
  if (node.parentElement?.closest(REGIONS)) return null;
  const text = clip(node.textContent ?? "", MAX_TEXT);
  return text ? { kind: node.getAttribute("role") === "alert" ? "alert" : "status", text } : null;
}

export function takeSnapshot(): Snapshot {
  document.querySelectorAll("[data-agent-ref]").forEach((element) => element.removeAttribute("data-agent-ref"));
  refs = new Map();

  const dialog = modalOnTop();
  const root: ParentNode = dialog ?? document;
  const elements: SnapshotElement[] = [];
  const context: SnapshotContext[] = [];
  const described = new Set<HTMLElement>();
  const headers = new Map<HTMLTableElement, string[]>();

  for (const node of root.querySelectorAll<HTMLElement>(`${INTERACTIVE},${CONTEXT}`)) {
    if (node.closest(OWN_UI)) continue;

    if (!node.matches(INTERACTIVE)) {
      // Text inside a button or link is already its label.
      if (context.length >= MAX_CONTEXT || node.closest(INTERACTIVE) || !isVisible(node)) continue;
      const line = contextOf(node);
      if (line) context.push({ ...line, after: elements.length });
      continue;
    }

    if (node.parentElement?.closest("[data-date]")) continue; // the parts of a ui/DateField
    if (elements.length >= MAX_ELEMENTS) continue;
    if (!isShown(node)) continue;
    // A button inside a link (or similar) is one target, not two.
    if (node.parentElement?.closest(INTERACTIVE) && !node.matches("input, select, textarea")) continue;

    // The first control of a table row or list item brings the record's text, printed just before it.
    const record = recordOf(node, root);
    if (record && !described.has(record)) {
      described.add(record);
      const text = context.length < MAX_CONTEXT ? recordLine(record, headers) : null;
      if (text) context.push({ kind: "item", text, after: elements.length });
    }

    const ref = elements.length + 1;
    const item: SnapshotElement = { ref, kind: kindOf(node), label: labelOf(node) };
    if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) {
      if (node instanceof HTMLInputElement && (node.type === "checkbox" || node.type === "radio")) item.value = node.checked ? "checked" : "unchecked";
      else if (node.type !== "password" && node.value) item.value = clip(node.value);
    }
    if (node.dataset.date) item.value = node.dataset.date;
    if (node instanceof HTMLSelectElement) {
      item.value = clip(node.selectedOptions[0]?.text ?? "");
      item.options = Array.from(node.options)
        .slice(0, 12)
        .map((option) => clip(option.text));
    }
    const checked = node.getAttribute("aria-checked");
    if (item.value === undefined && checked) item.value = checked === "true" ? "checked" : checked === "mixed" ? "mixed" : "unchecked";
    if ((node as HTMLButtonElement).disabled || node.getAttribute("aria-disabled") === "true") item.disabled = true;
    const states = statesOf(node);
    if (states.length) item.states = states;
    // A field's tooltip says how to fill it in, e.g. that a product is added with Enter.
    const tip = isField(node) && node.title && node.title !== item.label ? node.title : "";
    const hint = clip(textOfIds(node.getAttribute("aria-errormessage")) || textOfIds(node.getAttribute("aria-describedby")) || tip, MAX_TEXT);
    if (hint) item.hint = hint;

    node.setAttribute("data-agent-ref", String(ref));
    refs.set(ref, node);
    elements.push(item);
  }

  return {
    url: location.pathname + location.search,
    title: document.title,
    elements,
    context,
    dialog: dialog ? dialogName(dialog) || "dialog" : undefined,
  };
}

function formatElement(element: SnapshotElement) {
  let line = `[${element.ref}] ${element.kind} "${element.label}"`;
  if (element.value) line += ` = "${element.value}"`;
  if (element.options) line += ` options: ${element.options.join(" | ")}`;
  const states = [...(element.disabled ? ["disabled"] : []), ...(element.states ?? [])];
  if (states.length) line += ` (${states.join(", ")})`;
  if (element.hint) line += ` hint: "${element.hint}"`;
  return line;
}

function formatContext(line: SnapshotContext) {
  if (line.kind === "heading") return `${"#".repeat(line.level ?? 2)} ${line.text}`;
  if (line.kind === "fact") return `  ${line.text}`;
  if (line.kind === "item") return `- ${line.text}`;
  return `${line.kind.toUpperCase()}: ${line.text}`;
}

/**
 * The form sent to the model, in page order: `[12] button "New batch"` for what can be acted on, and
 * plain lines for what the page says (`## Draft`, `  Product: —`, `ALERT: …`, and `- …` for the table row
 * or list item whose controls come next).
 */
export function formatSnapshot(snapshot: Snapshot) {
  const lines = [`Page: ${snapshot.url}`];
  if (snapshot.dialog) lines.push(`Dialog open: "${snapshot.dialog}" (only its contents are listed; close it to use the page)`);
  const context = snapshot.context ?? [];
  let next = 0;
  for (const element of snapshot.elements) {
    while (next < context.length && context[next].after < element.ref) lines.push(formatContext(context[next++]));
    lines.push(formatElement(element));
  }
  while (next < context.length) lines.push(formatContext(context[next++]));
  return lines.join("\n");
}

/** Finds an element by its visible name: exact match first, then the first that contains it. */
export function findByLabel(snapshot: Snapshot, text: string): SnapshotElement | undefined {
  const wanted = text.trim().toLowerCase();
  return (
    snapshot.elements.find((element) => element.label.toLowerCase() === wanted) ??
    snapshot.elements.find((element) => element.label.toLowerCase().includes(wanted))
  );
}

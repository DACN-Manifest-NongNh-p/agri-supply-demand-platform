// Snapshot Engine v2 — What the assistant "sees": a structured, token-efficient semantic view of the live DOM.
// Separates each interactive control's action element from its visible anchor element (so hidden inputs and
// React Aria DateFields never send the virtual pointer to (0, 0)), understands Farmora's custom UI building
// blocks (<Field>, <DateField>, <Combobox>, <DataTable onRowClick>, <AreaTopBar>, <SideDrawer>, and Radix
// primitives), keeps stable fingerprints across React re-renders within an action batch, and prioritises
// <main> content ahead of navigation chrome so long forms never lose their bottom controls.
import { leftForUser } from "./safety";

export type SnapshotElement = {
  ref: number;
  kind: string;
  label: string;
  value?: string;
  disabled?: boolean;
  /** Option texts of a <select>, first few only. */
  options?: string[];
  /** ARIA, form, viewport and safety states: expanded, selected, invalid, required, commit, offscreen… */
  states?: string[];
  /** Help or error text tied to the field (Field error/hint, DateField error, aria-describedby, tooltip). */
  hint?: string;
  /** Section where the element lives, used to place navigation chrome after main content. */
  region?: "main" | "nav";
};

/**
 * Text that is not clickable but tells what the page shows: headings, label–value facts, alerts, step
 * progress tracks, read-only table rows, and the text of a table row or list item whose controls follow it.
 */
export type SnapshotContext = {
  /** How many elements come before it within its region, so it is printed in page order. */
  after: number;
  kind: "heading" | "fact" | "alert" | "status" | "item";
  text: string;
  level?: number;
  region?: "main" | "nav";
};

export type ScrollMetrics = {
  top: number;
  bottom: number;
  total: number;
};

export type Snapshot = {
  url: string;
  title: string;
  elements: SnapshotElement[];
  context: SnapshotContext[];
  /** Name of the modal dialog or side drawer that is open; only its contents are listed then. */
  dialog?: string;
  /** Scroll range when the page or active dialog overflows vertically. */
  scroll?: ScrollMetrics;
};

export type RefEntry = {
  ref: number;
  kind: string;
  label: string;
  /** Element that receives DOM mutations/clicks (e.g. hidden <input> or <div data-date>). */
  actionEl: HTMLElement;
  /** Visible element with non-zero geometry that the virtual pointer glides to and highlights. */
  anchorEl: HTMLElement;
  /** Structural key ("kind|name|label|heading") used to re-bind after mid-batch React re-renders. */
  fingerprint: string;
  /** Non-null if this control commits/mutates state and should be handed over to the user. */
  commitLabel: string | null;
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
  "[role=combobox]",
  "[role=menuitem]",
  "[role=menuitemcheckbox]",
  "[role=menuitemradio]",
  "[role=option]",
  "[role=checkbox]",
  "[role=radio]",
  "[role=switch]",
  "[role=slider]",
  "[role=spinbutton]",
  "[data-slot=select-trigger]",
  "[data-agent]",
].join(",");

/** Clickable DataTable rows (`onRowClick`) that act as interactive targets without inner buttons. */
const CLICKABLE_ROW = "tr.is-clickable, tbody tr[tabindex='0'], [role=row][tabindex='0']";
/** Read-only table body rows and progress tracks that carry essential context even without buttons. */
const EXTRA_CONTEXT = "tbody tr, ol.vf-track";

/** Live regions: messages the page shows after an action (errors, saved, counts). */
const REGIONS = "[role=alert],[role=status],[aria-live]:not([aria-live=off])";
/** Headings say which section an element is in; dt/dd pairs carry summaries such as a form's draft. */
const CONTEXT = `h1,h2,h3,dt,${REGIONS},${EXTRA_CONTEXT}`;

/** The widget's own UI is never part of the page the assistant works on. */
const OWN_UI = ".cw-panel, .cw-bubble, .cw-cursor, .cw-highlight, .cw-badges, .cw-caption";

/** Noise inside a <Field> label wrapper that belongs to hint/error/required metadata, not the field's name. */
const FIELD_NOISE =
  ".bf-hint, .bf-error, .df-error, .bf-req, [role=alert], [role=status], [data-slot=field-error], [data-slot=field-description]";

/**
 * A record in a table or a list. Its buttons often say only "Edit" or "Resolve", so the record's own text
 * is listed before them; that is how the agent tells one row from the next.
 */
const RECORD = "tr, li, article, [role=row], [role=listitem], [role=article]";
/** Lists that are menus, tabs or a widget's options, not records. */
const NOT_RECORDS = "nav, header, [role=navigation], [role=menu], [role=menubar], [role=listbox], [role=tablist], [role=toolbar], [role=tree]";
/** Top-level navigation chrome, placed after <main> when a page has <main> so forms never get truncated. */
const NAV_CHROME = "header.ws-header, header.nav-header, aside.co-sidebar, aside.ad-sidebar, nav.ws-pill";

const MAX_ELEMENTS = 220;
const MAX_CONTEXT = 220;
const MAX_READONLY_ROWS_PER_TABLE = 12;
const MAX_LABEL = 60;
const MAX_TEXT = 140;
const MAX_RECORD = 240;
/** More controls than this make it a form or a section, not one record. */
const MAX_RECORD_CONTROLS = 12;
/** Character budget matching the AI service's MAX_PAGE_CHARS (8000), trimming navigation before main content. */
const CHAR_BUDGET = 7800;

let entries = new Map<number, RefEntry>();

type CheckVisibility = (options?: { checkOpacity?: boolean; checkVisibilityCSS?: boolean }) => boolean;

export function isElementVisible(element: Element): boolean {
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  // A closed <details> shows only its summary.
  const closed = element.closest("details:not([open])");
  if (closed && !Array.from(closed.children).some((child) => child.tagName === "SUMMARY" && child.contains(element))) return false;
  const style = getComputedStyle(element);
  if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity || 1) === 0) return false;
  const check = (element as Element & { checkVisibility?: CheckVisibility }).checkVisibility;
  return typeof check !== "function" || check.call(element, { checkOpacity: true, checkVisibilityCSS: true });
}

/** Custom checkboxes and radios often hide the input and show its label instead; the label counts. */
function isShown(element: HTMLElement): boolean {
  if (isElementVisible(element)) return true;
  return element instanceof HTMLInputElement && Array.from(element.labels ?? []).some((label) => isElementVisible(label));
}

/** Resolves the visible box an action should glide the pointer to and outline. */
export function resolveVisualAnchor(element: HTMLElement): HTMLElement {
  if (element.dataset.date !== undefined) {
    const box = element.querySelector<HTMLElement>(".df-box");
    if (box && isElementVisible(box)) return box;
  }
  if (isElementVisible(element)) return element;
  if (element instanceof HTMLInputElement) {
    const visibleLabel = Array.from(element.labels ?? []).find((label) => isElementVisible(label));
    if (visibleLabel) return visibleLabel;
  }
  const wrapper = element.closest<HTMLElement>("label, .bf-field, .ph-field, [role=checkbox], [role=radio], [role=switch]");
  return wrapper && isElementVisible(wrapper) ? wrapper : element;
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
 * Optional `ignoreSelector` strips field errors/hints/asterisks when extracting a field's pure label.
 */
function textAround(container: Element, joiner = " · ", ignoreSelector?: string) {
  const parts: string[] = [];
  let lastBlock: Element | null = null;
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
    const parent = node.parentElement;
    if (!text || !parent) continue;
    if (ignoreSelector && parent.closest(ignoreSelector)) continue;
    const control = parent.closest(INTERACTIVE);
    if (control && control !== container && container.contains(control)) continue;
    if (parent.closest("[aria-hidden=true]") || !isElementVisible(parent)) continue;
    const block = blockOf(parent, container);
    if (block === lastBlock) parts[parts.length - 1] += ` ${text}`;
    else parts.push(text);
    lastBlock = block;
  }
  return parts.join(joiner);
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

type NativeField = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const isNativeField = (element: Element): element is NativeField =>
  element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement;

/** True for any form control that can derive its label from an enclosing <Field> / <label> / <fieldset>. */
function isFormControl(element: HTMLElement): boolean {
  if (isNativeField(element)) return true;
  const role = element.getAttribute("role");
  return (
    role === "combobox" ||
    role === "switch" ||
    role === "slider" ||
    role === "spinbutton" ||
    element.dataset.slot === "select-trigger" ||
    element.dataset.date !== undefined
  );
}

/**
 * Words of a control's enclosing label or <Field>, stripping nested controls, hints, errors and required `*`.
 */
function fieldLabel(control: HTMLElement): string {
  if (isNativeField(control) && control.labels?.length) {
    return Array.from(control.labels)
      .map((label) => textAround(label, " ", FIELD_NOISE))
      .join(" ");
  }
  const wrappingLabel = control.closest("label");
  if (wrappingLabel) return textAround(wrappingLabel, " ", FIELD_NOISE);

  const fieldWrapper = control.closest(".bf-field, .ph-field, [data-slot=field]");
  if (fieldWrapper) {
    const legendOrLabel = fieldWrapper.querySelector("legend, label, [data-slot=label]");
    if (legendOrLabel) return textAround(legendOrLabel, " ", FIELD_NOISE);
  }
  return "";
}

// Same order a screen reader would use: explicit names first, enclosing field label next, visible text last.
export function labelOf(element: HTMLElement): string {
  if (isClickableRow(element)) {
    const table = element.closest("table");
    const headers = table ? new Map([[table, headerNames(table)]]) : new Map<HTMLTableElement, string[]>();
    return clip(recordText(element, headers), MAX_TEXT);
  }
  return clip(
    element.getAttribute("aria-label") ||
      textOfIds(element.getAttribute("aria-labelledby")) ||
      element.dataset.agent ||
      (isFormControl(element) ? fieldLabel(element) : "") ||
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

function isClickableRow(element: Element): boolean {
  return element instanceof HTMLElement && element.matches(CLICKABLE_ROW) && !element.closest("thead") && !element.closest(NOT_RECORDS);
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
  if (record.querySelector("h1, h2, h3, dt")) return null;
  const controls = Array.from(record.querySelectorAll<HTMLElement>(INTERACTIVE)).filter(isShown);
  if (controls.length > MAX_RECORD_CONTROLS) return null;
  const text = recordText(record, headers);
  if (!text) return null;
  const names = controls.map(labelOf).join(" ").toLowerCase();
  return names.includes(text.toLowerCase()) ? null : clip(text, MAX_RECORD);
}

function kindOf(element: HTMLElement) {
  if (isClickableRow(element)) return "row";
  if (element.dataset.date !== undefined) return "input:date"; // ui/DateField
  if (element.dataset.slot === "select-trigger") return "combobox"; // sample-ui Radix Select
  const role = element.getAttribute("role");
  if (role) return role;
  const tag = element.tagName.toLowerCase();
  if (tag === "a") return "link";
  if (tag === "input") return `input:${(element as HTMLInputElement).type}`;
  return tag;
}

/** Reads wrapper-level <Field> / <DateField> required, error and hint metadata, claiming inline alert nodes. */
function wrapperMeta(element: HTMLElement, claimedAlerts: Set<Element>): { required: boolean; invalid: boolean; hint: string } {
  const wrapper =
    element.dataset.date !== undefined
      ? element
      : element.closest<HTMLElement>(".bf-field, .ph-field, [data-slot=field]");
  if (!wrapper) return { required: false, invalid: false, hint: "" };

  // Only bind wrapper metadata to the primary form control inside that wrapper (not auxiliary buttons like "Public").
  const primary =
    element.dataset.date !== undefined
      ? element
      : wrapper.querySelector<HTMLElement>("input, select, textarea, [role=combobox], [role=switch], [data-slot=select-trigger], [data-date]");
  if (primary && primary !== element) return { required: false, invalid: false, hint: "" };

  const required = wrapper.querySelector(".bf-req") !== null;
  const errorNode = wrapper.querySelector<HTMLElement>(".bf-error, .df-error, [data-slot=field-error]");
  const errorText = errorNode && isElementVisible(errorNode) ? (errorNode.textContent ?? "").replace(/\s+/g, " ").trim() : "";
  if (errorNode && errorText) {
    claimedAlerts.add(errorNode);
    return { required, invalid: true, hint: errorText };
  }
  const hintNode = wrapper.querySelector<HTMLElement>(".bf-hint, [data-slot=field-description]");
  const hintText = hintNode && isElementVisible(hintNode) ? (hintNode.textContent ?? "").replace(/\s+/g, " ").trim() : "";
  return { required, invalid: false, hint: hintText };
}

function statesOf(element: HTMLElement, meta: { required: boolean; invalid: boolean }, commitLabel: string | null) {
  const states: string[] = [];
  const aria = (name: string) => element.getAttribute(name);
  if (aria("aria-expanded") !== null) states.push(aria("aria-expanded") === "true" ? "expanded" : "collapsed");
  if (aria("aria-selected") === "true" || (isClickableRow(element) && element.classList.contains("is-selected"))) {
    states.push("selected");
  }
  if (aria("aria-pressed") === "true") states.push("pressed");
  if (aria("aria-current") && aria("aria-current") !== "false") states.push("current");
  if (aria("aria-invalid") === "true" || Boolean(element.dataset.invalid) || meta.invalid) states.push("invalid");
  if ((element as HTMLInputElement).required || aria("aria-required") === "true" || meta.required) states.push("required");
  if ((element as HTMLInputElement).readOnly || aria("aria-readonly") === "true") states.push("read-only");
  if (commitLabel) states.push("commit");

  // Off-screen indicator when running in a real viewport with vertical overflow.
  if (window.innerHeight > 0) {
    const anchor = resolveVisualAnchor(element);
    const rect = anchor.getBoundingClientRect();
    if (rect.height > 0 && (rect.bottom < 0 || rect.top > window.innerHeight)) {
      states.push("offscreen");
    }
  }
  return states;
}

/** React Aria dialogs: always modal here, but the library leaves out aria-modal on purpose. */
const ARIA_DIALOG = "[role=dialog][data-rac], [data-slot=dialog-content], [data-slot=sheet-content]";

function isModal(element: HTMLElement) {
  if (element.getAttribute("aria-modal") === "true" || element.matches(ARIA_DIALOG)) return true;
  try {
    return element.matches(":modal");
  } catch {
    return false;
  }
}

/** The open modal dialog or side drawer on top, if any: the page behind it cannot be used. */
export function modalOnTop(): HTMLElement | undefined {
  const modals = Array.from(document.querySelectorAll<HTMLElement>(`dialog[open], [aria-modal=true], ${ARIA_DIALOG}`)).filter(
    (element) => !element.closest(OWN_UI) && isElementVisible(element) && isModal(element),
  );
  return modals.at(-1);
}

function dialogName(dialog: HTMLElement) {
  return clip(
    dialog.getAttribute("aria-label") ||
      textOfIds(dialog.getAttribute("aria-labelledby")) ||
      dialog.querySelector("h1, h2, h3, [slot=title]")?.textContent ||
      "",
  );
}

function progressTrackText(track: HTMLElement): string {
  const steps = Array.from(track.children)
    .map((li) => {
      const label = clip(li.textContent ?? "", 40);
      if (!label) return "";
      if (li.classList.contains("is-current")) return `${label} (current)`;
      if (li.classList.contains("is-done")) return `${label} (done)`;
      if (li.classList.contains("is-stopped")) return `${label} (action needed)`;
      return label;
    })
    .filter(Boolean);
  return steps.length ? `Progress: ${steps.join(" → ")}` : "";
}

function fingerprintOf(kind: string, label: string, element: HTMLElement, section: string): string {
  const key = element.getAttribute("name") || element.id || element.getAttribute("href") || "";
  return `${kind}|${key}|${label.toLowerCase()}|${section.toLowerCase()}`;
}

function scrollMetricsOf(root: HTMLElement | Document): ScrollMetrics | undefined {
  const scroller =
    root instanceof HTMLElement
      ? root.querySelector<HTMLElement>(".dg-drawer-body") ?? root
      : (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
  if (!scroller) return undefined;
  const viewH = root instanceof HTMLElement ? scroller.clientHeight : window.innerHeight || scroller.clientHeight;
  const total = scroller.scrollHeight;
  if (viewH <= 0 || total <= viewH + 24) return undefined;
  const top = Math.round(scroller.scrollTop);
  return { top, bottom: Math.min(total, Math.round(top + viewH)), total: Math.round(total) };
}

/** Extracts the current display value of a non-input combobox trigger (<button role="combobox"> or Radix Select). */
function buttonComboboxValue(node: HTMLElement, itemLabel: string): string | undefined {
  if (node instanceof HTMLInputElement || node instanceof HTMLSelectElement || node instanceof HTMLTextAreaElement) return undefined;
  if (node.getAttribute("role") !== "combobox" && node.dataset.slot !== "select-trigger") return undefined;
  const valueSpan = node.querySelector<HTMLElement>(".fm-combo-value, [data-slot=select-value]");
  if (valueSpan) {
    if (valueSpan.classList.contains("is-empty") || valueSpan.hasAttribute("data-placeholder")) return "";
    return clip(valueSpan.textContent ?? "");
  }
  const raw = clip(node.innerText || node.textContent || "");
  if (!raw || raw === itemLabel || /^choose|^chọn|^select/i.test(raw)) return undefined;
  return raw;
}

export function takeSnapshot(): Snapshot {
  document.querySelectorAll("[data-agent-ref]").forEach((element) => element.removeAttribute("data-agent-ref"));
  entries = new Map();

  const dialog = modalOnTop();
  const root: ParentNode = dialog ?? document;
  const hasMain = !dialog && document.querySelector("main") !== null;

  const elements: SnapshotElement[] = [];
  const context: SnapshotContext[] = [];
  const described = new Set<HTMLElement>();
  const claimedAlerts = new Set<Element>();
  const readonlyTableCounts = new Map<HTMLTableElement, number>();
  const headers = new Map<HTMLTableElement, string[]>();

  const selector = `${INTERACTIVE},${CLICKABLE_ROW},${CONTEXT}`;
  const allNodes = Array.from(root.querySelectorAll<HTMLElement>(selector)).filter((node) => !node.closest(OWN_UI));

  // Pre-claim inline field error alerts so they attach to their field's `hint` instead of duplicating as standalone ALERT lines.
  for (const node of allNodes) {
    if (node.matches(INTERACTIVE) && isShown(node)) {
      wrapperMeta(node, claimedAlerts);
    }
  }

  // When a page has <main> (all Farmora workspaces), scan main/page content before topbar/sidebar navigation
  // so [1]..[N] start directly on the user's active screen and long forms are never cut off by header links.
  const orderedNodes: { node: HTMLElement; region: "main" | "nav" }[] = hasMain
    ? [
        ...allNodes.filter((node) => !node.closest(NAV_CHROME)).map((node) => ({ node, region: "main" as const })),
        ...allNodes.filter((node) => Boolean(node.closest(NAV_CHROME))).map((node) => ({ node, region: "nav" as const })),
      ]
    : allNodes.map((node) => ({ node, region: "main" as const }));

  let currentHeading = "";
  const countInRegion = { main: 0, nav: 0 };

  for (const { node, region } of orderedNodes) {
    const isRowTarget = isClickableRow(node);
    const isControl = isRowTarget || node.matches(INTERACTIVE);

    if (!isControl) {
      if (context.length >= MAX_CONTEXT || node.closest(INTERACTIVE) || !isElementVisible(node)) continue;
      if (claimedAlerts.has(node)) continue;

      if (node.matches("ol.vf-track")) {
        const track = progressTrackText(node);
        if (track) context.push({ kind: "fact", text: track, after: countInRegion[region], region });
        continue;
      }

      if (node instanceof HTMLTableRowElement) {
        // Read-only table rows (no interactive controls inside, not clickable, not skeleton/empty/nav).
        if (
          described.has(node) ||
          node.closest("thead") ||
          node.closest(NOT_RECORDS) ||
          node.classList.contains("dg-skeleton") ||
          node.querySelector(".dg-empty") ||
          isClickableRow(node)
        ) {
          continue;
        }
        const controls = Array.from(node.querySelectorAll<HTMLElement>(INTERACTIVE)).filter(isShown);
        if (controls.length > 0) continue; // Handled when its first interactive control is visited.
        const table = node.closest("table");
        if (table) {
          const seen = readonlyTableCounts.get(table) ?? 0;
          if (seen >= MAX_READONLY_ROWS_PER_TABLE) continue;
          readonlyTableCounts.set(table, seen + 1);
        }
        const text = recordText(node, headers);
        if (text) {
          described.add(node);
          context.push({ kind: "item", text: clip(text, MAX_RECORD), after: countInRegion[region], region });
        }
        continue;
      }

      const line = contextOf(node, claimedAlerts);
      if (line) {
        if (line.kind === "heading") currentHeading = line.text;
        context.push({ ...line, after: countInRegion[region], region });
      }
      continue;
    }

    if (!isRowTarget && node.parentElement?.closest("[data-date]")) continue; // Internal segments/buttons of ui/DateField
    if (elements.length >= MAX_ELEMENTS) continue;
    if (!isShown(node)) continue;
    // A button inside a link (or similar) is one target, not two — but a clickable <tr> does NOT swallow buttons inside its cells.
    if (!isRowTarget && node.parentElement?.closest(INTERACTIVE) && !node.matches("input, select, textarea")) continue;

    if (isRowTarget) {
      described.add(node);
    } else {
      // The first control of a non-clickable table row or list item brings the record's text, printed just before it.
      const record = recordOf(node, root);
      if (record && !described.has(record)) {
        described.add(record);
        const text = context.length < MAX_CONTEXT ? recordLine(record, headers) : null;
        if (text) context.push({ kind: "item", text, after: countInRegion[region], region });
      }
    }

    const ref = elements.length + 1;
    const kind = kindOf(node);
    const label = labelOf(node);
    const item: SnapshotElement = { ref, kind, label, region };

    if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) {
      if (node instanceof HTMLInputElement && (node.type === "checkbox" || node.type === "radio")) {
        item.value = node.checked ? "checked" : "unchecked";
      } else if (node.type !== "password" && node.value) {
        item.value = clip(node.value);
      }
    }
    if (node.dataset.date) item.value = node.dataset.date;
    if (node instanceof HTMLSelectElement) {
      item.value = clip(node.selectedOptions[0]?.text ?? "");
      item.options = Array.from(node.options)
        .slice(0, 12)
        .map((option) => clip(option.text));
    }
    const comboVal = buttonComboboxValue(node, label);
    if (item.value === undefined && comboVal !== undefined) item.value = comboVal;

    const checked = node.getAttribute("aria-checked");
    if (item.value === undefined && checked) {
      item.value = checked === "true" ? "checked" : checked === "mixed" ? "mixed" : "unchecked";
    }
    if ((node as HTMLButtonElement).disabled || node.getAttribute("aria-disabled") === "true") item.disabled = true;

    const meta = wrapperMeta(node, claimedAlerts);
    const commitLabel = isRowTarget ? null : leftForUser(node);
    const states = statesOf(node, meta, commitLabel);
    if (states.length) item.states = states;

    const tip = isNativeField(node) && node.title && node.title !== item.label ? node.title : "";
    const hint = clip(
      textOfIds(node.getAttribute("aria-errormessage")) ||
        meta.hint ||
        textOfIds(node.getAttribute("aria-describedby")) ||
        tip,
      MAX_TEXT,
    );
    if (hint) item.hint = hint;

    const anchorEl = resolveVisualAnchor(node);
    const fingerprint = fingerprintOf(kind, label, node, currentHeading);

    node.setAttribute("data-agent-ref", String(ref));
    entries.set(ref, {
      ref,
      kind,
      label,
      actionEl: node,
      anchorEl,
      fingerprint,
      commitLabel,
    });
    elements.push(item);
    countInRegion[region]++;
  }

  return {
    url: location.pathname + location.search,
    title: document.title,
    elements,
    context,
    dialog: dialog ? dialogName(dialog) || "dialog" : undefined,
    scroll: scrollMetricsOf(dialog ?? document),
  };
}

function contextOf(node: HTMLElement, claimedAlerts: Set<Element>): Omit<SnapshotContext, "after"> | null {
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
  if (node.parentElement?.closest(REGIONS)) return null;
  if (claimedAlerts.has(node)) return null;
  const text = clip(node.textContent ?? "", MAX_TEXT);
  return text ? { kind: node.getAttribute("role") === "alert" ? "alert" : "status", text } : null;
}

/** Attempts to re-bind a RefEntry whose DOM node was replaced by a minor React re-render mid-batch. */
function recoverEntry(entry: RefEntry): RefEntry | null {
  const root: ParentNode = modalOnTop() ?? document;
  const candidates = Array.from(root.querySelectorAll<HTMLElement>(`${INTERACTIVE},${CLICKABLE_ROW}`)).filter(
    (node) => !node.closest(OWN_UI) && isShown(node),
  );
  let currentHeading = "";
  const matches: HTMLElement[] = [];
  for (const node of candidates) {
    const prevHeading = findNearestHeading(node);
    if (prevHeading) currentHeading = prevHeading;
    const fp = fingerprintOf(kindOf(node), labelOf(node), node, currentHeading);
    if (fp === entry.fingerprint) matches.push(node);
  }
  const found =
    matches.length === 1
      ? matches[0]
      : candidates.find((node) => kindOf(node) === entry.kind && labelOf(node) === entry.label);
  if (!found) return null;

  entry.actionEl = found;
  entry.anchorEl = resolveVisualAnchor(found);
  entry.commitLabel = isClickableRow(found) ? null : leftForUser(found);
  found.setAttribute("data-agent-ref", String(entry.ref));
  return entry;
}

function findNearestHeading(element: HTMLElement): string {
  let cur: Element | null = element;
  while (cur && cur !== document.body) {
    let prev = cur.previousElementSibling;
    while (prev) {
      if (prev.matches("h1, h2, h3")) return clip(prev.textContent ?? "", MAX_TEXT);
      const inner = prev.querySelector("h1, h2, h3");
      if (inner) return clip(inner.textContent ?? "", MAX_TEXT);
      prev = prev.previousElementSibling;
    }
    cur = cur.parentElement;
  }
  return "";
}

/** Full RefEntry lookup, with automatic fingerprint recovery when React re-mounted the element mid-batch. */
export function entryForRef(ref: number): RefEntry | null {
  const entry = entries.get(ref);
  if (!entry) return null;
  if (entry.actionEl.isConnected) {
    if (!entry.anchorEl.isConnected) entry.anchorEl = resolveVisualAnchor(entry.actionEl);
    return entry;
  }
  return recoverEntry(entry);
}

export function elementForRef(ref: number): HTMLElement | null {
  return entryForRef(ref)?.actionEl ?? null;
}

export function anchorForRef(ref: number): HTMLElement | null {
  return entryForRef(ref)?.anchorEl ?? null;
}

function formatElement(element: SnapshotElement) {
  let line = `[${element.ref}] ${element.kind} "${element.label}"`;
  if (element.value !== undefined && element.value !== "") line += ` = "${element.value}"`;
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

function formatRegion(elements: SnapshotElement[], context: SnapshotContext[]): string[] {
  const lines: string[] = [];
  let next = 0;
  let seenInRegion = 0;
  for (const element of elements) {
    while (next < context.length && context[next].after <= seenInRegion) {
      lines.push(formatContext(context[next++]));
    }
    lines.push(formatElement(element));
    seenInRegion++;
  }
  while (next < context.length) lines.push(formatContext(context[next++]));
  return lines;
}

/**
 * The form sent to the model: main content first (headings, facts, alerts, rows, controls), followed by
 * navigation chrome when present, trimmed cleanly from the navigation tail first if near CHAR_BUDGET.
 */
export function formatSnapshot(snapshot: Snapshot): string {
  const header = snapshot.scroll
    ? `Page: ${snapshot.url} (scroll ${snapshot.scroll.top}..${snapshot.scroll.bottom} of ${snapshot.scroll.total}px)`
    : `Page: ${snapshot.url}`;
  const headLines = [header];
  if (snapshot.dialog) {
    headLines.push(`Dialog open: "${snapshot.dialog}" (only its contents are listed; close it to use the page)`);
  }

  const allContext = snapshot.context ?? [];
  const hasRegions =
    snapshot.elements.some((el) => el.region === "nav") || allContext.some((ctx) => ctx.region === "nav");

  if (!hasRegions) {
    return [...headLines, ...formatRegion(snapshot.elements, allContext)].join("\n");
  }

  const mainElements = snapshot.elements.filter((el) => (el.region ?? "main") === "main");
  const mainContext = allContext.filter((ctx) => (ctx.region ?? "main") === "main");
  const navElements = snapshot.elements.filter((el) => el.region === "nav");
  const navContext = allContext.filter((ctx) => ctx.region === "nav");

  const mainLines = [...headLines, ...formatRegion(mainElements, mainContext)];
  const navLines = navElements.length || navContext.length ? ["## Navigation", ...formatRegion(navElements, navContext)] : [];

  const full = [...mainLines, ...navLines].join("\n");
  if (full.length <= CHAR_BUDGET || navLines.length === 0) return full;

  // Trim navigation chrome first so main page forms and buttons stay intact.
  const mainOnly = mainLines.join("\n");
  if (mainOnly.length >= CHAR_BUDGET) return mainOnly;
  const kept = [...mainLines];
  let len = mainOnly.length;
  for (const line of navLines) {
    if (len + 1 + line.length > CHAR_BUDGET) break;
    kept.push(line);
    len += 1 + line.length;
  }
  return kept.join("\n");
}

/** Finds an element by its visible name: exact match first, then the first that contains it. */
export function findByLabel(snapshot: Snapshot, text: string): SnapshotElement | undefined {
  const wanted = text.trim().toLowerCase();
  return (
    snapshot.elements.find((element) => element.label.toLowerCase() === wanted) ??
    snapshot.elements.find((element) => element.label.toLowerCase().includes(wanted))
  );
}

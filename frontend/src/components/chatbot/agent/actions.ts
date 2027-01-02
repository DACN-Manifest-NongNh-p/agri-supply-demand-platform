// Action Executor v2 — Carries out page actions with human-like visual choreography and React 19 fidelity.
// Supports native controls as well as Farmora's React Aria <DateField>, dual-mode <Combobox>, Radix Select,
// <DataTable onRowClick>, <AreaHeader> section-panel navigation, nested scroll containers (<SideDrawer>, modals),
// idempotent checkbox/switch toggling, keyboard shortcuts, and API/debounce-aware page settling.
// Crucially, `runAction` does NOT overwrite snapshot refs mid-batch (except on explicit `read_page`).
import { getActiveApiRequests } from "@/lib/api";
import {
  anchorForRef,
  elementForRef,
  isElementVisible,
  labelOf,
  modalOnTop,
  resolveVisualAnchor,
  takeSnapshot,
  type Snapshot,
} from "./snapshot";
import {
  announce,
  getAgentSpeed,
  hideCaption,
  moveTo,
  pulse,
  showCursor,
  sleep,
  stickyTopInset,
  type AgentSpeed,
} from "./cursor";
import { t } from "@/i18n";

export type AllowedKey = "Enter" | "Escape" | "Tab" | "ArrowDown" | "ArrowUp";

/** `caption` is what the bubble says before the action; without one a plain description is shown. */
export type AgentAction =
  | { type: "navigate"; path: string; caption?: string }
  | { type: "click"; ref: number; caption?: string }
  | { type: "type"; ref: number; text: string; pressEnter?: boolean; caption?: string }
  | { type: "select"; ref: number; option: string; caption?: string }
  | { type: "set_checked"; ref: number; checked: boolean; caption?: string }
  | { type: "press_key"; key: AllowedKey; ref?: number; caption?: string }
  | { type: "scroll"; direction: "up" | "down" | "top" | "bottom"; ref?: number }
  | { type: "handover"; ref: number; caption?: string }
  | { type: "read_page" };

/** Default caption duration in normal (1x) speed. */
export const CAPTION_MS = 650;

export type ActionContext = {
  navigate: (path: string) => void;
  signal: AbortSignal;
  /** Overrides caption wait duration (0 acts immediately). */
  captionMs?: number;
  /** Overrides the user's speed mode for this run. */
  speed?: AgentSpeed;
};

export type ExecutedActionResult = {
  /** One line for the chat log, e.g. `Clicked [4] "Orders"`. */
  summary: string;
  /** Populated on `read_page` so `commands.ts` can print it without mutating refs during normal batches. */
  snapshot?: Snapshot;
};

function target(ref: number): { actionEl: HTMLElement; anchorEl: HTMLElement } {
  const actionEl = elementForRef(ref);
  if (!actionEl) throw new Error(`Element [${ref}] is no longer on the page. Read the page again.`);
  const anchorEl = anchorForRef(ref) ?? resolveVisualAnchor(actionEl);
  return { actionEl, anchorEl };
}

function nameOf(element: HTMLElement) {
  return labelOf(element);
}

function describe(ref: number, element: HTMLElement) {
  return `[${ref}] "${nameOf(element)}"`;
}

const OWN_UI = ".cw-panel, .cw-bubble, .cw-cursor, .cw-highlight, .cw-badges, .cw-caption";

/** Accent-insensitive normalization matching Combobox.tsx (`đ` -> `d`, strip diacritics). */
function plainText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Visible link on screen leading to `path`. */
function linkTo(path: string): HTMLAnchorElement | null {
  const wanted = new URL(path, location.origin);
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]")).filter((link) => {
    if (link.closest(OWN_UI)) return false;
    const rect = link.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && link.origin === location.origin;
  });
  return (
    links.find((link) => link.pathname === wanted.pathname && link.search === wanted.search) ??
    links.find((link) => link.pathname === wanted.pathname) ??
    null
  );
}

/** Section button of the menu bar (`AreaHeader.tsx`) whose panel contains `path`. */
function megaMenuGroupTo(path: string): HTMLButtonElement | null {
  const wanted = new URL(path, location.origin).pathname;
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("button[data-nav-targets]")).filter((btn) => {
    if (btn.closest(OWN_UI)) return false;
    const rect = btn.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
  return (
    buttons.find((btn) => {
      const targets = (btn.dataset.navTargets ?? "").split(/\s+/).filter(Boolean);
      return targets.some((t) => t.split("?")[0] === wanted);
    }) ?? null
  );
}

/** Nearest scrollable ancestor (e.g. SideDrawer `.dg-drawer-body` or modal) or document scrolling element. */
export function findScrollContainer(element?: HTMLElement | null): HTMLElement {
  for (let cur: HTMLElement | null = element?.parentElement ?? null; cur && cur !== document.body; cur = cur.parentElement) {
    const style = getComputedStyle(cur);
    if (/(auto|scroll|overlay)/.test(style.overflowY) && cur.scrollHeight > cur.clientHeight + 8) {
      return cur;
    }
  }
  const activeModal = modalOnTop();
  if (activeModal) {
    const modalBody = activeModal.querySelector<HTMLElement>(".dg-drawer-body");
    if (modalBody && modalBody.scrollHeight > modalBody.clientHeight + 8) return modalBody;
    if (activeModal.scrollHeight > activeModal.clientHeight + 8) return activeModal;
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

function stickyBottomInset(): number {
  // A save bar, and on a phone the menu at the bottom of the screen.
  const viewH = window.innerHeight || 768;
  let inset = 16;
  for (const bar of document.querySelectorAll<HTMLElement>(".lg-savebar, [data-bottom-menu]")) {
    const rect = bar.getBoundingClientRect();
    if (rect.height > 0 && rect.bottom >= viewH - 8) inset = Math.max(inset, Math.ceil(rect.height + 16));
  }
  return inset;
}

/** Waits until a scroll container stops moving (via `scrollend` or two stable animation frames). */
async function waitForScrollStop(scroller: HTMLElement | Window, signal: AbortSignal, maxMs = 420) {
  const readTop = () => (scroller instanceof Window ? window.scrollY : scroller.scrollTop);
  const start = performance.now();
  let last = readTop();
  let stable = 0;
  while (performance.now() - start < maxMs) {
    await sleep(35, signal);
    const now = readTop();
    if (Math.abs(now - last) < 1) {
      stable++;
      if (stable >= 2) return;
    } else {
      stable = 0;
      last = now;
    }
  }
}

async function bringIntoView(element: HTMLElement, signal: AbortSignal, speed: AgentSpeed) {
  const anchor = resolveVisualAnchor(element);
  const rect = anchor.getBoundingClientRect();
  const viewH = window.innerHeight || 768;
  const topSafe = stickyTopInset();
  const bottomSafe = Math.max(topSafe + 40, viewH - stickyBottomInset());

  if (rect.top >= topSafe && rect.bottom <= bottomSafe) return;

  const scroller = findScrollContainer(anchor);
  const isDocScroller = scroller === document.scrollingElement || scroller === document.documentElement || scroller === document.body;
  const behavior: ScrollBehavior = speed === "instant" ? "auto" : "smooth";

  if (isDocScroller && scroller.scrollHeight > viewH) {
    const desiredTop = window.scrollY + rect.top - (topSafe + (bottomSafe - topSafe) / 2 - rect.height / 2);
    window.scrollTo({ top: Math.max(0, desiredTop), behavior });
    if (behavior === "smooth") await waitForScrollStop(window, signal);
  } else if (!isDocScroller && scroller.scrollHeight > scroller.clientHeight) {
    const sRect = scroller.getBoundingClientRect();
    const desiredTop = scroller.scrollTop + (rect.top - sRect.top) - scroller.clientHeight / 2 + rect.height / 2;
    scroller.scrollTo({ top: Math.max(0, desiredTop), behavior });
    if (behavior === "smooth") await waitForScrollStop(scroller, signal);
  } else {
    anchor.scrollIntoView({ block: "center", behavior });
    if (behavior === "smooth") await sleep(180, signal);
  }
}

/**
 * Resolves once DOM mutations AND in-flight API calls have settled.
 * Waits an extra debounce window when an async combobox (such as AddressSearch) was just typed into.
 */
export function waitForSettle(signal: AbortSignal, options: { quietMs?: number; minWaitMs?: number; maxMs?: number } = {}) {
  const quietMs = options.quietMs ?? 200;
  const minWaitMs = options.minWaitMs ?? 0;
  const maxMs = options.maxMs ?? 2600;
  const startedAt = performance.now();

  return new Promise<void>((resolve, reject) => {
    let quietTimer = 0;
    const maxTimer = window.setTimeout(done, maxMs);

    const scheduleCheck = () => {
      window.clearTimeout(quietTimer);
      const elapsed = performance.now() - startedAt;
      const remainingMin = Math.max(0, minWaitMs - elapsed);
      quietTimer = window.setTimeout(() => {
        if (getActiveApiRequests() > 0 && performance.now() - startedAt < maxMs - 80) {
          scheduleCheck();
          return;
        }
        done();
      }, Math.max(quietMs, remainingMin));
    };

    const observer = new MutationObserver((mutations) => {
      const pageChanged = mutations.some((mutation) => {
        const node = mutation.target instanceof Element ? mutation.target : mutation.target.parentElement;
        return !node?.closest(OWN_UI);
      });
      if (pageChanged) scheduleCheck();
    });

    observer.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
    signal.addEventListener("abort", () => finish(() => reject(new DOMException("Stopped", "AbortError"))), { once: true });
    scheduleCheck();

    function finish(then: () => void) {
      observer.disconnect();
      window.clearTimeout(quietTimer);
      window.clearTimeout(maxTimer);
      then();
    }
    function done() {
      finish(resolve);
    }
  });
}

// React keeps its own copy of an input's value; setting .value directly is ignored on the next
// render. Going through the native setter and firing "input" makes onChange see the new text.
function setNativeValue(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const prototype = Object.getPrototypeOf(element) as object;
  const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (setter) setter.call(element, value);
  else element.value = value;
}

function clickLike(element: HTMLElement) {
  const options = { bubbles: true, cancelable: true, view: window };
  element.dispatchEvent(new PointerEvent("pointerover", options));
  element.dispatchEvent(new MouseEvent("mouseenter", { ...options, bubbles: false }));
  element.dispatchEvent(new PointerEvent("pointerdown", options));
  element.dispatchEvent(new MouseEvent("mousedown", options));
  element.focus({ preventScroll: true });
  element.dispatchEvent(new PointerEvent("pointerup", options));
  element.dispatchEvent(new MouseEvent("mouseup", options));
  element.click();
}

function dispatchKey(element: HTMLElement, key: AllowedKey) {
  const init: KeyboardEventInit = { key, code: key, bubbles: true, cancelable: true };
  const notCancelled = element.dispatchEvent(new KeyboardEvent("keydown", init));
  element.dispatchEvent(new KeyboardEvent("keyup", init));
  if (key === "Enter" && notCancelled && element instanceof HTMLTableRowElement) {
    element.click();
  }
}

const pad = (value: number) => String(value).padStart(2, "0");

/** Year first: 2026-12-25, also 2026/12/25. */
const ISO_DATE = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/;
/** Day first, as dates are written in Vietnam: 25/12/2026, 25-12-2026, 25.12.2026. */
const DAY_FIRST = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/;

function isoDate(text: string) {
  const iso = text.match(ISO_DATE);
  const dayFirst = iso ? null : text.match(DAY_FIRST);
  if (!iso && !dayFirst) return null;
  const [year, month, day] = iso ? [iso[1], iso[2], iso[3]].map(Number) : [dayFirst![3], dayFirst![2], dayFirst![1]].map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** 14:30, 9:05, 14h30, 14h, 14 giờ 30, 2:30 PM, 2 giờ chiều → 24-hour HH:MM. */
function isoTime(text: string) {
  const match = text.toLowerCase().match(/(\d{1,2})\s*(:|giờ|h|g)?\s*(\d{2})?(?:\s*(?::\d{2}|phút))?\s*(am|pm|sáng|chiều|tối)?/u);
  if (!match) return null;
  const [, hourText, separator, minuteText, period] = match;
  if (!separator && (minuteText || !period)) return null;
  let hour = Number(hourText);
  const minute = Number(minuteText ?? 0);
  if ((period === "am" || period === "sáng") && hour === 12) hour = 0;
  if ((period === "pm" || period === "chiều" || period === "tối") && hour < 12) hour += 12;
  if (hour > 23 || minute > 59) return null;
  return `${pad(hour)}:${pad(minute)}`;
}

/** A date and a time in any order and either form above → YYYY-MM-DDTHH:MM. */
function isoDateTime(text: string) {
  const date = isoDate(text);
  if (!date) return null;
  const rest = text.replace(text.match(ISO_DATE) ? ISO_DATE : DAY_FIRST, " ").replace(/(^|\s)T(?=\d)/i, " ");
  const time = isoTime(rest);
  return time ? `${date}T${time}` : null;
}

/**
 * 3.000, 3,000 and 3 000 are three thousand (Vietnamese thousands dot), 2,5 and 2.5 are two and a half;
 * a unit around the number (kg, ₫) is dropped.
 */
function plainNumber(text: string) {
  const match = text.trim().match(/^[^\d-]*?(-?\d[\d.,\s\u00a0\u202f]*)[^\d]*$/u);
  if (!match) return null;
  let number = match[1].trim();
  if (/\s/u.test(number)) {
    if (!/^-?\d{1,3}(?:[\s\u00a0\u202f]\d{3})+$/u.test(number)) return null;
    number = number.replace(/[\s\u00a0\u202f]/gu, "");
  }
  const dot = number.lastIndexOf(".");
  const comma = number.lastIndexOf(",");
  if (dot >= 0 && comma >= 0) {
    const [thousands, decimal] = dot > comma ? [",", "."] : [".", ","];
    return number.split(thousands).join("").replace(decimal, ".");
  }
  const separator = dot >= 0 ? "." : comma >= 0 ? "," : null;
  if (!separator) return number;
  if (new RegExp(`^-?\\d{1,3}(?:\\${separator}\\d{3})+$`).test(number)) return number.split(separator).join("");
  return number.split(separator).length === 2 ? number.replace(separator, ".") : null;
}

/** The text an input of this type needs: dates and times as the browser stores them, numbers without thousands dots. */
export function fieldText(type: string, text: string) {
  const converted =
    type === "date"
      ? isoDate(text)
      : type === "time"
        ? isoTime(text)
        : type === "datetime-local"
          ? isoDateTime(text)
          : type === "number"
            ? plainNumber(text)
            : null;
  return converted ?? text;
}

const WHOLE_VALUE = new Set(["date", "time", "datetime-local", "month", "week"]);

const FORMATS: Record<string, string> = {
  date: "YYYY-MM-DD, e.g. 2026-12-25",
  time: "HH:MM in 24-hour time, e.g. 14:30",
  "datetime-local": "YYYY-MM-DDTHH:MM, e.g. 2026-12-25T14:30",
  month: "YYYY-MM, e.g. 2026-12",
  number: "a number in digits, e.g. 3000",
};

/**
 * Types `text` into native inputs, textareas, OR React Aria `<DateField>` wrappers (`[data-date]`),
 * returning what the field then holds; throws if the field rejects the input.
 */
export async function typeInto(
  element: HTMLElement,
  text: string,
  signal: AbortSignal,
  options: { speed?: AgentSpeed; pressEnter?: boolean } = {},
): Promise<string> {
  // React Aria DateField (<div class="df" data-date="..."> containing <input type="date" hidden />)
  if (element.dataset.date !== undefined && !(element instanceof HTMLInputElement)) {
    const hiddenInput = element.querySelector<HTMLInputElement>('input[type="date"]');
    if (!hiddenInput) throw new Error("Date field has no editable input.");
    const value = text.trim() === "" ? "" : fieldText("date", text);
    if (value !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new Error(`The field did not take "${text}": type it as ${FORMATS.date}.`);
    }
    setNativeValue(hiddenInput, value);
    hiddenInput.dispatchEvent(new Event("input", { bubbles: true }));
    hiddenInput.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(0, signal);
    return element.dataset.date ?? hiddenInput.value;
  }

  if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) {
    throw new Error("That element is not a text field.");
  }
  const type = element instanceof HTMLInputElement ? element.type : "textarea";
  if (type === "file") {
    throw new Error("That is a file picker: only the user can choose the file. Ask them to choose it.");
  }

  const speed = options.speed ?? "normal";
  const value = fieldText(type, text);
  element.focus({ preventScroll: true });

  if (WHOLE_VALUE.has(type) || speed !== "normal" || value.length === 0) {
    setNativeValue(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  } else {
    setNativeValue(element, "");
    element.dispatchEvent(new Event("input", { bubbles: true }));
    const delay = Math.min(35, 550 / Math.max(value.length, 1));
    for (let index = 1; index <= value.length; index++) {
      setNativeValue(element, value.slice(0, index));
      element.dispatchEvent(new Event("input", { bubbles: true }));
      await sleep(delay, signal);
    }
  }
  element.dispatchEvent(new Event("change", { bubbles: true }));

  if (options.pressEnter) {
    dispatchKey(element, "Enter");
  }

  // Trigger blur validation on regular inputs, but keep combobox popups open so suggestions stay visible.
  const isCombo = element.getAttribute("role") === "combobox";
  if (!isCombo && !options.pressEnter) {
    element.dispatchEvent(new FocusEvent("blur", { bubbles: false }));
    element.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
  }

  await sleep(0, signal);
  if (value && element.isConnected && !element.value) {
    const format = FORMATS[type];
    throw new Error(`The field did not take "${text}"${format ? `: type it as ${format}` : ""}.`);
  }
  return element.value;
}

function findListboxFor(trigger: HTMLElement): HTMLElement | null {
  const controlsId = trigger.getAttribute("aria-controls");
  if (controlsId) {
    const byId = document.getElementById(controlsId);
    if (byId && isElementVisible(byId)) return byId;
  }
  const local = trigger.closest(".fm-combo, .vf-search")?.querySelector<HTMLElement>("[role=listbox]");
  if (local && isElementVisible(local)) return local;
  const all = Array.from(document.querySelectorAll<HTMLElement>("[role=listbox]")).filter(
    (box) => !box.closest(OWN_UI) && isElementVisible(box),
  );
  return all.at(-1) ?? null;
}

/**
 * Unified 1-step dropdown selection for native `<select>`, Farmora `<Combobox>` (both button & searchable
 * input modes), `<AddressSearch>`, and Radix/shadcn Select triggers.
 */
async function selectOption(element: HTMLElement, option: string, signal: AbortSignal, speed: AgentSpeed): Promise<string> {
  const wantedPlain = plainText(option);

  if (element instanceof HTMLSelectElement) {
    const match =
      Array.from(element.options).find(
        (item) => plainText(item.text) === wantedPlain || item.value.toLowerCase() === option.trim().toLowerCase(),
      ) ?? Array.from(element.options).find((item) => plainText(item.text).includes(wantedPlain));
    if (!match) throw new Error(`No option "${option}" in that dropdown.`);
    setNativeValue(element, match.value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    return match.text.trim();
  }

  if (element.getAttribute("role") === "combobox" || element.dataset.slot === "select-trigger") {
    if (element.getAttribute("aria-expanded") !== "true") {
      clickLike(element);
      await sleep(30, signal);
    }

    // If it's a searchable input combobox, filter by typing when options aren't matching yet or async suggestions are needed.
    if (element instanceof HTMLInputElement) {
      const box = findListboxFor(element);
      const isAsync = element.getAttribute("aria-autocomplete") === "list";
      if (!box || isAsync) {
        setNativeValue(element, option);
        element.dispatchEvent(new Event("input", { bubbles: true }));
        await waitForSettle(signal, { quietMs: 80, minWaitMs: isAsync ? 350 : 20, maxMs: 2000 });
      }
    }

    const listbox = findListboxFor(element);
    const candidates = listbox
      ? Array.from(listbox.querySelectorAll<HTMLElement>("[role=option]")).filter(isElementVisible)
      : [];

    const match =
      candidates.find((opt) => {
        const primary = opt.querySelector("span")?.firstChild?.textContent ?? opt.textContent ?? "";
        return plainText(primary) === wantedPlain || plainText(opt.textContent ?? "") === wantedPlain;
      }) ?? candidates.find((opt) => plainText(opt.textContent ?? "").includes(wantedPlain));

    if (!match) {
      // Custom-value combobox (allowCustom): commit with Enter if allowed, else close with Escape and report.
      const allowCustomHint = listbox?.querySelector(".fm-combo-empty")?.textContent ?? "";
      if (element instanceof HTMLInputElement && /^use\s/i.test(allowCustomHint.trim())) {
        dispatchKey(element, "Enter");
        return option.trim();
      }
      dispatchKey(element, "Escape");
      throw new Error(`No option "${option}" in that dropdown.`);
    }

    const chosenLabel = (match.querySelector("span")?.firstChild?.textContent ?? match.textContent ?? option).replace(/\s+/g, " ").trim();
    if (speed !== "instant") {
      await bringIntoView(match, signal, speed);
      await moveTo(match, signal, speed);
      pulse();
    }
    clickLike(match);
    return chosenLabel;
  }

  throw new Error("That element is not a dropdown.");
}

function isCheckedState(element: HTMLElement): boolean {
  if (element instanceof HTMLInputElement && (element.type === "checkbox" || element.type === "radio")) {
    return element.checked;
  }
  const aria = element.getAttribute("aria-checked") ?? element.getAttribute("aria-pressed");
  return aria === "true";
}

/** Shows the user an element without pressing it: scrolls to it, glides the pointer there and explains why. */
export async function pointAt(element: HTMLElement, caption: string, { signal, captionMs, speed }: ActionContext) {
  const activeSpeed = speed ?? getAgentSpeed();
  const anchor = resolveVisualAnchor(element);
  const waitMs = captionMs !== undefined ? captionMs : activeSpeed === "instant" ? 0 : activeSpeed === "fast" ? 250 : CAPTION_MS;
  try {
    await bringIntoView(anchor, signal, activeSpeed);
    await moveTo(anchor, signal, activeSpeed);
    if (waitMs > 0) await announce(caption, waitMs, signal, anchor);
  } finally {
    hideCaption();
  }
}

export async function runAction(action: AgentAction, context: ActionContext): Promise<ExecutedActionResult> {
  const { navigate, signal } = context;
  const speed = context.speed ?? getAgentSpeed();
  const waitMs =
    context.captionMs !== undefined
      ? context.captionMs
      : speed === "instant"
        ? 0
        : speed === "fast"
          ? 180
          : CAPTION_MS;

  let summary: string;
  let asyncComboboxTyped = false;

  const approach = async (actionEl: HTMLElement, anchorEl: HTMLElement, fallback: string, caption?: string) => {
    await bringIntoView(anchorEl, signal, speed);
    await moveTo(actionEl, signal, speed);
    if (waitMs > 0) await announce(caption || fallback, waitMs, signal, anchorEl);
    pulse();
  };

  try {
    switch (action.type) {
      case "navigate": {
        if (!action.path.startsWith("/") || action.path.startsWith("//")) {
          throw new Error(`"${action.path}" is not a page of this site.`);
        }
        let link = linkTo(action.path);
        // The destination may be inside a closed section panel of the menu bar: open that section first.
        if (!link && speed !== "instant") {
          const groupBtn = megaMenuGroupTo(action.path);
          if (groupBtn) {
            await approach(groupBtn, groupBtn, t("assistant.openMenuName", { name: groupBtn.innerText.trim() }), action.caption);
            clickLike(groupBtn);
            await sleep(90, signal);
            link = linkTo(action.path);
          }
        }
        if (link) {
          await approach(link, link, t("assistant.openName", { name: nameOf(link) || action.path }), action.caption);
          if (waitMs > 0) await sleep(80, signal);
          clickLike(link);
          if (waitMs > 0) await sleep(100, signal);
        } else if (waitMs > 0) {
          showCursor();
          await announce(action.caption || t("assistant.goToThePage", { path: action.path }), waitMs, signal);
        }
        const wanted = new URL(action.path, location.origin);
        if (location.pathname + location.search !== wanted.pathname + wanted.search) {
          navigate(action.path);
        }
        summary = link ? `Opened “${nameOf(link)}” (${action.path})` : `Went to ${action.path}`;
        break;
      }
      case "click": {
        const { actionEl, anchorEl } = target(action.ref);
        if ((actionEl as HTMLButtonElement).disabled || actionEl.getAttribute("aria-disabled") === "true") {
          throw new Error(`${describe(action.ref, actionEl)} is disabled.`);
        }
        await approach(actionEl, anchorEl, t("assistant.clickName", { name: nameOf(actionEl) }), action.caption);
        if (waitMs > 0) await sleep(80, signal);
        clickLike(actionEl);
        summary = `Clicked ${describe(action.ref, actionEl)}`;
        break;
      }
      case "type": {
        const { actionEl, anchorEl } = target(action.ref);
        await approach(actionEl, anchorEl, t("assistant.typeInto", { text: action.text, name: nameOf(actionEl) }), action.caption);
        const entered = await typeInto(actionEl, action.text, signal, { speed, pressEnter: action.pressEnter });
        asyncComboboxTyped = actionEl.getAttribute("role") === "combobox" && actionEl.getAttribute("aria-autocomplete") === "list";
        summary = `Typed "${action.text}" into ${describe(action.ref, actionEl)}`;
        if (entered !== action.text) summary += ` (the field now holds "${entered}")`;
        break;
      }
      case "select": {
        const { actionEl, anchorEl } = target(action.ref);
        await approach(actionEl, anchorEl, t("assistant.chooseIn", { option: action.option, name: nameOf(actionEl) }), action.caption);
        const chosen = await selectOption(actionEl, action.option, signal, speed);
        summary = `Picked "${chosen}" in [${action.ref}]`;
        break;
      }
      case "set_checked": {
        const { actionEl, anchorEl } = target(action.ref);
        if ((actionEl as HTMLInputElement).disabled || actionEl.getAttribute("aria-disabled") === "true") {
          throw new Error(`${describe(action.ref, actionEl)} is disabled.`);
        }
        const current = isCheckedState(actionEl);
        await approach(
          actionEl,
          anchorEl,
          t(action.checked ? "assistant.turnOnName" : "assistant.turnOffName", { name: nameOf(actionEl) }),
          action.caption,
        );
        if (current !== action.checked) {
          clickLike(actionEl);
          summary = `${action.checked ? "Checked" : "Unchecked"} ${describe(action.ref, actionEl)}`;
        } else {
          summary = `${describe(action.ref, actionEl)} was already ${action.checked ? "checked" : "unchecked"}`;
        }
        break;
      }
      case "press_key": {
        if (action.ref !== undefined) {
          const { actionEl, anchorEl } = target(action.ref);
          await approach(actionEl, anchorEl, t("assistant.pressKeyName", { key: action.key }), action.caption);
          actionEl.focus({ preventScroll: true });
          dispatchKey(actionEl, action.key);
          summary = `Pressed ${action.key} on ${describe(action.ref, actionEl)}`;
        } else {
          const active = (document.activeElement as HTMLElement | null) ?? document.body;
          dispatchKey(active, action.key);
          summary = `Pressed ${action.key}`;
        }
        break;
      }
      case "scroll": {
        const refAnchor = action.ref !== undefined ? target(action.ref).anchorEl : null;
        const scroller = findScrollContainer(refAnchor);
        const isDocScroller = scroller === document.scrollingElement || scroller === document.documentElement || scroller === document.body;
        const behavior: ScrollBehavior = speed === "instant" || waitMs === 0 ? "auto" : "smooth";
        if (isDocScroller) {
          const step = (window.innerHeight || 768) * 0.8;
          const top = { up: window.scrollY - step, down: window.scrollY + step, top: 0, bottom: document.body.scrollHeight }[action.direction];
          window.scrollTo({ top, behavior });
          if (behavior === "smooth") await waitForScrollStop(window, signal);
        } else {
          const step = scroller.clientHeight * 0.8;
          const top = { up: scroller.scrollTop - step, down: scroller.scrollTop + step, top: 0, bottom: scroller.scrollHeight }[action.direction];
          scroller.scrollTo({ top, behavior });
          if (behavior === "smooth") await waitForScrollStop(scroller, signal);
        }
        summary = `Scrolled ${action.direction}`;
        break;
      }
      case "handover": {
        const { actionEl } = target(action.ref);
        await pointAt(actionEl, action.caption || t("assistant.checkPressYourself", { label: nameOf(actionEl) }), context);
        summary = `Handed over at ${describe(action.ref, actionEl)}`;
        break;
      }
      case "read_page":
        summary = "Read the page";
        break;
    }
  } finally {
    hideCaption();
  }

  await waitForSettle(signal, {
    quietMs: waitMs === 0 ? 30 : 180,
    minWaitMs: asyncComboboxTyped ? 350 : 0,
  });

  // Only snapshot on explicit `read_page` so multi-action batches keep stable [ref] mappings!
  return action.type === "read_page" ? { summary, snapshot: takeSnapshot() } : { summary };
}

// Carries out one page action: scroll the target into view, glide the pointer there, then click,
// type or pick an option the way a person would, and wait for the page to settle.
// These are the "tools" the model will call in a later phase.
import { elementForRef, labelOf, takeSnapshot, type Snapshot } from "./snapshot";
import { announce, hideCaption, moveTo, pulse, showCursor, sleep } from "./cursor";
import { t } from "@/i18n";

/** `caption` is what the bubble says before the action; without one a plain description is shown. */
export type AgentAction =
  | { type: "navigate"; path: string; caption?: string }
  | { type: "click"; ref: number; caption?: string }
  | { type: "type"; ref: number; text: string; caption?: string }
  | { type: "select"; ref: number; option: string; caption?: string }
  | { type: "scroll"; direction: "up" | "down" | "top" | "bottom" }
  | { type: "read_page" };

/** How long the caption shows before the pointer acts. */
export const CAPTION_MS = 1000;

export type ActionContext = {
  navigate: (path: string) => void;
  signal: AbortSignal;
  /** Overrides CAPTION_MS (e.g. a faster speed setting); 0 acts at once. */
  captionMs?: number;
};

export type ActionResult = {
  /** One line for the chat log, e.g. `Clicked [4] link "Orders"`. */
  summary: string;
  /** The page after the action, for the next decision. */
  snapshot: Snapshot;
};

function target(ref: number) {
  const element = elementForRef(ref);
  if (!element) throw new Error(`Element [${ref}] is no longer on the page. Read the page again.`);
  return element;
}

/** The name the snapshot gives the element, so the log says "Expected harvest" where the model read it. */
function nameOf(element: HTMLElement) {
  return labelOf(element);
}

function describe(ref: number, element: HTMLElement) {
  return `[${ref}] "${nameOf(element)}"`;
}

const OWN_UI = ".cw-panel, .cw-bubble, .cw-cursor, .cw-highlight, .cw-badges, .cw-caption";

/**
 * A visible link on the page that goes to `path`, so navigating looks like a person clicking the menu.
 * Exact match (path and query) first, then the same page with another query.
 */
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

async function bringIntoView(element: HTMLElement, signal: AbortSignal) {
  const rect = element.getBoundingClientRect();
  if (rect.top >= 0 && rect.bottom <= window.innerHeight) return;
  element.scrollIntoView({ block: "center", behavior: "smooth" });
  await sleep(450, signal);
}

/** Resolves once the page has stopped changing for a moment (data loaded, route rendered). */
function waitForSettle(signal: AbortSignal, quietMs = 300, maxMs = 2500) {
  return new Promise<void>((resolve, reject) => {
    let quietTimer = window.setTimeout(done, quietMs);
    const maxTimer = window.setTimeout(done, maxMs);
    const observer = new MutationObserver((mutations) => {
      // The pointer and the chat panel change all the time; only the page itself counts.
      const pageChanged = mutations.some((mutation) => {
        const node = mutation.target instanceof Element ? mutation.target : mutation.target.parentElement;
        return !node?.closest(".cw-panel, .cw-cursor, .cw-highlight, .cw-badges");
      });
      if (!pageChanged) return;
      window.clearTimeout(quietTimer);
      quietTimer = window.setTimeout(done, quietMs);
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
    signal.addEventListener("abort", () => finish(() => reject(new DOMException("Stopped", "AbortError"))), { once: true });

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
  element.dispatchEvent(new PointerEvent("pointerdown", options));
  element.dispatchEvent(new MouseEvent("mousedown", options));
  element.focus({ preventScroll: true });
  element.dispatchEvent(new PointerEvent("pointerup", options));
  element.dispatchEvent(new MouseEvent("mouseup", options));
  element.click();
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
  // 31/02 is refused rather than rolled over to March.
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** 14:30, 9:05, 14h30, 14h, 14 giờ 30, 2:30 PM, 2 giờ chiều → 24-hour HH:MM. A bare "14" is left alone. */
function isoTime(text: string) {
  // "giờ" before "g", or "14 giờ 30" would stop at the g and lose its minutes.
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

/** A date and a time in any order and either form above → YYYY-MM-DDTHH:MM. No time, no guess. */
function isoDateTime(text: string) {
  const date = isoDate(text);
  if (!date) return null;
  const rest = text.replace(text.match(ISO_DATE) ? ISO_DATE : DAY_FIRST, " ").replace(/(^|\s)T(?=\d)/i, " ");
  const time = isoTime(rest);
  return time ? `${date}T${time}` : null;
}

/**
 * 3.000, 3,000 and 3 000 are three thousand (the dot is how Vietnamese writes thousands), 2,5 and 2.5 are
 * two and a half; a unit around the number (kg, ₫) is dropped. Every number field in the app counts whole
 * kilograms or dong, so a dot before exactly three digits is read as thousands.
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
    // Both: the one written last is the decimal point.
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

/** Fields that take no partial value: half a date is no date, so they are filled in one go. */
const WHOLE_VALUE = new Set(["date", "time", "datetime-local", "month", "week"]);

/** Told to the model when a field refuses the text. */
const FORMATS: Record<string, string> = {
  date: "YYYY-MM-DD, e.g. 2026-12-25",
  time: "HH:MM in 24-hour time, e.g. 14:30",
  "datetime-local": "YYYY-MM-DDTHH:MM, e.g. 2026-12-25T14:30",
  month: "YYYY-MM, e.g. 2026-12",
  number: "a number in digits, e.g. 3000",
};

/** Types `text` into the field and returns what the field then holds; fails if it ends up empty. */
export async function typeInto(element: HTMLElement, text: string, signal: AbortSignal) {
  if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) {
    throw new Error("That element is not a text field.");
  }
  const type = element instanceof HTMLInputElement ? element.type : "textarea";
  // A page cannot choose a file for the user; the browser only lets the user do that.
  if (type === "file") throw new Error("That is a file picker: only the user can choose the file. Ask them to choose it.");
  const value = fieldText(type, text);
  element.focus({ preventScroll: true });
  setNativeValue(element, "");
  element.dispatchEvent(new Event("input", { bubbles: true }));
  if (WHOLE_VALUE.has(type)) {
    setNativeValue(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  } else {
    // Typed letter by letter so it can be watched, but never longer than about a second.
    const delay = Math.min(45, 1000 / Math.max(value.length, 1));
    for (let index = 1; index <= value.length; index++) {
      setNativeValue(element, value.slice(0, index));
      element.dispatchEvent(new Event("input", { bubbles: true }));
      await sleep(delay, signal);
    }
  }
  element.dispatchEvent(new Event("change", { bubbles: true }));
  // Let the page re-render the field before reading it back.
  await sleep(0, signal);
  // The browser empties a date or number it cannot read, and a page may refuse what it does not allow:
  // either way nothing was entered, and saying "typed" would let the model think the form is filled in.
  if (value && element.isConnected && !element.value) {
    const format = FORMATS[type];
    throw new Error(`The field did not take "${text}"${format ? `: type it as ${format}` : ""}.`);
  }
  return element.value;
}

function selectOption(element: HTMLElement, option: string) {
  if (!(element instanceof HTMLSelectElement)) throw new Error("That element is not a dropdown.");
  const wanted = option.trim().toLowerCase();
  const match =
    Array.from(element.options).find((item) => item.text.trim().toLowerCase() === wanted || item.value.toLowerCase() === wanted) ??
    Array.from(element.options).find((item) => item.text.toLowerCase().includes(wanted));
  if (!match) throw new Error(`No option "${option}" in that dropdown.`);
  setNativeValue(element, match.value);
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
  return match.text;
}

/** Shows the user an element without using it: scrolls to it, moves the pointer there and says why. */
export async function pointAt(element: HTMLElement, caption: string, { signal, captionMs = CAPTION_MS }: ActionContext) {
  try {
    await bringIntoView(element, signal);
    await moveTo(element, signal);
    if (captionMs > 0) await announce(caption, captionMs, signal);
  } finally {
    hideCaption();
  }
}

export async function runAction(action: AgentAction, { navigate, signal, captionMs = CAPTION_MS }: ActionContext): Promise<ActionResult> {
  let summary: string;
  // Pointer at the target, then the caption runs down, then the action happens.
  const approach = async (element: HTMLElement, fallback: string, caption?: string) => {
    await bringIntoView(element, signal);
    await moveTo(element, signal);
    if (captionMs > 0) await announce(caption || fallback, captionMs, signal);
    pulse();
  };

  try {
    switch (action.type) {
      case "navigate": {
        // Same-app paths only.
        if (!action.path.startsWith("/") || action.path.startsWith("//")) throw new Error(`"${action.path}" is not a page of this site.`);
        const link = linkTo(action.path);
        if (link) {
          // The pointer goes to the menu link and clicks it, like a person would.
          await approach(link, t("assistant.openName", { name: nameOf(link) || action.path }), action.caption);
          await sleep(120, signal);
          clickLike(link);
          await sleep(150, signal);
        } else if (captionMs > 0) {
          // No link to this page on screen: say where we are going, then go.
          showCursor();
          await announce(action.caption || t("assistant.goToThePage", { path: action.path }), captionMs, signal);
        }
        // The link may only lead nearby (another tab, a redirect); make sure we end up on the page asked for.
        const wanted = new URL(action.path, location.origin);
        if (location.pathname + location.search !== wanted.pathname + wanted.search) {
          navigate(action.path);
        }
        summary = link ? `Opened “${nameOf(link)}” (${action.path})` : `Went to ${action.path}`;
        break;
      }
      case "click": {
        const element = target(action.ref);
        if ((element as HTMLButtonElement).disabled) throw new Error(`${describe(action.ref, element)} is disabled.`);
        await approach(element, t("assistant.clickName", { name: nameOf(element) }), action.caption);
        await sleep(120, signal);
        clickLike(element);
        summary = `Clicked ${describe(action.ref, element)}`;
        break;
      }
      case "type": {
        const element = target(action.ref);
        await approach(element, `Gõ “${action.text}” vào “${nameOf(element)}”`, action.caption);
        const entered = await typeInto(element, action.text, signal);
        summary = `Typed "${action.text}" into ${describe(action.ref, element)}`;
        // 25/12/2026 is stored as 2026-12-25 and 3.000 as 3000; the model should see what the field holds.
        if (entered !== action.text) summary += ` (the field now holds "${entered}")`;
        break;
      }
      case "select": {
        const element = target(action.ref);
        await approach(element, t("assistant.chooseIn", { option: action.option, name: nameOf(element) }), action.caption);
        const chosen = selectOption(element, action.option);
        summary = `Picked "${chosen}" in [${action.ref}]`;
        break;
      }
      case "scroll": {
        const step = window.innerHeight * 0.8;
        const top = { up: window.scrollY - step, down: window.scrollY + step, top: 0, bottom: document.body.scrollHeight }[action.direction];
        window.scrollTo({ top, behavior: "smooth" });
        await sleep(450, signal);
        summary = `Scrolled ${action.direction}`;
        break;
      }
      case "read_page":
        summary = "Read the page";
        break;
    }
  } finally {
    hideCaption();
  }

  await waitForSettle(signal);
  return { summary, snapshot: takeSnapshot() };
}

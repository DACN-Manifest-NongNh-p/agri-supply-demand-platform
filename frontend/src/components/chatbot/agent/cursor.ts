// Virtual Pointer Engine v2 — The on-screen pointer the assistant moves across the live page.
// Uses Web Animations API for 60fps curved Cubic Bézier trajectories, morphs between arrow / hand / I-beam
// cursors depending on target control type, and uses @floating-ui/dom's `autoUpdate` so highlights, captions
// and badges stay locked onto their target elements across nested container scrolls and layout shifts.
import { autoUpdate, computePosition, flip, offset, shift } from "@floating-ui/dom";
import { resolveVisualAnchor } from "./snapshot";
import { t } from "@/i18n";

export type AgentSpeed = "normal" | "fast" | "instant";
export type CursorShape = "arrow" | "pointer" | "text";

const SPEED_KEY = "agri.agent.speed";

const SHAPES: Record<CursorShape, string> = {
  arrow:
    '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.04 2.5a.75.75 0 0 0-1.02.95l6.3 17.6a.75.75 0 0 0 1.4.03l2.62-6.37 6.37-2.62a.75.75 0 0 0-.03-1.4z" fill="#2f6340" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  pointer:
    '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 3.5a1.75 1.75 0 0 1 3.5 0V10h1.25a1.75 1.75 0 0 1 1.75 1.75v.25h.75a1.75 1.75 0 0 1 1.75 1.75v2.75a5.5 5.5 0 0 1-5.5 5.5h-2.3a4.5 4.5 0 0 1-3.86-2.18l-2.1-3.5a1.65 1.65 0 0 1 2.83-1.7l1.93 2.13z" fill="#2f6340" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  text:
    '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8M12 4v16M8 20h8" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><path d="M8 4h8M12 4v16M8 20h8" fill="none" stroke="#2f6340" stroke-width="2" stroke-linecap="round"/></svg>',
};

let cursor: HTMLDivElement | null = null;
let currentShape: CursorShape = "arrow";
let highlight: HTMLDivElement | null = null;
let stopHighlightTrack: (() => void) | null = null;
let caption: HTMLDivElement | null = null;
let stopCaptionTrack: (() => void) | null = null;
let badges: HTMLDivElement | null = null;
let badgeTimer = 0;
let position = { x: 0, y: 0 };
let lastAnchor: HTMLElement | null = null;

export function getAgentSpeed(): AgentSpeed {
  try {
    const raw = localStorage.getItem(SPEED_KEY);
    if (raw === "fast" || raw === "instant" || raw === "normal") return raw;
  } catch {
    // storage unavailable
  }
  return "normal";
}

export function setAgentSpeed(speed: AgentSpeed) {
  try {
    localStorage.setItem(SPEED_KEY, speed);
  } catch {
    // storage unavailable
  }
}

function reducedMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function sleep(ms: number, signal?: AbortSignal) {
  if (ms <= 0) {
    return signal?.aborted ? Promise.reject(new DOMException("Stopped", "AbortError")) : Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Stopped", "AbortError"));
    const timer = window.setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        window.clearTimeout(timer);
        reject(new DOMException("Stopped", "AbortError"));
      },
      { once: true },
    );
  });
}

function shapeFor(element: HTMLElement): CursorShape {
  if (element.dataset.date !== undefined) return "text";
  if (element instanceof HTMLTextAreaElement) return "text";
  if (element instanceof HTMLInputElement) {
    const t = element.type;
    if (t === "checkbox" || t === "radio" || t === "button" || t === "submit" || t === "reset" || t === "range") {
      return "pointer";
    }
    return "text";
  }
  if (element.matches("a, button, summary, select, tr.is-clickable, [role=button], [role=link], [role=tab], [role=option], [role=combobox], [role=switch], [role=checkbox], [role=radio], [data-slot=select-trigger]")) {
    return "pointer";
  }
  return "arrow";
}

function setCursorShape(shape: CursorShape) {
  const node = ensureCursor();
  if (currentShape === shape && node.innerHTML) return;
  currentShape = shape;
  node.dataset.shape = shape;
  node.innerHTML = SHAPES[shape];
}

function ensureCursor() {
  if (cursor?.isConnected) return cursor;
  cursor = document.createElement("div");
  cursor.className = "cw-cursor";
  cursor.dataset.shape = "arrow";
  cursor.innerHTML = SHAPES.arrow;
  currentShape = "arrow";
  const panel = document.querySelector(".cw-panel")?.getBoundingClientRect();
  position = { x: panel && panel.width > 0 ? panel.left - 40 : Math.max(40, window.innerWidth - 80), y: Math.max(40, window.innerHeight * 0.55) };
  cursor.style.transform = `translate3d(${position.x}px, ${position.y}px, 0)`;
  document.body.appendChild(cursor);
  return cursor;
}

/** Height of the sticky menu bar, so landing points avoid sitting behind it. */
export function stickyTopInset(): number {
  const header = document.querySelector<HTMLElement>("header[data-nav-chrome]");
  if (!header) return 8;
  const rect = header.getBoundingClientRect();
  return rect.height > 0 && rect.top <= 4 ? Math.ceil(rect.bottom + 8) : 8;
}

/** Picks an unoccluded point inside `anchor` so clicks and captions sit cleanly on the visible control. */
function pickLandingPoint(anchor: HTMLElement): { x: number; y: number } {
  const rect = anchor.getBoundingClientRect();
  const minY = stickyTopInset();
  const maxY = Math.max(minY + 12, (window.innerHeight || 768) - 12);
  const baseX = rect.left + Math.min(rect.width * 0.4, 48);
  const centerX = rect.left + rect.width / 2;
  const centerY = Math.min(maxY, Math.max(minY, rect.top + rect.height / 2));

  const candidates = [
    { x: baseX, y: centerY },
    { x: centerX, y: centerY },
    { x: baseX, y: Math.min(maxY, Math.max(minY, rect.top + rect.height * 0.75)) },
    { x: baseX, y: Math.min(maxY, Math.max(minY, rect.top + rect.height * 0.25)) },
  ];

  if (typeof document.elementFromPoint === "function" && rect.width > 0 && rect.height > 0) {
    for (const pt of candidates) {
      const hit = document.elementFromPoint(pt.x, pt.y);
      if (!hit || anchor.contains(hit) || hit.contains(anchor)) return pt;
    }
  }
  return candidates[0];
}

/** Builds a smooth Cubic Bézier keyframe arc between `from` and `to`. */
function bezierFrames(from: { x: number; y: number }, to: { x: number; y: number }, steps = 14): Keyframe[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 6) {
    return [{ transform: `translate3d(${to.x}px, ${to.y}px, 0)` }];
  }
  // Subtle natural wrist arc perpendicular to the travel vector, capped at 56px.
  const bend = Math.min(56, dist * 0.16) * (dx >= 0 ? -1 : 1);
  const nx = -dy / dist;
  const ny = dx / dist;
  const c1 = { x: from.x + dx * 0.3 + nx * bend, y: from.y + dy * 0.3 + ny * bend };
  const c2 = { x: from.x + dx * 0.72 + nx * bend * 0.55, y: from.y + dy * 0.72 + ny * bend * 0.55 };

  const frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const x = u * u * u * from.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * to.x;
    const y = u * u * u * from.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * to.y;
    frames.push({ transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)` });
  }
  return frames;
}

/** Glides the pointer along a smooth Bézier curve to `element` (automatically resolving hidden inputs to visible anchors). */
export async function moveTo(element: HTMLElement, signal?: AbortSignal, speed: AgentSpeed = getAgentSpeed()) {
  const anchor = resolveVisualAnchor(element);
  lastAnchor = anchor;
  const node = ensureCursor();
  setCursorShape("arrow");
  node.classList.add("is-visible");

  const target = pickLandingPoint(anchor);
  const distance = Math.hypot(target.x - position.x, target.y - position.y);
  const rawDuration =
    speed === "instant" || reducedMotion()
      ? 0
      : speed === "fast"
        ? Math.round(Math.min(220, Math.max(90, distance * 0.32)))
        : Math.round(Math.min(560, Math.max(200, distance * 0.65)));

  showHighlight(anchor);

  if (rawDuration > 0 && typeof node.animate === "function") {
    const frames = bezierFrames(position, target);
    const animation = node.animate(frames, {
      duration: rawDuration,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      fill: "forwards",
    });
    try {
      await new Promise<void>((resolve, reject) => {
        if (signal?.aborted) {
          animation.cancel();
          return reject(new DOMException("Stopped", "AbortError"));
        }
        const onAbort = () => {
          animation.cancel();
          reject(new DOMException("Stopped", "AbortError"));
        };
        signal?.addEventListener("abort", onAbort, { once: true });
        animation.finished
          .then(() => {
            signal?.removeEventListener("abort", onAbort);
            resolve();
          })
          .catch(() => {
            signal?.removeEventListener("abort", onAbort);
            if (signal?.aborted) reject(new DOMException("Stopped", "AbortError"));
            else resolve();
          });
      });
    } finally {
      node.style.transform = `translate3d(${target.x}px, ${target.y}px, 0)`;
      animation.cancel();
    }
  } else {
    node.style.transitionDuration = `${rawDuration}ms`;
    node.style.transform = `translate3d(${target.x}px, ${target.y}px, 0)`;
    if (rawDuration > 0) await sleep(rawDuration, signal);
  }

  position = target;
  setCursorShape(shapeFor(element));
}

/** Shows the pointer where it is, for steps with nothing on the page to point at. */
export function showCursor() {
  ensureCursor().classList.add("is-visible");
}

/** Small ripple ring under the pointer, so a click can be seen clearly. */
export function pulse() {
  const node = ensureCursor();
  node.classList.remove("is-clicking");
  void node.offsetWidth;
  node.classList.add("is-clicking");
}

function stopHighlight() {
  stopHighlightTrack?.();
  stopHighlightTrack = null;
}

/** Outlines `element` and keeps the outline locked to its live coordinates during any scroll or layout shift. */
export function showHighlight(element: HTMLElement) {
  const anchor = resolveVisualAnchor(element);
  lastAnchor = anchor;
  stopHighlight();
  if (!highlight?.isConnected) {
    highlight = document.createElement("div");
    highlight.className = "cw-highlight";
    document.body.appendChild(highlight);
  }
  const box = highlight;
  const sync = () => {
    if (!anchor.isConnected) {
      box.classList.remove("is-visible");
      return;
    }
    const rect = anchor.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0 || rect.bottom < 0 || rect.top > (window.innerHeight || 768)) {
      box.classList.remove("is-visible");
      return;
    }
    Object.assign(box.style, {
      top: `${rect.top - 4}px`,
      left: `${rect.left - 4}px`,
      width: `${rect.width + 8}px`,
      height: `${rect.height + 8}px`,
    });
    box.classList.add("is-visible");
  };
  sync();
  stopHighlightTrack = autoUpdate(anchor, box, sync, { animationFrame: false });
}

/** Numbered tags over the elements on screen, so a person testing commands can see the refs. */
export function showBadges(items: { ref: number; element: HTMLElement }[], ms = 5000) {
  hideBadges();
  badges = document.createElement("div");
  badges.className = "cw-badges";
  for (const { ref, element } of items) {
    const anchor = resolveVisualAnchor(element);
    const rect = anchor.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) continue;
    const badge = document.createElement("span");
    badge.textContent = String(ref);
    badge.style.top = `${Math.max(0, rect.top - 8)}px`;
    badge.style.left = `${Math.max(0, rect.left - 8)}px`;
    badges.appendChild(badge);
  }
  document.body.appendChild(badges);
  badgeTimer = window.setTimeout(hideBadges, ms);
}

export function hideBadges() {
  window.clearTimeout(badgeTimer);
  badges?.remove();
  badges = null;
}

function stopCaption() {
  stopCaptionTrack?.();
  stopCaptionTrack = null;
}

/**
 * Says what is about to happen in a Floating-UI anchored bubble next to the target (auto-flipping away
 * from viewport edges and the chat panel), with a countdown bar over `ms`.
 */
export async function announce(text: string, ms: number, signal?: AbortSignal, anchor?: HTMLElement | null) {
  if (ms <= 0) return;
  stopCaption();
  if (!caption?.isConnected) {
    caption = document.createElement("div");
    caption.className = "cw-caption";
    caption.setAttribute("role", "status");
    caption.innerHTML = '<span class="cw-caption-text"></span><span class="cw-caption-bar"></span>';
    document.body.appendChild(caption);
  }
  const bubble = caption;
  bubble.querySelector(".cw-caption-text")!.textContent = text;
  const bar = bubble.querySelector<HTMLSpanElement>(".cw-caption-bar")!;
  bar.style.animation = "none";
  void bar.offsetWidth;
  bar.style.animation = `cw-caption-countdown ${ms}ms linear forwards`;

  const width = Math.min(280, (window.innerWidth || 1024) - 24);
  bubble.style.maxWidth = `${width}px`;

  const refEl = anchor ?? lastAnchor;
  if (refEl && refEl.isConnected && refEl.getBoundingClientRect().width > 0) {
    const place = () => {
      void computePosition(refEl, bubble, {
        strategy: "fixed",
        placement: "bottom-start",
        middleware: [offset(10), flip({ padding: 12 }), shift({ padding: 12 })],
      }).then(({ x, y }) => {
        bubble.style.left = `${Math.round(x)}px`;
        bubble.style.top = `${Math.round(y)}px`;
      });
    };
    place();
    stopCaptionTrack = autoUpdate(refEl, bubble, place);
  } else {
    bubble.style.left = `${Math.max(12, Math.min(position.x + 18, (window.innerWidth || 1024) - width - 12))}px`;
    bubble.style.top = `${Math.max(12, Math.min(position.y + 26, (window.innerHeight || 768) - 80))}px`;
  }

  bubble.classList.add("is-visible");
  await sleep(ms, signal);
}

export function hideCaption() {
  stopCaption();
  caption?.classList.remove("is-visible");
}

let handedOver: { actionEl: HTMLElement; anchorEl: HTMLElement; label: string } | null = null;

/**
 * Outlines the button the assistant left for the user to press, until they press it or ask again.
 * Stores both the action element and its visible anchor so the in-chat Handover Card can re-locate it anytime.
 */
export function markForUser(element: HTMLElement, label?: string) {
  clearMarkForUser();
  const anchor = resolveVisualAnchor(element);
  const text = label || (element.getAttribute("aria-label") || element.innerText || "").replace(/\s+/g, " ").trim() || t("common.confirm");
  handedOver = { actionEl: element, anchorEl: anchor, label: text };
  element.setAttribute("data-cw-handover", "");
  if (anchor !== element) anchor.setAttribute("data-cw-handover", "");
  element.addEventListener("click", clearMarkForUser, { once: true });
  if (anchor !== element) anchor.addEventListener("click", clearMarkForUser, { once: true });
}

export function getHandoverTarget() {
  if (!handedOver) return null;
  if (!handedOver.anchorEl.isConnected && !handedOver.actionEl.isConnected) {
    handedOver = null;
    return null;
  }
  return handedOver;
}

/** Scrolls to and pulses the spotlight on the active handover button when the user asks to be shown it again. */
export async function focusHandover() {
  const target = getHandoverTarget();
  if (!target) return false;
  const el = target.anchorEl.isConnected ? target.anchorEl : target.actionEl;
  el.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
  await sleep(reducedMotion() ? 0 : 320);
  await moveTo(el, undefined, "fast");
  pulse();
  window.setTimeout(() => hideCursor(), 1400);
  return true;
}

export function clearMarkForUser() {
  handedOver?.actionEl.removeAttribute("data-cw-handover");
  handedOver?.anchorEl.removeAttribute("data-cw-handover");
  handedOver = null;
}

/** Fades transient overlays out once a run is over. The button left for the user stays marked. */
export function hideCursor() {
  cursor?.classList.remove("is-visible");
  stopHighlight();
  highlight?.classList.remove("is-visible");
  lastAnchor = null;
  hideCaption();
}

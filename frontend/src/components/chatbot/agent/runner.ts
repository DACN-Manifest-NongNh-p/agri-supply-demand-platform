// Batch Runner v2 — Runs one assistant turn that may act on the page.
// Keeps snapshot refs stable across an action batch, coalesces caption timing across consecutive form fields,
// pauses remaining batch steps cleanly if an earlier action changed the URL / opened a dialog / raised an alert,
// and coordinates explicit `handover` actions (as well as safety-gated [commit] clicks) with the in-chat UI.
import { stepAssistant, type ActionResult, type PageAction, type StepReply } from "../assistantApi";
import type { ChatSource } from "../chatStore";
import { pointAt, runAction, type ActionContext, type AgentAction, type AllowedKey, CAPTION_MS } from "./actions";
import { getAgentSpeed, markForUser } from "./cursor";
import { leftForUser, CONSEQUENTIAL } from "./safety";
import { elementForRef, formatSnapshot, modalOnTop, takeSnapshot } from "./snapshot";
import { t } from "@/i18n";

export { CONSEQUENTIAL, leftForUser };

export type TurnCallbacks = {
  /** A log line for the chat: what was just done. */
  onAction: (summary: string) => void;
  /** The plan, and which step (1-based) is being worked on; 0 before the first action. */
  onPlan: (steps: string[], current: number) => void;
  onNarration: (text: string) => void;
  /** Fired when the assistant hands over a [commit] button for the user to inspect and press. */
  onHandover?: (label: string) => void;
};

const VALID_KEYS = new Set<AllowedKey>(["Enter", "Escape", "Tab", "ArrowDown", "ArrowUp"]);

function toAction(action: PageAction): AgentAction {
  const { args } = action;
  const ref = args.ref !== undefined && args.ref !== null ? Number(args.ref) : undefined;
  const caption = typeof args.caption === "string" ? args.caption : undefined;
  switch (action.name) {
    case "navigate":
      return { type: "navigate", path: String(args.path ?? ""), caption };
    case "click":
      return { type: "click", ref: Number(ref), caption };
    case "type":
      return { type: "type", ref: Number(ref), text: String(args.text ?? ""), pressEnter: Boolean(args.press_enter), caption };
    case "select":
      return { type: "select", ref: Number(ref), option: String(args.option ?? ""), caption };
    case "set_checked":
      return { type: "set_checked", ref: Number(ref), checked: Boolean(args.checked), caption };
    case "press_key": {
      const key = String(args.key ?? "Enter") as AllowedKey;
      if (!VALID_KEYS.has(key)) throw new Error(`Unsupported key "${args.key}".`);
      return { type: "press_key", key, ref: Number.isFinite(ref) ? ref : undefined, caption };
    }
    case "scroll": {
      const direction = String(args.direction);
      return {
        type: "scroll",
        direction: direction === "up" || direction === "top" || direction === "bottom" ? direction : "down",
        ref: Number.isFinite(ref) ? ref : undefined,
      };
    }
    case "handover":
      return { type: "handover", ref: Number(ref), caption };
    default:
      throw new Error(`Unknown action "${action.name}".`);
  }
}

function visibleAlertCount(): number {
  return Array.from(document.querySelectorAll<HTMLElement>("[role=alert], .bf-error, .df-error")).filter(
    (el) => el.getBoundingClientRect().width > 0 && (el.textContent ?? "").trim().length > 0,
  ).length;
}

const isFieldFill = (name: string) => name === "type" || name === "select" || name === "set_checked";

async function runOne(
  action: PageAction,
  context: ActionContext,
  callbacks: TurnCallbacks,
): Promise<{ result: ActionResult; handedOver: boolean }> {
  try {
    const step = toAction(action);

    // Explicit `handover` tool: smoothly point to the button, outline it, show the Handover Card and finish cleanly.
    if (step.type === "handover") {
      const element = elementForRef(step.ref);
      if (!element) throw new Error(`Element [${step.ref}] is no longer on the page. Read the page again.`);
      const label = leftForUser(element) || (element.getAttribute("aria-label") || element.innerText || "").replace(/\s+/g, " ").trim() || t("common.confirm");
      await pointAt(element, step.caption || t("assistant.checkPressYourself", { label }), context);
      markForUser(element, label);
      callbacks.onAction(t("assistant.stoppedButtonCheckPressYourself", { label }));
      callbacks.onHandover?.(label);
      return {
        handedOver: true,
        result: {
          ok: true,
          summary: `Pointed at "${label}" and left it highlighted for the user to inspect and press. Do not call more actions; summarize what was filled in.`,
        },
      };
    }

    // Hard safety gate in case the model still called `click` on a [commit] button.
    if (step.type === "click") {
      const element = elementForRef(step.ref);
      const label = element && leftForUser(element);
      if (element && label) {
        await pointAt(element, t("assistant.checkPressYourself", { label }), context);
        markForUser(element, label);
        callbacks.onAction(t("assistant.stoppedButtonCheckPressYourself", { label }));
        callbacks.onHandover?.(label);
        return {
          handedOver: true,
          result: {
            ok: false,
            error: `left for the user: "${label}" saves, sends or commits, so the user presses it. Stop, say what you filled in and that "${label}" is theirs to press.`,
          },
        };
      }
    }

    const executed = await runAction(step, context);
    callbacks.onAction(executed.summary);
    return { handedOver: false, result: { ok: true, summary: executed.summary } };
  } catch (error) {
    if (context.signal.aborted) throw error;
    const message = error instanceof Error ? error.message : String(error);
    callbacks.onAction(t("assistant.couldNotDoIt", { message }));
    return { handedOver: false, result: { ok: false, error: message } };
  }
}

export async function runAgentTurn(
  message: string,
  history: { role: "user" | "assistant"; text: string }[],
  context: ActionContext,
  callbacks: TurnCallbacks,
): Promise<{ answer: string; sources: ChatSource[] }> {
  let reply: StepReply = await stepAssistant({ message, history, page: formatSnapshot(takeSnapshot()) }, context.signal);

  while (reply.type === "actions") {
    if (reply.narration) callbacks.onNarration(reply.narration);
    const results: ActionResult[] = [];
    let stopBatchReason: string | null = null;
    let consecutiveFills = 0;
    const speed = context.speed ?? getAgentSpeed();

    for (let i = 0; i < reply.actions.length; i++) {
      const action = reply.actions[i];
      if (stopBatchReason) {
        results.push({ ok: false, error: stopBatchReason });
        continue;
      }

      // Coalesce caption pause when filling several fields in a row at normal 1x speed (~3x faster forms).
      let stepContext = context;
      if (context.captionMs === undefined && speed === "normal") {
        if (isFieldFill(action.name)) {
          consecutiveFills++;
          stepContext = { ...context, captionMs: consecutiveFills > 1 ? 200 : CAPTION_MS };
        } else {
          consecutiveFills = 0;
        }
      }

      const urlBefore = location.pathname + location.search;
      const modalBefore = modalOnTop();
      const alertsBefore = visibleAlertCount();

      const stepNo = Number(action.args.step) || 0;
      callbacks.onPlan(reply.plan, stepNo);
      const { result, handedOver } = await runOne(action, stepContext, callbacks);
      results.push(result);

      if (!result.ok) {
        stopBatchReason = "skipped after an earlier failure";
        continue;
      }
      if (handedOver) {
        stopBatchReason = "skipped: already handed over the commit button to the user";
        continue;
      }

      // Structural Guard: if this action changed routes, opened/closed a modal/drawer, or raised a new error alert,
      // yield remaining actions so the model re-plans with fresh [ref]s from the new UI state.
      if (i < reply.actions.length - 1) {
        const urlAfter = location.pathname + location.search;
        const modalAfter = modalOnTop();
        const alertsAfter = visibleAlertCount();
        if (urlAfter !== urlBefore || modalAfter !== modalBefore || alertsAfter > alertsBefore) {
          stopBatchReason = "skipped: page structure changed (route, dialog or alert); inspect the new snapshot";
        }
      }
    }

    // Re-snapshot ONCE after the batch finishes so the model receives fresh [ref] numbers for the next round trip.
    reply = await stepAssistant({ turnId: reply.turnId, results, page: formatSnapshot(takeSnapshot()) }, context.signal);
  }

  if (reply.plan.length) callbacks.onPlan(reply.plan, reply.plan.length + 1);
  return { answer: reply.answer ?? "", sources: reply.sources };
}

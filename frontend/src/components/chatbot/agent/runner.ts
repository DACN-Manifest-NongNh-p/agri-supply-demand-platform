// Runs one assistant turn that may act on the page. The model (behind the API) decides; this file
// carries out each page action with the on-screen pointer and reports back, until an answer comes.
//
//   message + page ──▶ actions ──▶ run them ──▶ results + new page ──▶ actions … ──▶ answer
import { stepAssistant, type ActionResult, type PageAction, type StepReply } from "../assistantApi";
import type { ChatSource } from "../chatStore";
import { pointAt, runAction, type ActionContext, type AgentAction } from "./actions";
import { markForUser } from "./cursor";
import { elementForRef, formatSnapshot, takeSnapshot } from "./snapshot";
import { t } from "@/i18n";

export type TurnCallbacks = {
  /** A log line for the chat: what was just done. */
  onAction: (summary: string) => void;
  /** The plan, and which step (1-based) is being worked on; 0 before the first action. */
  onPlan: (steps: string[], current: number) => void;
  onNarration: (text: string) => void;
};

/**
 * The assistant opens pages and fills in; it never presses a button whose effect matters (money,
 * commitments, deletions, a form sent). Those are left for the user. They are marked explicitly with
 * data-agent-confirm, recognised by the verb they start with, or submit a form.
 * The verb must end the word: a Unicode-aware check, because `\b` without the u flag only knows ASCII letters and
 * missed verbs that end in an accented letter ("Giữ", "Xoá", "Huỷ").
 * Besides the usual verbs, the list holds the buttons of this app that change a record at once:
 * "Mark delivered", "Move to Allocated", "Verify Green Hills Farm", "Turn off", "Make default", "Ask producers",
 * "Find me a buyer" (both ask a coordinator), "Reopen", "Start choosing", "Award", "Match now". Plain "Resolve" and
 * "Open 6" are left out: one opens a form, the other is a filter.
 */
export const CONSEQUENTIAL =
  /^(place|confirm|hold|reserve|pay|deposit|bid|buy|accept|approve|decline|reject|send|submit|save|publish|create|declare|record|delete|remove|cancel|reopen|mark|move|verify|invite|ask|find me a buyer|make default|turn on|turn off|open auction|start evaluation|start choosing|award|publish the|match now|withdraw|yes|agree|escalate|sign out|log out|đặt|xác nhận|giữ|thanh toán|mua|chấp nhận|duyệt|từ chối|gửi|lưu|tạo|khai|ghi nhận|nộp|rút|gỡ|bỏ|có|đồng ý|yêu cầu thay|yêu cầu bổ sung|yêu cầu sửa|chuyển lên|đăng|xóa|xoá|hủy|huỷ|mở lại|đánh dấu|chuyển sang|xác minh|mời|bật|tắt|mở phiên|bắt đầu đánh giá|bắt đầu chọn|trao thầu|công bố|thu hồi|khớp ngay|chạy phiên|đăng xuất)(?![\p{L}\p{N}])/iu;

/** Moving between the steps of a form commits nothing, even when the button submits it. */
const NEXT_STEP = /^(next|back|previous|continue|tiếp|tiếp tục|quay lại|trở lại)(?![\p{L}\p{N}])/iu;

/** The name of the button if its click is the user's to make, otherwise null. */
export function leftForUser(element: HTMLElement) {
  if (element.dataset.agentConfirm !== undefined) return element.dataset.agentConfirm || element.innerText.trim();
  if (!element.matches("button, [role=button], input[type=submit], input[type=button]")) return null;
  const label = (element.getAttribute("aria-label") || element.innerText || (element as HTMLInputElement).value || "").trim();
  if (CONSEQUENTIAL.test(label)) return label;
  // A form's submit button sends what was filled in ("Declare batch", "Open auction", "Add vehicle",
  // "Picked up"), whatever words it uses. A button without a type submits its form too.
  const submitsForm =
    (element instanceof HTMLButtonElement || element instanceof HTMLInputElement) && element.type === "submit" && element.form !== null;
  if (submitsForm && !NEXT_STEP.test(label)) return label || t("assistant.submitTheForm");
  return null;
}

function toAction(action: PageAction): AgentAction {
  const { args } = action;
  const ref = Number(args.ref);
  const caption = typeof args.caption === "string" ? args.caption : undefined;
  switch (action.name) {
    case "navigate":
      return { type: "navigate", path: String(args.path ?? ""), caption };
    case "click":
      return { type: "click", ref, caption };
    case "type":
      return { type: "type", ref, text: String(args.text ?? ""), caption };
    case "select":
      return { type: "select", ref, option: String(args.option ?? ""), caption };
    case "scroll": {
      const direction = String(args.direction);
      return { type: "scroll", direction: direction === "up" || direction === "top" || direction === "bottom" ? direction : "down" };
    }
    default:
      throw new Error(`Unknown action "${action.name}".`);
  }
}

async function runOne(action: PageAction, context: ActionContext, callbacks: TurnCallbacks): Promise<ActionResult> {
  try {
    const step = toAction(action);
    if (step.type === "click") {
      const element = elementForRef(step.ref);
      const label = element && leftForUser(element);
      if (element && label) {
        // Not clicked: the pointer shows the button, which stays outlined until the user presses it.
        await pointAt(element, t("assistant.checkPressYourself", { label }), context);
        markForUser(element);
        callbacks.onAction(t("assistant.stoppedButtonCheckPressYourself", { label }));
        // Not ok, so the rest of the batch is skipped and the model answers.
        return {
          ok: false,
          error: `left for the user: "${label}" saves, sends or commits, so the user presses it. Stop, say what you filled in and that "${label}" is theirs to press.`,
        };
      }
    }
    const result = await runAction(step, context);
    callbacks.onAction(result.summary);
    return { ok: true, summary: result.summary };
  } catch (error) {
    if (context.signal.aborted) throw error;
    const message = error instanceof Error ? error.message : String(error);
    callbacks.onAction(t("assistant.couldNotDoIt", { message }));
    return { ok: false, error: message };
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
    for (const action of reply.actions) {
      // After a failure the rest of the batch is skipped: it was planned for a page that did not come.
      if (results.some((result) => !result.ok)) {
        results.push({ ok: false, error: "skipped after an earlier failure" });
        continue;
      }
      const step = Number(action.args.step) || 0;
      callbacks.onPlan(reply.plan, step);
      results.push(await runOne(action, context, callbacks));
    }
    // runAction re-reads the page after each action; this snapshot is the page the model sees next.
    reply = await stepAssistant({ turnId: reply.turnId, results, page: formatSnapshot(takeSnapshot()) }, context.signal);
  }

  if (reply.plan.length) callbacks.onPlan(reply.plan, reply.plan.length + 1);
  return { answer: reply.answer ?? "", sources: reply.sources };
}

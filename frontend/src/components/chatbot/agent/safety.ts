// Decides which controls commit changes (money, records, deletions, submitted forms) and must therefore
// be left for the user to inspect and press, versus controls the assistant may safely click to navigate,
// filter, switch tabs or open dialogs/menus.
import { t } from "@/i18n";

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

/** Moving between steps of a multi-step wizard commits nothing, even if rendered as a submit button. */
const NEXT_STEP = /^(next|back|previous|continue|tiếp|tiếp tục|quay lại|trở lại)(?![\p{L}\p{N}])/iu;

/** Returns the button label if clicking it must be left to the user, or null if safe for the agent. */
export function leftForUser(element: HTMLElement): string | null {
  if (element.dataset.agentSafe !== undefined) return null;
  if (element.dataset.agentConfirm !== undefined) return element.dataset.agentConfirm || element.innerText.trim() || t("common.confirm");
  if (!element.matches("button, [role=button], input[type=submit], input[type=button]")) return null;
  // Dropdown triggers, combobox buttons, tabs and menu openers only reveal UI, never commit data.
  if (element.matches("[role=combobox], [role=tab], [data-slot=select-trigger]")) return null;
  if (element.hasAttribute("aria-expanded") || element.hasAttribute("aria-haspopup")) return null;

  const label = (element.getAttribute("aria-label") || element.innerText || (element as HTMLInputElement).value || "").replace(/\s+/g, " ").trim();
  if (CONSEQUENTIAL.test(label)) return label;

  // A form's submit button sends what was filled in ("Add vehicle", "Picked up"), whatever words it uses.
  // Note: in HTML, a <button> inside a <form> without an explicit `type` defaults to `element.type === "submit"`.
  const submitsForm =
    (element instanceof HTMLButtonElement || element instanceof HTMLInputElement) && element.type === "submit" && element.form !== null;
  if (submitsForm && !NEXT_STEP.test(label)) return label || t("assistant.submitTheForm");
  return null;
}

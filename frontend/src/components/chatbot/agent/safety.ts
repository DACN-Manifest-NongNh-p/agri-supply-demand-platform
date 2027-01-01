// Decides which controls commit changes (money, records, deletions, submitted forms) and must therefore
// be left for the user to inspect and press, versus controls the assistant may safely click to navigate,
// filter, switch tabs or open dialogs/menus.

/**
 * Verbs and app button labels that mutate records or state immediately when clicked.
 * Uses Unicode negative lookahead `(?![\p{L}\p{N}])` instead of `\b` so accented Vietnamese endings
 * ("Giữ", "Xoá", "Huỷ") match whole words accurately.
 */
export const CONSEQUENTIAL =
  /^(place|confirm|hold|reserve|pay|deposit|bid|buy|accept|approve|decline|reject|send|submit|save|publish|create|declare|record|delete|remove|cancel|reopen|mark|move|verify|invite|ask|find me a buyer|make default|turn on|turn off|open auction|start evaluation|match now|sign out|log out|đặt|xác nhận|giữ|thanh toán|mua|chấp nhận|duyệt|từ chối|gửi|lưu|tạo|khai báo|ghi nhận|đăng|xóa|xoá|hủy|huỷ|mở lại|đánh dấu|chuyển sang|xác minh|mời|bật|tắt|mở phiên|bắt đầu đánh giá|khớp ngay|đăng xuất)(?![\p{L}\p{N}])/iu;

/** Moving between steps of a multi-step wizard commits nothing, even if rendered as a submit button. */
const NEXT_STEP = /^(next|back|previous|continue|tiếp|tiếp tục|quay lại|trở lại)(?![\p{L}\p{N}])/iu;

/** Returns the button label if clicking it must be left to the user, or null if safe for the agent. */
export function leftForUser(element: HTMLElement): string | null {
  if (element.dataset.agentSafe !== undefined) return null;
  if (element.dataset.agentConfirm !== undefined) return element.dataset.agentConfirm || element.innerText.trim() || "Xác nhận";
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
  if (submitsForm && !NEXT_STEP.test(label)) return label || "Gửi biểu mẫu";
  return null;
}

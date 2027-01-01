// Chat history for the assistant widget. Kept in this tab (sessionStorage) so a reload or a route
// change does not lose the conversation; a new tab starts fresh.

/** A policy passage an answer cites as [n]. */
export type ChatSource = { n: number; title: string; headingPath: string; text: string };

export type ChatMessage = {
  id: string;
  /**
   * "action" is a log line (something done on the page, or a status/error note); "plan" is the
   * assistant's step list for a task; "handover" is an interactive card pointing to the final [commit]
   * button left for the user to inspect and press. None of those three are sent back as history.
   */
  role: "user" | "assistant" | "action" | "plan" | "handover";
  text: string;
  sources?: ChatSource[];
  /** For "plan": the steps, and the one being worked on (1-based; past the end when finished). */
  plan?: { steps: string[]; current: number };
  /** For "handover": the label of the commit button highlighted on the page. */
  handoverLabel?: string;
};

const STORAGE_KEY = "agri.chat.messages";

const WELCOME: ChatMessage = {
  id: "welcome",
  role: "assistant",
  text: "Xin chào! Hỏi mình về quy định của Farmora hoặc nhờ mình mở trang, điền biểu mẫu giúp bạn. Gõ \"help\" để xem các lệnh điều khiển trang.",
};

export function newMessage(role: ChatMessage["role"], text: string, sources?: ChatSource[]): ChatMessage {
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, role, text, ...(sources?.length ? { sources } : {}) };
}

// Storage can be blocked (private mode, disabled site data); the chat still works, just unsaved.
export function loadMessages(): ChatMessage[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null");
    if (Array.isArray(saved) && saved.length > 0) return saved;
  } catch {
    // fall through to a fresh conversation
  }
  return [WELCOME];
}

export function saveMessages(messages: ChatMessage[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  } catch {
    // not saved; nothing else to do
  }
}

export function resetMessages(): ChatMessage[] {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return [WELCOME];
}

/** Route-aware questions and co-browsing prompts offered under the conversation. */
const SUGGESTIONS: Record<string, string[]> = {
  supplier: ["Mở trang tạo lô cung ứng mới", "Vùng sản xuất có mã PUC được xác minh thế nào?", "Kết quả khớp lệnh phải xác nhận trong bao lâu?"],
  buyer: ["Mở chợ nguồn cung tìm lô hàng", "Chọn cơ chế khớp lệnh, mua theo nhu cầu hay đấu giá khi nào?", "Hàng giao thiếu thì ghi nhận nghiệm thu ra sao?"],
  coordinator: ["Mở hàng chờ xác minh hồ sơ", "Xác minh người mua gồm những bước nào?", "Tranh chấp nghiệm thu được xử lý thế nào?"],
  admin: ["Mở trang thông số vận hành", "Những quy tắc vận hành nào có thể chỉnh?"],
};

export function suggestionsFor(pathname: string): string[] {
  if (pathname.startsWith("/supplier/verification") || pathname.startsWith("/supplier/areas")) {
    return ["Cần những giấy tờ gì để xác minh nhà cung cấp?", "Mã vùng trồng PUC được kiểm tra ra sao?"];
  }
  if (pathname.startsWith("/supplier/plans") || pathname.startsWith("/supplier/lots")) {
    return ["Điều kiện để công bố một lô cung ứng là gì?", "Số lượng lô hàng được giữ chỗ thế nào?"];
  }
  if (pathname.startsWith("/buyer/company")) {
    return ["Người đại diện ủy quyền cần thêm giấy tờ gì?", "Sau khi sửa hồ sơ đã xác minh thì điều gì xảy ra?"];
  }
  if (pathname.includes("/term-sheet") || pathname.includes("/contract")) {
    return ["Giá và sản lượng trên Term Sheet có sửa được không?", "Khi nào hợp đồng chính thức có hiệu lực?"];
  }
  const area = pathname.split("/")[1] ?? "";
  return SUGGESTIONS[area] ?? ["Farmora là gì?", "Vị trí trang trại có bị lộ không?"];
}

/** The conversation as the assistant API expects it: questions and answers only, newest last. */
export function historyFor(messages: ChatMessage[]) {
  return messages
    .filter((message) => message.id !== "welcome" && (message.role === "user" || message.role === "assistant"))
    .slice(-10)
    .map((message) => ({ role: message.role as "user" | "assistant", text: message.text }));
}

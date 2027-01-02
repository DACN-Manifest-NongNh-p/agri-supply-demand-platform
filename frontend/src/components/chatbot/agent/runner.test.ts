// @vitest-environment happy-dom
// The agent's safety gate: it fills in, and leaves the buttons whose effect matters for the user to press.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stepAssistant, type ActionResult } from "../assistantApi";
import { leftForUser, runAgentTurn } from "./runner";

// The model behind the API is replaced by scripted replies.
vi.mock("../assistantApi", () => ({ stepAssistant: vi.fn() }));

function element(html: string) {
  const host = document.createElement("div");
  host.innerHTML = html.trim();
  document.body.append(host);
  return host.firstElementChild as HTMLElement;
}

const button = (label: string) => element(`<button>${label}</button>`);

afterEach(() => {
  document.body.innerHTML = "";
});

describe("leftForUser", () => {
  it.each([
    "Đặt cọc",
    "Xác nhận giao hàng",
    "Thanh toán",
    "Xóa lô hàng",
    "Xoá lô hàng",
    "Hủy đơn",
    "Huỷ đơn",
    "Lưu thay đổi",
    "Gửi nhu cầu",
    "Giữ hàng",
    "Chấp nhận ghép nối",
    "Từ chối",
    "Duyệt",
    "Tạo lô hàng",
    "Mua ngay",
    "Đăng bán",
    "Đăng xuất",
  ])("leaves the Vietnamese button %j for the user", (label) => {
    expect(leftForUser(button(label))).toBe(label);
  });

  it.each(["Place bid", "Confirm", "Pay now", "Delete", "Submit", "Sign out", "Reserve lot"])(
    "leaves the English button %j for the user",
    (label) => {
      expect(leftForUser(button(label))).toBe(label);
    },
  );

  it.each(["Xem chi tiết", "Tìm kiếm", "Bộ lọc", "Trang chủ", "Tải thêm", "Next page"])(
    "lets the agent press the harmless button %j",
    (label) => {
      expect(leftForUser(button(label))).toBeNull();
    },
  );

  // Buttons of this app that change a record as soon as they are clicked, found by running the agent's
  // snapshot on every page.
  it.each([
    "Declare batch",
    "Open auction",
    "Record harvest",
    "Mark delivered",
    "Mark resolved",
    "Move to “Allocated”",
    "Verify Green Hills Farm",
    "Invite",
    "Turn off",
    "Turn on",
    "Make default",
    "Ask producers",
    "Ask a coordinator for help",
    "Find me a buyer",
    "Reopen",
    "Start evaluation",
    "Match now (demo)",
  ])("leaves the app button %j for the user", (label) => {
    expect(leftForUser(button(label))).toBe(label);
  });

  it.each([
    "Khai báo lô hàng",
    "Mở phiên đấu giá",
    "Ghi nhận thu hoạch",
    "Đánh dấu đã giao",
    "Chuyển sang “Đã phân bổ”",
    "Xác minh nông trại",
    "Mời thành viên",
    "Tắt sản phẩm",
    "Bật sản phẩm",
    "Mở lại",
    "Bắt đầu đánh giá",
    "Khớp ngay",
  ])("leaves the Vietnamese button %j for the user", (label) => {
    expect(leftForUser(button(label))).toBe(label);
  });

  it.each(["Resolve", "Open 6", "Resolved 0", "Market", "Open auctions", "Report an issue", "Offer to several buyers"])(
    "lets the agent press %j, which only opens a form, filters or looks like a verb",
    (label) => {
      expect(leftForUser(button(label))).toBeNull();
    },
  );

  describe("form submit buttons", () => {
    const inForm = (html: string) => element(`<form>${html}</form>`).firstElementChild as HTMLElement;

    it("leaves a form's submit button for the user, whatever its words", () => {
      expect(leftForUser(inForm(`<button type="submit">Add vehicle</button>`))).toBe("Add vehicle");
      expect(leftForUser(inForm(`<button type="submit">Picked up</button>`))).toBe("Picked up");
      expect(leftForUser(inForm(`<input type="submit" value="Add route" />`))).toBe("Add route");
    });

    it("counts a button without a type as a submit button", () => {
      expect(leftForUser(inForm(`<button>Add</button>`))).toBe("Add");
    });

    it("names an icon-only submit button", () => {
      expect(leftForUser(inForm(`<button type="submit"><svg></svg></button>`))).toBe("Submit the form");
    });

    it("lets the agent move to the next step of a form", () => {
      expect(leftForUser(inForm(`<button type="submit">Next: Quantity &amp; price</button>`))).toBeNull();
      expect(leftForUser(inForm(`<button type="submit">Tiếp tục</button>`))).toBeNull();
    });

    it("lets the agent press a plain button inside a form", () => {
      expect(leftForUser(inForm(`<button type="button">Add product</button>`))).toBeNull();
    });

    it("needs a form: a submit button on its own submits nothing", () => {
      expect(leftForUser(button("Add"))).toBeNull();
    });
  });

  it("ignores case and surrounding spaces", () => {
    expect(leftForUser(button("  XÁC NHẬN  "))).toBe("XÁC NHẬN");
  });

  it("needs the verb to be a whole word", () => {
    expect(leftForUser(button("Payment history"))).toBeNull();
    expect(leftForUser(button("Deleted items"))).toBeNull();
  });

  it("looks only at the verb the label starts with", () => {
    expect(leftForUser(button("Xem đơn đã hủy"))).toBeNull();
  });

  it("reads the aria-label of an icon-only button", () => {
    expect(leftForUser(element(`<button aria-label="Xóa lô hàng">🗑</button>`))).toBe("Xóa lô hàng");
  });

  it("covers role=button elements and submit inputs", () => {
    expect(leftForUser(element(`<div role="button">Hủy giữ hàng</div>`))).toBe("Hủy giữ hàng");
    expect(leftForUser(element(`<input type="submit" value="Gửi" />`))).toBe("Gửi");
  });

  it("does not stop links, which only navigate", () => {
    expect(leftForUser(element(`<a href="/buyer/orders">Thanh toán</a>`))).toBeNull();
  });

  it("always leaves an element marked data-agent-confirm for the user, with its own wording", () => {
    expect(leftForUser(element(`<div data-agent-confirm="Đặt cọc 50%">Tiếp tục</div>`))).toBe("Đặt cọc 50%");
    expect(leftForUser(element(`<button data-agent-confirm>Tiếp tục</button>`))).toBe("Tiếp tục");
  });
});

describe("runAgentTurn", () => {
  beforeEach(() => {
    // happy-dom does no layout: give every element a size so the snapshot lists it.
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      () => ({ width: 20, height: 20, top: 0, left: 0, right: 20, bottom: 20, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fills in the form but leaves the button that sends it for the user", async () => {
    document.body.innerHTML = `<form><input type="number" aria-label="Quantity (kg)" /><button type="submit">Declare batch</button></form>`;
    const sent = vi.fn((event: Event) => event.preventDefault());
    document.querySelector("form")!.addEventListener("submit", sent);
    const step = vi.mocked(stepAssistant);
    step
      .mockResolvedValueOnce({
        type: "actions",
        turnId: "t1",
        plan: [],
        sources: [],
        actions: [
          { name: "type", args: { ref: 1, text: "3.000", caption: "Điền số lượng" } },
          { name: "click", args: { ref: 2, caption: "Khai báo lô" } },
        ],
      })
      .mockResolvedValueOnce({ type: "answer", turnId: "t1", plan: [], sources: [], actions: [], answer: "Bạn kiểm tra rồi bấm Declare batch." });
    const log: string[] = [];

    const reply = await runAgentTurn(
      "Khai báo lô 3 tấn",
      [],
      { navigate: () => {}, signal: new AbortController().signal, captionMs: 0 },
      { onAction: (line) => log.push(line), onPlan: () => {}, onNarration: () => {} },
    );

    expect(sent).not.toHaveBeenCalled();
    expect(document.querySelector("input")!.value).toBe("3000");
    // Outlined for the user, and the model is told why nothing was clicked.
    expect(document.querySelector("button")!.hasAttribute("data-cw-handover")).toBe(true);
    const { results } = step.mock.calls[1][0] as { results: ActionResult[] };
    expect(results[0]).toMatchObject({ ok: true });
    expect(results[1]).toMatchObject({ ok: false });
    expect(results[1].error).toContain("left for the user");
    expect(log.at(-1)).toBe("Stopped at the button “Declare batch”: check it, then press it yourself.");
    expect(reply.answer).toContain("Declare batch");
  });

  it("keeps [ref] targets stable across a multi-action batch even when step 1 inserts new buttons above step 2", async () => {
    document.body.innerHTML = `
      <div id="dynamic-slot"></div>
      <button type="button" id="toggle-btn">Show helper</button>
      <input type="text" aria-label="Lot name" id="lot-input" />
      <button type="submit">Save lot</button>
    `;
    document.getElementById("toggle-btn")!.addEventListener("click", () => {
      // Inserts two new buttons BEFORE #lot-input mid-batch!
      document.getElementById("dynamic-slot")!.innerHTML = `<button type="button">Extra 1</button><button type="button">Extra 2</button>`;
    });

    const step = vi.mocked(stepAssistant);
    step
      .mockResolvedValueOnce({
        type: "actions",
        turnId: "t2",
        plan: ["Mở gợi ý", "Điền tên lô", "Bàn giao nút lưu"],
        sources: [],
        actions: [
          { name: "click", args: { ref: 1, step: 1, caption: "Mở gợi ý" } },
          { name: "type", args: { ref: 2, text: "Xoài Thuận Nam", step: 2, caption: "Điền tên lô" } },
          { name: "handover", args: { ref: 3, step: 3, caption: "Mời bạn bấm Lưu" } },
        ],
      })
      .mockResolvedValueOnce({
        type: "answer",
        turnId: "t2",
        plan: ["Mở gợi ý", "Điền tên lô", "Bàn giao nút lưu"],
        sources: [],
        actions: [],
        answer: "Đã điền tên lô, mời bạn bấm Save lot.",
      });

    const handovers: string[] = [];
    await runAgentTurn(
      "Điền lô xoài",
      [],
      { navigate: () => {}, signal: new AbortController().signal, captionMs: 0, speed: "instant" },
      { onAction: () => {}, onPlan: () => {}, onNarration: () => {}, onHandover: (lbl) => handovers.push(lbl) },
    );

    expect((document.getElementById("lot-input") as HTMLInputElement).value).toBe("Xoài Thuận Nam");
    expect(handovers).toEqual(["Save lot"]);
    expect(document.querySelector("button[type=submit]")!.hasAttribute("data-cw-handover")).toBe(true);
  });
});

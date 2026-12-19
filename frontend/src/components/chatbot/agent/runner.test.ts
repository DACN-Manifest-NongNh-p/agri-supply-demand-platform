// @vitest-environment happy-dom
// The agent's safety gate: buttons whose effect matters must wait for the user's consent.
import { afterEach, describe, expect, it } from "vitest";
import { needsConfirmation } from "./runner";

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

describe("needsConfirmation", () => {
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
  ])("asks before clicking the Vietnamese button %j", (label) => {
    expect(needsConfirmation(button(label))).toBe(label);
  });

  it.each(["Place bid", "Confirm", "Pay now", "Delete", "Submit", "Sign out", "Reserve lot"])(
    "asks before clicking the English button %j",
    (label) => {
      expect(needsConfirmation(button(label))).toBe(label);
    },
  );

  it.each(["Xem chi tiết", "Tìm kiếm", "Bộ lọc", "Trang chủ", "Tải thêm", "Next page"])(
    "does not ask for the harmless button %j",
    (label) => {
      expect(needsConfirmation(button(label))).toBeNull();
    },
  );

  it("ignores case and surrounding spaces", () => {
    expect(needsConfirmation(button("  XÁC NHẬN  "))).toBe("XÁC NHẬN");
  });

  it("needs the verb to be a whole word", () => {
    expect(needsConfirmation(button("Payment history"))).toBeNull();
    expect(needsConfirmation(button("Deleted items"))).toBeNull();
  });

  it("looks only at the verb the label starts with", () => {
    expect(needsConfirmation(button("Xem đơn đã hủy"))).toBeNull();
  });

  it("reads the aria-label of an icon-only button", () => {
    expect(needsConfirmation(element(`<button aria-label="Xóa lô hàng">🗑</button>`))).toBe("Xóa lô hàng");
  });

  it("covers role=button elements and submit inputs", () => {
    expect(needsConfirmation(element(`<div role="button">Hủy giữ hàng</div>`))).toBe("Hủy giữ hàng");
    expect(needsConfirmation(element(`<input type="submit" value="Gửi" />`))).toBe("Gửi");
  });

  it("does not stop links, which only navigate", () => {
    expect(needsConfirmation(element(`<a href="/buyer/orders">Thanh toán</a>`))).toBeNull();
  });

  it("always asks for an element marked data-agent-confirm, with its own wording", () => {
    expect(needsConfirmation(element(`<div data-agent-confirm="Đặt cọc 50%">Tiếp tục</div>`))).toBe("Đặt cọc 50%");
    expect(needsConfirmation(element(`<button data-agent-confirm>Tiếp tục</button>`))).toBe("Tiếp tục");
  });
});

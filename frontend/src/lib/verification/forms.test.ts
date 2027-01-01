import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { addressLine, maskId, provinceOf, refusedFile, validPhone, validTaxCode } from "./forms";

describe("verification forms", () => {
  it("matches a province as the map service writes it", () => {
    expect(provinceOf("Thành phố Hồ Chí Minh")).toBe("Ho Chi Minh City");
    expect(provinceOf("TP. Hồ Chí Minh")).toBe("Ho Chi Minh City");
    expect(provinceOf("Tỉnh Đồng Tháp")).toBe("Dong Thap");
    expect(provinceOf("Hà Nội")).toBe("Ha Noi");
    expect(provinceOf("Somewhere")).toBe("Somewhere");
  });

  it("accepts phone numbers and tax codes as people type them", () => {
    expect(["0912 345 678", "+84912345678"].every(validPhone)).toBe(true);
    expect(["912345678", "0912"].some(validPhone)).toBe(false);
    expect(["1401234567", "1401234567-001", "1401234567001"].every(validTaxCode)).toBe(true);
    expect(["140123456", "1401234567-1"].some(validTaxCode)).toBe(false);
  });

  it("hides an identity number and a ward standing in for the street", () => {
    expect(maskId("087091234312")).toBe("•••••••••312");
    expect(addressLine("Xã Mỹ Xương", "Xã Mỹ Xương", "Dong Thap")).toBe("Xã Mỹ Xương, Dong Thap");
  });

  it("puts a refused file under its own box, and leaves other failures alone", () => {
    expect((refusedFile(new ApiError("Too large", 413), "documents.X") as ApiError).fields).toEqual({ "documents.X": "Too large" });
    const offline = new Error("offline");
    expect(refusedFile(offline, "documents.X")).toBe(offline);
  });
});

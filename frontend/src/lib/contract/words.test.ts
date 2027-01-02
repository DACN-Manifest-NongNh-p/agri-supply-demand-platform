import { describe, expect, it } from "vitest";
import { fullTerms } from "./api";
import { changedFields } from "./termFields";
import { dongInWords } from "./words";

describe("dongInWords", () => {
  it("writes contract values as Vietnamese says them", () => {
    expect(dongInWords(87_000_000)).toBe("Tám mươi bảy triệu đồng");
    expect(dongInWords(50_856_000)).toBe("Năm mươi triệu tám trăm năm mươi sáu nghìn đồng");
    expect(dongInWords(1_005_021)).toBe("Một triệu không trăm linh năm nghìn không trăm hai mươi mốt đồng");
    expect(dongInWords(2_000_000_015)).toBe("Hai tỷ không trăm mười lăm đồng");
    expect(dongInWords(0)).toBe("Không đồng");
  });
});

describe("changedFields", () => {
  it("names only what differs between two versions", () => {
    const before = fullTerms({ acceptance: { criteria: ["Loại 1"], tolerancePercent: 3, acceptanceWindow: "24 giờ" } } as never);
    const after = fullTerms({ acceptance: { criteria: ["Loại 1"], tolerancePercent: 2, acceptanceWindow: "24 giờ" } } as never);
    expect(changedFields(after, before)).toEqual(["acceptance.tolerancePercent"]);
    expect(changedFields(after, after)).toEqual([]);
  });
});

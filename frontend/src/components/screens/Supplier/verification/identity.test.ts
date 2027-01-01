// What SUP-02 asks before the supplier's profile can be sent.
import { describe, expect, it } from "vitest";
import type { Area, SupplierProfile, SupplierProfileInput } from "@/lib/verification/types";
import { areaDraft, areaErrors, hectaresOf, identityErrors, legalChanged } from "./identity";

const file = new File(["x"], "paper.jpg", { type: "image/jpeg" });
const profile = { documents: [], supplierType: "INDIVIDUAL_FARMER", legalName: "Nguyen Van Hoa", identityDocNo: "087091234312" } as unknown as SupplierProfile;
const draft: SupplierProfileInput = { supplierType: "INDIVIDUAL_FARMER", legalName: "Nguyen Van Hoa", address: "", contactName: "", contactPhone: "0912 345 678", contactEmail: "", representative: "", taxCode: "", businessRegNo: "", identityDocNo: "087091234312" };

describe("supplier verification", () => {
  it("needs only the citizen ID of an individual", () => {
    expect(identityErrors(draft, { IDENTITY_CARD: file }, profile)).toEqual({});
    expect(Object.keys(identityErrors(draft, {}, profile))).toEqual(["documents.IDENTITY_CARD"]);
  });

  it("asks an organisation for its tax code, representative and registration", () => {
    const found = identityErrors({ ...draft, supplierType: "COOPERATIVE" }, { IDENTITY_CARD: file }, profile);
    expect(Object.keys(found).sort()).toEqual(["documents.COOPERATIVE_CERT", "representative", "taxCode"]);
  });

  it("does not ask for a land paper, but a growing area code needs its certificate", () => {
    const area = { ...areaDraft(null), province: "Dong Thap", ward: "My Xuong", hectares: "2,5" };
    expect(areaErrors(area, {}, null)).toEqual({});
    expect(Object.keys(areaErrors({ ...area, puc: "VN-DTOR-0042" }, {}, null))).toEqual(["area.documents.PUC_CERTIFICATE"]);
    const papers = { documents: [{ documentType: "PUC_CERTIFICATE", status: "PENDING" }] } as unknown as Area;
    expect(areaErrors({ ...area, puc: "VN-DTOR-0042" }, {}, papers)).toEqual({});
  });

  it("reads a size written either way", () => {
    expect([hectaresOf("2,5"), hectaresOf("2.5"), hectaresOf("0"), hectaresOf("two"), hectaresOf("")]).toEqual([2.5, 2.5, null, null, null]);
  });

  it("starts a new review for a legal detail, not for the phone number", () => {
    expect(legalChanged({ ...draft, contactPhone: "0999999999" }, profile)).toBe(false);
    expect(legalChanged({ ...draft, legalName: "Nguyen Van Binh" }, profile)).toBe(true);
  });
});

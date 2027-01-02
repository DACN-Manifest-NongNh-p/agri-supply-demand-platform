// The buyer's warehouses (BUY-03): the default one, their address line, zone and checks.
import { describe, expect, it } from "vitest";
import { formatAddress } from "../data/mockBuyer";
import { addressErrors } from "./addressDraft";
import { zoneForProvince } from "./catalog";
import { getBuyerData, makeDefaultAddress } from "./store";
import { PROVINCES } from "@/lib/verification/labels";

describe("delivery points", () => {
  it("moves the new default to the front and keeps the others", () => {
    const before = getBuyerData().addresses;
    makeDefaultAddress(before[1].id);
    const after = getBuyerData().addresses;
    expect(after[0].id).toBe(before[1].id);
    expect(after).toHaveLength(before.length);
  });

  it("keeps the district of an address saved before districts were abolished", () => {
    const address = { label: "Old store", street: "1 Le Loi", ward: "Ben Nghe", province: "Ho Chi Minh City", contactName: "An", phone: "0903112458", receivingHours: "07:00–17:00" };
    expect(formatAddress(address)).toBe("1 Le Loi, Ben Nghe, Ho Chi Minh City");
    expect(formatAddress({ ...address, district: "District 1" })).toBe("1 Le Loi, Ben Nghe, District 1, Ho Chi Minh City");
  });

  it("gives a zone only to provinces that have one", () => {
    expect(zoneForProvince("Ho Chi Minh City")).toBe("SE-HCM");
    expect(zoneForProvince("Da Nang")).toBeUndefined();
    expect(PROVINCES.filter(zoneForProvince).length).toBeLessThan(PROVINCES.length);
  });

  it("asks for what is missing, a free name, a phone number and hours in order", () => {
    const draft = { label: "Main", street: "1 Le Loi", ward: "Ben Nghe", province: "Ho Chi Minh City", contactName: "An", phone: "0903 112 458", note: "", from: "07:00", to: "17:00" };
    expect(addressErrors(draft, ["Other"])).toEqual({});
    expect(Object.keys(addressErrors({ ...draft, ward: " ", phone: "123", to: "06:00" }, ["main"])).sort()).toEqual(["label", "phone", "to", "ward"]);
  });
});

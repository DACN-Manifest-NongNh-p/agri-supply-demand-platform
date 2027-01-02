import { expect, it } from "vitest";
import { mechanismOf } from "./mechanismHash";

it("opens a way to trade only for its own address", () => {
  expect(mechanismOf("#auction")).toBe("auction");
  expect(mechanismOf("#how-it-works")).toBeUndefined();
  expect(mechanismOf("")).toBeUndefined();
});

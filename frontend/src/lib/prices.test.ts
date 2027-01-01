import { describe, expect, it } from "vitest";
import type { ClearingPrice } from "@/components/screens/Buyer/model/types";
import { priceTrends } from "./prices";

const price = (crop: string, at: number) => ({ sessionCode: `S${at}`, crop, grade: "A", zone: "HCM", price: 20_000 + at, volume: 100, at }) as ClearingPrice;

describe("price trends", () => {
  it("keeps the last 8 sessions, oldest first", () => {
    const [trend] = priceTrends([10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((at) => price("Mango", at)), []);
    expect(trend.points.map(({ at }) => at)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("puts the supplier's own products first, then the latest, three in all", () => {
    const trends = priceTrends([price("Xoài", 1), price("Chuối", 2), price("Cam", 3), price("Bưởi", 4)], [{ name: "xoai" }]);
    expect(trends.map(({ crop }) => crop)).toEqual(["Xoài", "Bưởi", "Cam"]);
  });
});

import { expect, test } from "vitest";
import { awardTotals } from "./totals";

const offer = (agreedQuantity: number, agreedPrice: number) => ({ agreedQuantity, agreedPrice });

test("adds the chosen proposals and compares them with the need", () => {
  expect(awardTotals([offer(5000, 28000), offer(4000, 29000)], { quantity: 8000 })).toEqual({ count: 2, quantity: 9000, amount: 256_000_000, difference: 1000 });
  expect(awardTotals([offer(5000, 28000)], { quantity: 8000 }).difference).toBe(-3000);
});

test("counts what is already awarded when a replacement is chosen", () => {
  expect(awardTotals([offer(3000, 30000)], { quantity: 8000 }, 5000).difference).toBe(0);
});

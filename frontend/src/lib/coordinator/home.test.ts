// COO-01: the session an order waits for, and the figures of a session that ran.
import { describe, expect, it } from "vitest";
import { sessionLines } from "./home";

const slots = [
  { code: "S1", cutoff: 50, scheduled: 60 },
  { code: "S2", cutoff: 150, scheduled: 160 },
  { code: "S3", cutoff: 250, scheduled: 260 },
];

describe("sessions of the day", () => {
  it("gives an order to the first session that closes after it was placed", () => {
    const lines = sessionLines(slots, [{ code: "S1", status: "COMPLETED", buyOrders: 4, sellOrders: 3, matchedQuantity: 900 }], [{ side: "BUY", at: 100 }, { side: "SELL", at: 155 }], 157);
    expect(lines.map(({ state, buy, sell }) => [state, buy, sell])).toEqual([["matched", 4, 3], ["closed", 1, 0], ["open", 0, 1]]);
    expect(lines[0].matchedKg).toBe(900);
  });

  it("shows no figures for a session that passed without a result", () => {
    expect(sessionLines(slots, [], [], 70)[0]).toMatchObject({ state: "none", buy: null, matchedKg: null });
  });
});

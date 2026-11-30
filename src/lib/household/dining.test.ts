import { describe, expect, it } from "vitest";
import { dinnerChargeOn, dinnersOut, isDinnerCharge } from "./dining";
import type { DiningCharge } from "./types";

const charge = (over: Partial<DiningCharge>): DiningCharge => ({
  id: Math.random().toString(36),
  day: "2026-11-30",
  merchant: "Lupa",
  amount: 64.2,
  account: "Chase Freedom Flex",
  ...over,
});
// A local wall-clock time on 30 Nov, as an ISO timestamp.
const at = (h: number, m = 0) => new Date(2026, 10, 30, h, m).toISOString();

describe("isDinnerCharge", () => {
  it("uses the purchase time when the bank gives one", () => {
    expect(isDinnerCharge(charge({ at: at(19, 30), amount: 12 }))).toBe(true);
    expect(isDinnerCharge(charge({ at: at(16) }))).toBe(true);
    expect(isDinnerCharge(charge({ at: at(12, 30), amount: 80 }))).toBe(false);
    expect(isDinnerCharge(charge({ at: at(15, 59) }))).toBe(false);
  });

  it("falls back to the amount when there is no time", () => {
    expect(isDinnerCharge(charge({ amount: 30 }))).toBe(true);
    expect(isDinnerCharge(charge({ amount: 29.99 }))).toBe(false);
  });

  it("ignores refunds", () => {
    expect(isDinnerCharge(charge({ amount: -40 }))).toBe(false);
    expect(isDinnerCharge(charge({ amount: -40, at: at(20) }))).toBe(false);
  });
});

describe("dinnerChargeOn", () => {
  it("picks the largest dinner charge on that day only", () => {
    const charges = [
      charge({ id: "a", amount: 35 }),
      charge({ id: "b", amount: 70 }),
      charge({ id: "c", amount: 90, day: "2026-11-29" }),
      charge({ id: "d", amount: 200, at: at(13) }),
    ];
    expect(dinnerChargeOn("2026-11-30", charges)?.id).toBe("b");
    expect(dinnerChargeOn("2026-11-28", charges)).toBeUndefined();
  });
});

describe("dinnersOut", () => {
  it("gives one charge per night, newest first, skipping lunches", () => {
    const charges = [
      charge({ id: "old", day: "2026-11-20", amount: 50 }),
      charge({ id: "new", day: "2026-11-29", amount: 45 }),
      charge({ id: "new2", day: "2026-11-29", amount: 31 }),
      charge({ id: "lunch", day: "2026-11-25", amount: 14 }),
    ];
    expect(dinnersOut(charges).map((c) => c.id)).toEqual(["new", "old"]);
  });
});

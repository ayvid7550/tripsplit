import { describe, it, expect } from "vitest";
import { equalSplit, exactSplit } from "../splits";

const sum = (amounts: { amountCents: number }[]) =>
  amounts.reduce((acc, a) => acc + a.amountCents, 0);

describe("equalSplit", () => {
  it("divides evenly when the total is a multiple of n", () => {
    expect(equalSplit(300, ["a", "b", "c"])).toEqual([
      { memberId: "a", amountCents: 100 },
      { memberId: "b", amountCents: 100 },
      { memberId: "c", amountCents: 100 },
    ]);
  });

  it("handles rounding so shares sum exactly to the total", () => {
    // 100 / 3 -> base 33, remainder 1 -> first gets 34
    const shares = equalSplit(100, ["a", "b", "c"]);
    expect(sum(shares)).toBe(100);
    expect(shares).toEqual([
      { memberId: "a", amountCents: 34 },
      { memberId: "b", amountCents: 33 },
      { memberId: "c", amountCents: 33 },
    ]);
  });

  it("distributes the remainder one cent at a time to the first members", () => {
    // 1 cent split among 3 -> [1, 0, 0]
    expect(equalSplit(1, ["a", "b", "c"])).toEqual([
      { memberId: "a", amountCents: 1 },
      { memberId: "b", amountCents: 0 },
      { memberId: "c", amountCents: 0 },
    ]);
  });

  it("always sums to the total for a range of inputs", () => {
    for (let total = 0; total <= 500; total++) {
      for (const n of [1, 2, 3, 4, 5, 6, 7, 11]) {
        const ids = Array.from({ length: n }, (_, i) => `m${i}`);
        const shares = equalSplit(total, ids);
        expect(sum(shares)).toBe(total);
        expect(shares).toHaveLength(n);
      }
    }
  });

  it("returns zero shares for a zero total", () => {
    expect(equalSplit(0, ["a", "b"])).toEqual([
      { memberId: "a", amountCents: 0 },
      { memberId: "b", amountCents: 0 },
    ]);
  });

  it("rejects an empty participant list", () => {
    expect(() => equalSplit(100, [])).toThrow();
  });

  it("rejects a non-integer or negative total", () => {
    expect(() => equalSplit(100.5, ["a"])).toThrow();
    expect(() => equalSplit(-1, ["a"])).toThrow();
  });
});

describe("exactSplit", () => {
  it("accepts exact amounts that sum to the total", () => {
    expect(exactSplit(1000, { a: 400, b: 600 })).toEqual([
      { memberId: "a", amountCents: 400 },
      { memberId: "b", amountCents: 600 },
    ]);
  });

  it("drops zero amounts", () => {
    expect(exactSplit(1000, { a: 1000, b: 0 })).toEqual([
      { memberId: "a", amountCents: 1000 },
    ]);
  });

  it("rejects when amounts do not sum exactly to the total", () => {
    expect(() => exactSplit(1000, { a: 400, b: 500 })).toThrow();
    expect(() => exactSplit(1000, { a: 1001 })).toThrow();
    expect(() => exactSplit(1000, {})).toThrow();
  });

  it("rejects negative or non-integer amounts", () => {
    expect(() => exactSplit(1000, { a: -100, b: 1100 })).toThrow();
    expect(() => exactSplit(1000, { a: 500.5, b: 499.5 })).toThrow();
  });
});

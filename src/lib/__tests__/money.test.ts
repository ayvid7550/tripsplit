import { describe, it, expect } from "vitest";
import { toCents, fromCents, formatMoney } from "../money";

describe("toCents", () => {
  it("parses plain decimals", () => {
    expect(toCents("1234.56")).toBe(123456);
    expect(toCents("0.01")).toBe(1);
    expect(toCents("0")).toBe(0);
    expect(toCents("100")).toBe(10000);
  });

  it("handles one decimal place", () => {
    expect(toCents("1234.5")).toBe(123450);
  });

  it("handles thousands separators and currency symbols", () => {
    expect(toCents("1,234.56")).toBe(123456);
    expect(toCents("₹1,234.56")).toBe(123456);
    expect(toCents("$9,000.00")).toBe(900000);
  });

  it("handles negative values", () => {
    expect(toCents("-12.34")).toBe(-1234);
  });

  it("accepts numeric input", () => {
    expect(toCents(12.34)).toBe(1234);
    expect(toCents(9000)).toBe(900000);
  });

  it("rejects malformed input", () => {
    expect(() => toCents("abc")).toThrow();
    expect(() => toCents("1.234")).toThrow();
    expect(() => toCents("")).toThrow();
  });
});

describe("fromCents", () => {
  it("formats plain decimals", () => {
    expect(fromCents(123456)).toBe("1234.56");
    expect(fromCents(1)).toBe("0.01");
    expect(fromCents(0)).toBe("0.00");
  });

  it("round-trips with toCents", () => {
    const values = ["0.01", "1234.56", "99999.99", "12.30"];
    for (const v of values) {
      expect(fromCents(toCents(v))).toBe(v);
    }
  });
});

describe("formatMoney", () => {
  it("formats INR with symbol and grouping", () => {
    expect(formatMoney(900000, "INR")).toBe("₹9,000.00");
    expect(formatMoney(123456, "INR")).toBe("₹1,234.56");
  });

  it("formats USD", () => {
    expect(formatMoney(123456, "USD")).toBe("$1,234.56");
  });
});

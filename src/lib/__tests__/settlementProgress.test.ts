import { describe, it, expect } from "vitest";
import {
  countSettled,
  isSettlementPaid,
  settlementKey,
  toggleSettlementKey,
} from "../settlementProgress";
import type { SettlementTransaction } from "../types";

const payment: SettlementTransaction = {
  fromMemberId: "m-karan",
  toMemberId: "m-aman",
  amountCents: 287500,
};

describe("settlementProgress", () => {
  it("builds a stable from|to|amount key", () => {
    expect(settlementKey(payment)).toBe("m-karan|m-aman|287500");
  });

  it("adds a key when marking a payment paid", () => {
    expect(toggleSettlementKey([], payment)).toEqual(["m-karan|m-aman|287500"]);
    expect(isSettlementPaid(toggleSettlementKey([], payment), payment)).toBe(true);
  });

  it("removes a key when un-marking a payment", () => {
    expect(toggleSettlementKey(["m-karan|m-aman|287500"], payment)).toEqual([]);
  });

  it("does not mutate the input list or create duplicates", () => {
    const original = ["m-karan|m-aman|287500"];
    expect(toggleSettlementKey(original, payment)).toEqual([]);
    expect(original).toEqual(["m-karan|m-aman|287500"]);

    const twice = toggleSettlementKey(toggleSettlementKey([], payment), payment);
    expect(twice).toEqual([]);
  });

  it("counts only transactions that are marked paid", () => {
    const other: SettlementTransaction = {
      fromMemberId: "m-riya",
      toMemberId: "m-aman",
      amountCents: 77500,
    };
    expect(countSettled([], [payment, other])).toBe(0);
    expect(countSettled([settlementKey(payment)], [payment, other])).toBe(1);
    expect(
      countSettled([settlementKey(payment), settlementKey(other)], [payment, other])
    ).toBe(2);
  });

  it("distinguishes payments with a different amount", () => {
    const differentAmount = { ...payment, amountCents: 1 };
    expect(isSettlementPaid([settlementKey(payment)], differentAmount)).toBe(false);
  });
});

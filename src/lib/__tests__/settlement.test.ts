import { describe, it, expect } from "vitest";
import {
  computeNetBalances,
  computeSettlement,
  expenseSplits,
  minimizeTransactions,
  type Balance,
} from "../settlement";
import { makeExpense, makeMember } from "./factories";

const members = [
  makeMember("a"),
  makeMember("b"),
  makeMember("c"),
  makeMember("d"),
];

const balanceOf = (balances: Balance[], id: string) =>
  balances.find((b) => b.memberId === id)!;

describe("expenseSplits", () => {
  it("equal-splits among active members", () => {
    const expense = makeExpense("e1", { amountCents: 300, date: "2026-01-02" });
    const shares = expenseSplits(expense, members.slice(0, 3));
    expect(shares).toEqual([
      { memberId: "a", amountCents: 100 },
      { memberId: "b", amountCents: 100 },
      { memberId: "c", amountCents: 100 },
    ]);
  });

  it("respects exact split", () => {
    const expense = makeExpense("e1", {
      amountCents: 1000,
      splitType: "exact",
      exactAmounts: { a: 600, b: 400 },
    });
    expect(expenseSplits(expense, members)).toEqual([
      { memberId: "a", amountCents: 600 },
      { memberId: "b", amountCents: 400 },
    ]);
  });

  it("returns no shares when nobody is active on the expense date", () => {
    // Everyone joined after the expense date and none are explicitly included.
    const late = members
      .slice(0, 3)
      .map((m) => makeMember(m.id, { joinedAt: "2026-02-01T09:00:00.000Z" }));
    const expense = makeExpense("e1", { amountCents: 300, date: "2026-01-02" });
    expect(expenseSplits(expense, late)).toEqual([]);
  });

  it("excludes a member added after the expense was recorded (same day)", () => {
    const sameDay = [
      makeMember("aman", { joinedAt: "2026-01-02T08:00:00.000Z" }),
      makeMember("neha", { joinedAt: "2026-01-02T15:00:00.000Z" }),
    ];
    const expense = makeExpense("e1", {
      amountCents: 200,
      date: "2026-01-02",
      createdAt: "2026-01-02T10:00:00.000Z",
    });
    expect(expenseSplits(expense, sameDay)).toEqual([
      { memberId: "aman", amountCents: 200 },
    ]);
  });

  it("includes a member who joined before the expense was recorded", () => {
    const sameDay = [
      makeMember("aman", { joinedAt: "2026-01-02T08:00:00.000Z" }),
      makeMember("neha", { joinedAt: "2026-01-02T11:00:00.000Z" }),
    ];
    const expense = makeExpense("e1", {
      amountCents: 200,
      date: "2026-01-02",
      createdAt: "2026-01-02T12:00:00.000Z",
    });
    expect(expenseSplits(expense, sameDay)).toEqual([
      { memberId: "aman", amountCents: 100 },
      { memberId: "neha", amountCents: 100 },
    ]);
  });

  it("explicit include still overrides the recorded-after rule", () => {
    const sameDay = [
      makeMember("aman", { joinedAt: "2026-01-02T08:00:00.000Z" }),
      makeMember("neha", { joinedAt: "2026-01-02T15:00:00.000Z" }),
    ];
    const expense = makeExpense("e1", {
      amountCents: 200,
      date: "2026-01-02",
      createdAt: "2026-01-02T10:00:00.000Z",
      explicitIncludeIds: ["neha"],
    });
    expect(expenseSplits(expense, sameDay)).toEqual([
      { memberId: "aman", amountCents: 100 },
      { memberId: "neha", amountCents: 100 },
    ]);
  });

  it("excludes a backdated expense dated before the member joined", () => {
    const backdatedMembers = [
      makeMember("aman", { joinedAt: "2026-01-01T08:00:00.000Z" }),
      makeMember("neha", { joinedAt: "2026-01-04T10:00:00.000Z" }),
    ];
    const expense = makeExpense("e1", {
      amountCents: 200,
      date: "2026-01-02",
      createdAt: "2026-01-06T10:00:00.000Z",
    });
    expect(expenseSplits(expense, backdatedMembers)).toEqual([
      { memberId: "aman", amountCents: 200 },
    ]);
  });
});

describe("computeNetBalances", () => {
  it("payer's own share is not owed to themselves", () => {
    // A pays 100, split equally A+B: A owes 50, B owes 50.
    const expense = makeExpense("e1", {
      amountCents: 100,
      paidByMemberId: "a",
      splitType: "exact",
      exactAmounts: { a: 50, b: 50 },
    });
    const balances = computeNetBalances(members.slice(0, 2), [expense]);
    expect(balanceOf(balances, "a").netCents).toBe(50);
    expect(balanceOf(balances, "b").netCents).toBe(-50);
    // A never appears as paying themselves in settlement
    const txs = minimizeTransactions(balances);
    expect(txs).toEqual([{ fromMemberId: "b", toMemberId: "a", amountCents: 50 }]);
  });

  it("only splits among the selected members (partial split)", () => {
    const expense = makeExpense("e1", {
      amountCents: 200,
      paidByMemberId: "a",
      splitType: "exact",
      exactAmounts: { b: 200 },
    });
    const balances = computeNetBalances(members, [expense]);
    // A paid 200, consumed 0 -> +200. B consumed 200 -> -200. Others 0.
    expect(balanceOf(balances, "a").netCents).toBe(200);
    expect(balanceOf(balances, "b").netCents).toBe(-200);
    expect(balanceOf(balances, "c").netCents).toBe(0);
    expect(balanceOf(balances, "d").netCents).toBe(0);
  });

  it("sums paid and owed correctly across multiple expenses", () => {
    const e1 = makeExpense("e1", {
      amountCents: 900,
      paidByMemberId: "a",
      splitType: "exact",
      exactAmounts: { a: 300, b: 300, c: 300 },
    });
    const e2 = makeExpense("e2", {
      amountCents: 240,
      paidByMemberId: "b",
      splitType: "exact",
      exactAmounts: { a: 80, b: 80, c: 80 },
    });
    const balances = computeNetBalances(members.slice(0, 3), [e1, e2]);

    expect(balanceOf(balances, "a")).toMatchObject({
      paidCents: 900,
      owedCents: 380,
      netCents: 520,
    });
    expect(balanceOf(balances, "b")).toMatchObject({
      paidCents: 240,
      owedCents: 380,
      netCents: -140,
    });
    expect(balanceOf(balances, "c")).toMatchObject({
      paidCents: 0,
      owedCents: 380,
      netCents: -380,
    });
  });
});

describe("minimizeTransactions", () => {
  it("returns nothing when everyone is settled", () => {
    const balances = members.map((m) => ({
      memberId: m.id,
      paidCents: 0,
      owedCents: 0,
      netCents: 0,
    }));
    expect(minimizeTransactions(balances)).toEqual([]);
  });

  it("settles a simple two-person debt", () => {
    const balances: Balance[] = [
      { memberId: "a", paidCents: 100, owedCents: 0, netCents: 100 },
      { memberId: "b", paidCents: 0, owedCents: 100, netCents: -100 },
    ];
    expect(minimizeTransactions(balances)).toEqual([
      { fromMemberId: "b", toMemberId: "a", amountCents: 100 },
    ]);
  });

  it("collapses circular debts (A->B->C->A) into nothing", () => {
    // A pays 50 for B, B pays 50 for C, C pays 50 for A.
    const e1 = makeExpense("e1", {
      amountCents: 50,
      paidByMemberId: "a",
      splitType: "exact",
      exactAmounts: { b: 50 },
    });
    const e2 = makeExpense("e2", {
      amountCents: 50,
      paidByMemberId: "b",
      splitType: "exact",
      exactAmounts: { c: 50 },
    });
    const e3 = makeExpense("e3", {
      amountCents: 50,
      paidByMemberId: "c",
      splitType: "exact",
      exactAmounts: { a: 50 },
    });
    const balances = computeNetBalances(members.slice(0, 3), [e1, e2, e3]);
    expect(balances.map((b) => b.netCents)).toEqual([0, 0, 0]);
    expect(minimizeTransactions(balances)).toEqual([]);
  });

  it("minimizes a one-creditor, many-debtor situation", () => {
    const balances: Balance[] = [
      { memberId: "a", paidCents: 490, owedCents: 0, netCents: 490 },
      { memberId: "b", paidCents: 0, owedCents: 170, netCents: -170 },
      { memberId: "c", paidCents: 0, owedCents: 290, netCents: -290 },
      { memberId: "d", paidCents: 0, owedCents: 30, netCents: -30 },
    ];
    const txs = minimizeTransactions(balances);
    expect(txs).toHaveLength(3);
    // Every debtor pays only the single creditor.
    for (const tx of txs) expect(tx.toMemberId).toBe("a");
    // Amounts sum to the total debt.
    expect(txs.reduce((s, t) => s + t.amountCents, 0)).toBe(490);
  });

  it("is deterministic (stable ordering by balance then id)", () => {
    const balances: Balance[] = [
      { memberId: "a", paidCents: 0, owedCents: 50, netCents: -50 },
      { memberId: "b", paidCents: 50, owedCents: 0, netCents: 50 },
      { memberId: "c", paidCents: 0, owedCents: 50, netCents: -50 },
      { memberId: "d", paidCents: 50, owedCents: 0, netCents: 50 },
    ];
    const first = minimizeTransactions(balances);
    const second = minimizeTransactions(balances);
    expect(first).toEqual(second);
  });

  it("never produces a transaction to or from a zero-balance member", () => {
    const balances: Balance[] = [
      { memberId: "a", paidCents: 100, owedCents: 0, netCents: 100 },
      { memberId: "b", paidCents: 0, owedCents: 100, netCents: -100 },
      { memberId: "c", paidCents: 0, owedCents: 0, netCents: 0 },
    ];
    const txs = minimizeTransactions(balances);
    const ids = new Set(txs.flatMap((t) => [t.fromMemberId, t.toMemberId]));
    expect(ids.has("c")).toBe(false);
  });

  it("finds the exact minimum using zero-sum groups (greedy counterexample)", () => {
    const balances: Balance[] = [
      { memberId: "a", paidCents: 0, owedCents: 0, netCents: -3 },
      { memberId: "b", paidCents: 0, owedCents: 0, netCents: 7 },
      { memberId: "c", paidCents: 0, owedCents: 0, netCents: -5 },
      { memberId: "d", paidCents: 0, owedCents: 0, netCents: -4 },
      { memberId: "e", paidCents: 0, owedCents: 0, netCents: 5 },
    ];
    const txs = minimizeTransactions(balances);
    expect(txs).toHaveLength(3);

    const remaining = new Map(balances.map((b) => [b.memberId, b.netCents]));
    for (const tx of txs) {
      remaining.set(
        tx.fromMemberId,
        (remaining.get(tx.fromMemberId) ?? 0) + tx.amountCents
      );
      remaining.set(
        tx.toMemberId,
        (remaining.get(tx.toMemberId) ?? 0) - tx.amountCents
      );
    }
    for (const value of remaining.values()) expect(value).toBe(0);
  });
});

describe("computeSettlement", () => {
  it("produces balances that net to zero and valid transactions", () => {
    const e1 = makeExpense("e1", {
      amountCents: 900,
      paidByMemberId: "a",
      splitType: "exact",
      exactAmounts: { a: 300, b: 300, c: 300 },
    });
    const { balances, transactions } = computeSettlement(
      members.slice(0, 3),
      [e1]
    );
    expect(balances.reduce((s, b) => s + b.netCents, 0)).toBe(0);

    // Applying the transactions should zero every balance.
    const remaining = new Map(balances.map((b) => [b.memberId, b.netCents]));
    for (const tx of transactions) {
      remaining.set(
        tx.fromMemberId,
        (remaining.get(tx.fromMemberId) ?? 0) + tx.amountCents
      );
      remaining.set(
        tx.toMemberId,
        (remaining.get(tx.toMemberId) ?? 0) - tx.amountCents
      );
    }
    for (const v of remaining.values()) expect(v).toBe(0);
  });
});

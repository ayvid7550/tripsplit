import { describe, it, expect } from "vitest";
import { buildDailySeries, buildMemberBreakdown } from "../analytics";
import { computeNetBalances } from "../settlement";
import { makeExpense, makeMember } from "./factories";

const members = [
  makeMember("a", { joinedAt: "2026-01-01T09:00:00.000Z" }),
  makeMember("b", { joinedAt: "2026-01-01T09:00:00.000Z" }),
  makeMember("c", { joinedAt: "2026-01-01T09:00:00.000Z" }),
];

describe("buildDailySeries", () => {
  it("is safe with empty input", () => {
    expect(buildDailySeries([], [])).toEqual({ memberIds: [], points: [] });
    expect(buildDailySeries(members, [])).toEqual({
      memberIds: ["a", "b", "c"],
      points: [],
    });
  });

  it("aggregates same-day expenses and cumulative spend matches the total", () => {
    const expenses = [
      makeExpense("e1", { amountCents: 1000, date: "2026-01-01", paidByMemberId: "a" }),
      makeExpense("e2", { amountCents: 500, date: "2026-01-01", paidByMemberId: "b" }),
      makeExpense("e3", { amountCents: 300, date: "2026-01-02", paidByMemberId: "c" }),
    ];
    const series = buildDailySeries(members, expenses);

    expect(series.points.map((p) => p.date)).toEqual([
      "2026-01-01",
      "2026-01-02",
    ]);
    expect(series.points[0].cumulativeSpendCents).toBe(1500);
    expect(series.points[1].cumulativeSpendCents).toBe(1800);
    expect(series.points.at(-1)!.cumulativeSpendCents).toBe(
      expenses.reduce((sum, e) => sum + e.amountCents, 0)
    );
  });

  it("a member's final running balance equals their final net balance", () => {
    const expenses = [
      makeExpense("e1", {
        amountCents: 900,
        date: "2026-01-01",
        paidByMemberId: "a",
      }),
      makeExpense("e2", {
        amountCents: 601,
        date: "2026-01-02",
        paidByMemberId: "b",
      }),
      makeExpense("e3", {
        amountCents: 455,
        date: "2026-01-03",
        paidByMemberId: "c",
        splitType: "exact",
        exactAmounts: { a: 155, b: 300 },
      }),
    ];
    const series = buildDailySeries(members, expenses);
    const balances = computeNetBalances(members, expenses);
    const last = series.points.at(-1)!;

    for (const balance of balances) {
      expect(last.netByMember[balance.memberId]).toBe(balance.netCents);
    }
  });

  it("applies the late-joiner rule (no balance before joining)", () => {
    const withLate = [
      makeMember("a", { joinedAt: "2026-01-01T09:00:00.000Z" }),
      makeMember("late", { joinedAt: "2026-01-03T10:00:00.000Z" }),
    ];
    const expenses = [
      makeExpense("e1", { amountCents: 200, date: "2026-01-01", paidByMemberId: "a" }),
      makeExpense("e2", {
        amountCents: 200,
        date: "2026-01-03",
        paidByMemberId: "a",
        // Recorded on Day 3, after the late member joined that morning.
        createdAt: "2026-01-03T10:30:00.000Z",
      }),
    ];
    const series = buildDailySeries(withLate, expenses);

    // Day 1: only A participates (paid 200, consumed 200) -> 0.
    expect(series.points[0].netByMember).toEqual({ a: 0, late: 0 });
    // Day 3: A paid another 200 split with late -> A +100, late -100.
    expect(series.points[1].netByMember).toEqual({ a: 100, late: -100 });
  });

  it("handles an expense with nobody active without crashing", () => {
    const future = makeMember("future", {
      joinedAt: "2026-02-01T09:00:00.000Z",
    });
    const expenses = [
      makeExpense("e1", { amountCents: 500, date: "2026-01-01", paidByMemberId: "future" }),
    ];
    const series = buildDailySeries([future], expenses);
    // Paid but no shares are resolved -> net stays positive.
    expect(series.points[0]).toEqual({
      date: "2026-01-01",
      cumulativeSpendCents: 500,
      netByMember: { future: 500 },
    });
  });
});

describe("buildMemberBreakdown", () => {
  it("lists contributing expenses with share, payer flag, and totals", () => {
    const expenses = [
      makeExpense("e1", {
        title: "Hotel",
        amountCents: 900,
        date: "2026-01-01",
        category: "stay",
        paidByMemberId: "a",
      }),
      makeExpense("e2", {
        title: "Dinner",
        amountCents: 300,
        date: "2026-01-02",
        category: "food",
        paidByMemberId: "b",
      }),
    ];
    const breakdown = buildMemberBreakdown("a", members, expenses);

    expect(breakdown.paidCents).toBe(900);
    expect(breakdown.consumedCents).toBe(400); // 300 + 100
    expect(breakdown.netCents).toBe(500);
    expect(breakdown.contributions.map((c) => c.expenseId)).toEqual([
      "e1",
      "e2",
    ]);
    expect(breakdown.contributions[0]).toMatchObject({
      title: "Hotel",
      date: "2026-01-01",
      shareCents: 300,
      paidByMe: true,
      payerName: "Member a",
    });
    expect(breakdown.contributions[1]).toMatchObject({
      shareCents: 100,
      paidByMe: false,
      payerName: "Member b",
    });
  });

  it("includes expenses a member paid without consuming a share", () => {
    const expenses = [
      makeExpense("e1", {
        amountCents: 500,
        date: "2026-01-01",
        paidByMemberId: "a",
        splitType: "exact",
        exactAmounts: { b: 500 },
      }),
    ];
    const breakdown = buildMemberBreakdown("a", members, expenses);
    expect(breakdown.contributions).toHaveLength(1);
    expect(breakdown.contributions[0]).toMatchObject({
      paidByMe: true,
      shareCents: 0,
    });
    expect(breakdown.paidCents).toBe(500);
    expect(breakdown.consumedCents).toBe(0);
    expect(breakdown.netCents).toBe(500);
  });

  it("agrees with computeNetBalances for every member", () => {
    const expenses = [
      makeExpense("e1", { amountCents: 901, date: "2026-01-01", paidByMemberId: "a" }),
      makeExpense("e2", { amountCents: 450, date: "2026-01-02", paidByMemberId: "c" }),
    ];
    const balances = computeNetBalances(members, expenses);
    for (const balance of balances) {
      const breakdown = buildMemberBreakdown(
        balance.memberId,
        members,
        expenses
      );
      expect(breakdown.paidCents).toBe(balance.paidCents);
      expect(breakdown.consumedCents).toBe(balance.owedCents);
      expect(breakdown.netCents).toBe(balance.netCents);
    }
  });

  it("returns an empty breakdown for a member with no activity", () => {
    const expenses = [
      makeExpense("e1", {
        amountCents: 100,
        date: "2026-01-01",
        paidByMemberId: "a",
        splitType: "exact",
        exactAmounts: { a: 100 },
      }),
    ];
    expect(buildMemberBreakdown("c", members, expenses)).toEqual({
      memberId: "c",
      contributions: [],
      paidCents: 0,
      consumedCents: 0,
      netCents: 0,
    });
  });
});

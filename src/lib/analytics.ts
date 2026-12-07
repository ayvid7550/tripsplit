// Pure, deterministic analytics derived from the shared split logic. No DB/UI
// imports. Everything is integer cents.
//
// The running-balance series and the transparency breakdown both reuse
// `expenseSplits` from settlement.ts, so they can never drift from the balances
// and settlement the rest of the app shows.

import type { Expense, ExpenseCategory, Member } from "./types";
import { expenseSplits } from "./settlement";

/** One point on the daily timeline (all expenses up to and including `date`). */
export interface DailySeriesPoint {
  /** YYYY-MM-DD */
  date: string;
  /** Trip spend accumulated through this date, in cents. */
  cumulativeSpendCents: number;
  /** Running net balance per member (paid − consumed), in cents. */
  netByMember: Record<string, number>;
}

export interface DailySeries {
  /** Member ids in the same order as the input members. */
  memberIds: string[];
  /** One point per distinct expense date, ascending. Empty when no expenses. */
  points: DailySeriesPoint[];
}

/**
 * Sort expenses into a stable, deterministic order: by date, then creation time,
 * then id. Same-day expenses are aggregated into a single timeline point.
 */
function sortedExpenses(expenses: Expense[]): Expense[] {
  return [...expenses].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/**
 * Build a per-day series of each member's cumulative net balance and the
 * cumulative trip spend. Only dates that actually have expenses appear in the
 * series; same-day expenses are combined.
 */
export function buildDailySeries(
  members: Member[],
  expenses: Expense[]
): DailySeries {
  const memberIds = members.map((m) => m.id);
  const paid = new Map<string, number>(memberIds.map((id) => [id, 0]));
  const consumed = new Map<string, number>(memberIds.map((id) => [id, 0]));
  const points: DailySeriesPoint[] = [];

  let cumulativeSpendCents = 0;
  const sorted = sortedExpenses(expenses);

  let i = 0;
  while (i < sorted.length) {
    const date = sorted[i].date;
    // Process every expense that falls on this date before taking a snapshot.
    while (i < sorted.length && sorted[i].date === date) {
      const expense = sorted[i];
      cumulativeSpendCents += expense.amountCents;

      if (paid.has(expense.paidByMemberId)) {
        paid.set(
          expense.paidByMemberId,
          paid.get(expense.paidByMemberId)! + expense.amountCents
        );
      }
      for (const share of expenseSplits(expense, members)) {
        if (consumed.has(share.memberId)) {
          consumed.set(
            share.memberId,
            consumed.get(share.memberId)! + share.amountCents
          );
        }
      }
      i++;
    }

    const netByMember: Record<string, number> = {};
    for (const id of memberIds) {
      netByMember[id] = (paid.get(id) ?? 0) - (consumed.get(id) ?? 0);
    }
    points.push({ date, cumulativeSpendCents, netByMember });
  }

  return { memberIds, points };
}

/** One expense's contribution to a single member's balance. */
export interface ExpenseContribution {
  expenseId: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  category: ExpenseCategory;
  /** Full expense total, in cents. */
  amountCents: number;
  /** This member's share of the expense, in cents (0 if they only paid). */
  shareCents: number;
  /** The member who paid the full expense up front. */
  paidByMemberId: string;
  /** Whether this member is the one who paid the expense. */
  paidByMe: boolean;
  payerName: string;
  isFixedCost: boolean;
}

export interface MemberBreakdown {
  memberId: string;
  /** Expenses where the member paid and/or consumed a share, ascending by date. */
  contributions: ExpenseContribution[];
  /** Total this member paid up front, in cents. */
  paidCents: number;
  /** Total this member consumed (sum of shares), in cents. */
  consumedCents: number;
  /** paid − consumed. Positive means they are owed money. */
  netCents: number;
}

/**
 * Explain a member's net balance with the expenses that produced it. Includes
 * any expense they paid (even without a share) and any expense they consumed a
 * non-zero share of. Uses the same split resolution as settlement.
 */
export function buildMemberBreakdown(
  memberId: string,
  members: Member[],
  expenses: Expense[]
): MemberBreakdown {
  const contributions: ExpenseContribution[] = [];
  let paidCents = 0;
  let consumedCents = 0;

  for (const expense of sortedExpenses(expenses)) {
    const share = expenseSplits(expense, members).find(
      (s) => s.memberId === memberId
    );
    const paidByMe = expense.paidByMemberId === memberId;
    const shareCents = share?.amountCents ?? 0;

    if (!paidByMe && shareCents === 0) continue;

    if (paidByMe) paidCents += expense.amountCents;
    consumedCents += shareCents;

    contributions.push({
      expenseId: expense.id,
      title: expense.title,
      date: expense.date,
      category: expense.category,
      amountCents: expense.amountCents,
      shareCents,
      paidByMemberId: expense.paidByMemberId,
      paidByMe,
      payerName:
        members.find((m) => m.id === expense.paidByMemberId)?.name ?? "Unknown",
      isFixedCost: expense.isFixedCost,
    });
  }

  return {
    memberId,
    contributions,
    paidCents,
    consumedCents,
    netCents: paidCents - consumedCents,
  };
}

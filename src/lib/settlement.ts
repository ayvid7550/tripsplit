// Pure, deterministic settlement logic. No DB/UI imports.
//
// Net balance per member = total paid - total consumed (their share of every
// expense). Settlement reduces the number of transactions using a deterministic
// greedy "max creditor vs max debtor" heuristic. Note: the exact minimum number
// of transactions is NP-hard; this heuristic matches the optimum on typical
// trips and always settles every balance with at most (n - 1) payments.

import type {
  Expense,
  Member,
  SettlementTransaction,
  SplitAmount,
} from "./types";
import { equalSplit, exactSplit } from "./splits";
import { resolveIncludedMemberIds } from "./lateJoiners";

/**
 * Resolve the per-member shares of a single expense, applying the split type and
 * the late-joiner / explicit-override rules.
 */
export function expenseSplits(
  expense: Expense,
  members: Member[]
): SplitAmount[] {
  if (expense.splitType === "exact") {
    return exactSplit(expense.amountCents, expense.exactAmounts ?? {});
  }

  const memberIds = resolveIncludedMemberIds({
    members,
    date: expense.date,
    expenseCreatedAt: expense.createdAt,
    explicitIncludeIds: expense.explicitIncludeIds,
    explicitExcludeIds: expense.explicitExcludeIds,
  });
  // Defensive: an expense whose auto+explicit participant set is empty (e.g. all
  // members had left before its date) contributes no shares. Creation should
  // reject this, but a stale record must not crash the page/settlement.
  if (memberIds.length === 0) return [];
  return equalSplit(expense.amountCents, memberIds);
}

export interface Balance {
  memberId: string;
  /** Total this member paid up front. */
  paidCents: number;
  /** Total this member consumed (their share of expenses). */
  owedCents: number;
  /** paid - owed. Positive means they are owed money; negative means they owe. */
  netCents: number;
}

/**
 * Compute each member's running balance across all expenses.
 */
export function computeNetBalances(
  members: Member[],
  expenses: Expense[]
): Balance[] {
  const totals = new Map<string, { paid: number; owed: number }>();
  for (const m of members) {
    totals.set(m.id, { paid: 0, owed: 0 });
  }

  for (const expense of expenses) {
    const payer = totals.get(expense.paidByMemberId);
    if (payer) payer.paid += expense.amountCents;

    for (const share of expenseSplits(expense, members)) {
      const rec = totals.get(share.memberId);
      if (rec) rec.owed += share.amountCents;
    }
  }

  return members.map((m) => {
    const { paid, owed } = totals.get(m.id)!;
    return {
      memberId: m.id,
      paidCents: paid,
      owedCents: owed,
      netCents: paid - owed,
    };
  });
}

/**
 * Minimize the number of settlement transactions. Greedy: repeatedly settle the
 * largest creditor with the largest debtor. Ties are broken by member id for a
 * fully deterministic result.
 */
export function minimizeTransactions(balances: Balance[]): SettlementTransaction[] {
  const entries = balances
    .map((b) => ({ memberId: b.memberId, net: b.netCents }))
    .filter((e) => e.net !== 0);

  const transactions: SettlementTransaction[] = [];

  for (;;) {
    let creditor: (typeof entries)[number] | null = null;
    let debtor: (typeof entries)[number] | null = null;

    for (const e of entries) {
      if (
        e.net > 0 &&
        (creditor === null ||
          e.net > creditor.net ||
          (e.net === creditor.net && e.memberId < creditor.memberId))
      ) {
        creditor = e;
      }
      if (
        e.net < 0 &&
        (debtor === null ||
          e.net < debtor.net ||
          (e.net === debtor.net && e.memberId < debtor.memberId))
      ) {
        debtor = e;
      }
    }

    if (creditor === null || debtor === null) break;

    const amount = Math.min(creditor.net, -debtor.net);
    transactions.push({
      fromMemberId: debtor.memberId,
      toMemberId: creditor.memberId,
      amountCents: amount,
    });
    creditor.net -= amount;
    debtor.net += amount;
  }

  return transactions;
}

/**
 * Convenience: full settlement plan (balances + minimized transactions) for a
 * trip's members and expenses.
 */
export function computeSettlement(
  members: Member[],
  expenses: Expense[]
): { balances: Balance[]; transactions: SettlementTransaction[] } {
  const balances = computeNetBalances(members, expenses);
  return { balances, transactions: minimizeTransactions(balances) };
}

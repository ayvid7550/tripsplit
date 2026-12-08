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
    isFixedCost: expense.isFixedCost,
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
 * Minimize the number of settlement transactions.
 *
 * For up to 12 non-zero balances we compute the exact minimum by partitioning
 * the balances into the maximum number of zero-sum groups (each group of k
 * people settles in k-1 payments, so the total is n - groups). For larger
 * trips, fall back to the deterministic greedy heuristic, which is still
 * debt-simplified and uses at most n-1 payments.
 */
const MAX_EXACT_MEMBERS = 12;

interface NetEntry {
  memberId: string;
  net: number;
}

function settleGreedy(entries: NetEntry[]): SettlementTransaction[] {
  const transactions: SettlementTransaction[] = [];

  for (;;) {
    let creditor: NetEntry | null = null;
    let debtor: NetEntry | null = null;

    for (const entry of entries) {
      if (
        entry.net > 0 &&
        (creditor === null ||
          entry.net > creditor.net ||
          (entry.net === creditor.net && entry.memberId < creditor.memberId))
      ) {
        creditor = entry;
      }
      if (
        entry.net < 0 &&
        (debtor === null ||
          entry.net < debtor.net ||
          (entry.net === debtor.net && entry.memberId < debtor.memberId))
      ) {
        debtor = entry;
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

function settleExact(entries: NetEntry[]): SettlementTransaction[] {
  const ordered = [...entries].sort((a, b) =>
    a.memberId < b.memberId ? -1 : a.memberId > b.memberId ? 1 : 0
  );
  const n = ordered.length;
  const totalMasks = 1 << n;
  const sums = new Array<number>(totalMasks).fill(0);
  for (let mask = 1; mask < totalMasks; mask++) {
    const lsb = mask & -mask;
    const index = 31 - Math.clz32(lsb);
    sums[mask] = sums[mask ^ lsb] + ordered[index].net;
  }

  // dp[mask] = max number of zero-sum groups covering `mask`.
  const dp = new Int32Array(totalMasks);
  const choice = new Int32Array(totalMasks);
  for (let mask = 1; mask < totalMasks; mask++) {
    if (sums[mask] === 0) {
      dp[mask] = 1;
      choice[mask] = mask;
    }
    for (let sub = (mask - 1) & mask; sub > 0; sub = (sub - 1) & mask) {
      if (sums[sub] !== 0) continue;
      const rest = mask ^ sub;
      if (rest !== 0 && dp[rest] === 0) continue;
      const candidate = dp[rest] + 1;
      if (candidate > dp[mask]) {
        dp[mask] = candidate;
        choice[mask] = sub;
      }
    }
  }

  if (dp[totalMasks - 1] === 0) return settleGreedy([...entries]);

  const groups: NetEntry[][] = [];
  let mask = totalMasks - 1;
  while (mask !== 0) {
    const sub = choice[mask] || mask;
    const group: NetEntry[] = [];
    for (let i = 0; i < n; i++) {
      if ((sub & (1 << i)) !== 0) group.push({ ...ordered[i] });
    }
    groups.push(group);
    mask ^= sub;
  }

  return groups.flatMap((group) => settleGreedy(group));
}

export function minimizeTransactions(balances: Balance[]): SettlementTransaction[] {
  const entries: NetEntry[] = balances
    .map((balance) => ({
      memberId: balance.memberId,
      net: balance.netCents,
    }))
    .filter((entry) => entry.net !== 0);

  if (entries.length === 0) return [];
  return entries.length <= MAX_EXACT_MEMBERS
    ? settleExact(entries)
    : settleGreedy(entries);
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

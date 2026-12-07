// Pure helpers for tracking which settlement payments have been made. This is
// UI/progress tracking only: balances and the settlement plan are never changed.
// A payment is identified by a stable key: `fromId|toId|amountCents`.

import type { SettlementTransaction } from "./types";

export function settlementKey(tx: SettlementTransaction): string {
  return `${tx.fromMemberId}|${tx.toMemberId}|${tx.amountCents}`;
}

export function isSettlementPaid(
  keys: readonly string[],
  tx: SettlementTransaction
): boolean {
  return keys.includes(settlementKey(tx));
}

/** Return a new key list with this transaction toggled (never mutates input). */
export function toggleSettlementKey(
  keys: readonly string[],
  tx: SettlementTransaction
): string[] {
  const key = settlementKey(tx);
  return keys.includes(key)
    ? keys.filter((k) => k !== key)
    : [...keys, key];
}

/** How many of the given transactions are marked paid. */
export function countSettled(
  keys: readonly string[],
  transactions: readonly SettlementTransaction[]
): number {
  return transactions.reduce(
    (count, tx) => count + (isSettlementPaid(keys, tx) ? 1 : 0),
    0
  );
}

// Pure, deterministic expense-splitting logic. No DB/UI imports.

import type { SplitAmount } from "./types";

/**
 * Equal split with exact rounding. Given a total in integer cents and n people,
 * the first `remainder` people receive `base + 1` cents and the rest receive
 * `base`, so the shares always sum exactly to the total.
 *
 *   base = floor(total / n)
 *   remainder = total - base * n
 */
export function equalSplit(
  totalCents: number,
  memberIds: string[]
): SplitAmount[] {
  if (!Number.isInteger(totalCents) || totalCents < 0) {
    throw new Error(`Invalid total for split: ${totalCents}`);
  }
  if (memberIds.length === 0) {
    throw new Error("Equal split requires at least one member");
  }

  const n = memberIds.length;
  const base = Math.floor(totalCents / n);
  const remainder = totalCents - base * n;

  return memberIds.map((memberId, i) => ({
    memberId,
    amountCents: base + (i < remainder ? 1 : 0),
  }));
}

/**
 * Exact split. Requires that the provided per-member amounts sum EXACTLY to the
 * total (in cents), otherwise it throws. Zero amounts are dropped (a zero share
 * means the member is not a participant).
 */
export function exactSplit(
  totalCents: number,
  amounts: Record<string, number>
): SplitAmount[] {
  const entries = Object.entries(amounts);

  for (const [memberId, amount] of entries) {
    if (!Number.isInteger(amount) || amount < 0) {
      throw new Error(`Invalid exact amount for ${memberId}: ${amount}`);
    }
  }

  const sum = entries.reduce((acc, [, amount]) => acc + amount, 0);
  if (sum !== totalCents) {
    throw new Error(
      `Exact split amounts sum to ${sum} but expense total is ${totalCents}`
    );
  }

  return entries
    .filter(([, amount]) => amount !== 0)
    .map(([memberId, amountCents]) => ({ memberId, amountCents }));
}

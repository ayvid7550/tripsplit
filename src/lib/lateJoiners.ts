// Pure, deterministic late-joiner / early-leaver membership logic. No DB/UI imports.

import type { Member } from "./types";

/**
 * Whether a member is active on a given date (YYYY-MM-DD), comparing date parts
 * of joinedAt/leftAt (ISO datetimes).
 *
 * A member is active on date D iff:
 *   joinedAt_date <= D  AND  (leftAt == null OR leftAt_date >= D)
 */
export function isActiveOnDate(
  joinedAt: string,
  leftAt: string | null,
  date: string
): boolean {
  const joinedDate = joinedAt.slice(0, 10);
  if (joinedDate > date) return false; // joined after this date
  if (leftAt != null) {
    const leftDate = leftAt.slice(0, 10);
    if (leftDate < date) return false; // left before this date
  }
  return true;
}

export interface InclusionOptions {
  members: Member[];
  /** Expense date (YYYY-MM-DD). */
  date: string;
  /**
   * When the expense was recorded (ISO datetime). When provided, a member is
   * only auto-included if they had already joined by this moment — i.e. a member
   * added after the expense was recorded does not retroactively pay for it.
   * Omit to fall back to the date-only rule.
   */
  expenseCreatedAt?: string;
  /** Members forced in regardless of the automatic rule. */
  explicitIncludeIds?: string[];
  /** Members forced out regardless of the automatic rule. */
  explicitExcludeIds?: string[];
}

/**
 * Resolve the set of members automatically included in an expense on `date`.
 *
 * A member is included if they are active on `date` (late-joiner / early-leaver
 * rule) AND, when `expenseCreatedAt` is known, had already joined by the time
 * the expense was recorded. Admins may override with an explicit include (bring
 * in a late joiner early) or an explicit exclude. Explicit exclusion wins over
 * both auto and explicit inclusion.
 */
export function resolveIncludedMemberIds(opts: InclusionOptions): string[] {
  const include = new Set(opts.explicitIncludeIds ?? []);
  const exclude = new Set(opts.explicitExcludeIds ?? []);

  const result: string[] = [];
  for (const member of opts.members) {
    if (exclude.has(member.id)) continue;
    const activeOnDate = isActiveOnDate(member.joinedAt, member.leftAt, opts.date);
    const joinedBeforeExpense =
      opts.expenseCreatedAt === undefined ||
      member.joinedAt <= opts.expenseCreatedAt;
    const auto = activeOnDate && joinedBeforeExpense;
    if (auto || include.has(member.id)) {
      result.push(member.id);
    }
  }
  return result;
}

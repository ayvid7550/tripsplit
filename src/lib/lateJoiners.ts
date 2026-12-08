// Pure, deterministic late-joiner / early-leaver membership logic. No DB/UI imports.

import type { Member } from "./types";
import { APP_TIME_ZONE, isoDateInTimeZone } from "./dates";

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
  date: string,
  timeZone: string = APP_TIME_ZONE
): boolean {
  const joinedDate = isoDateInTimeZone(joinedAt, timeZone);
  if (joinedDate > date) return false; // joined after this date
  if (leftAt != null) {
    const leftDate = isoDateInTimeZone(leftAt, timeZone);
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
  /** Fixed/inherent costs use the date rule only (ignore recorded-at time). */
  isFixedCost?: boolean;
  /** Time zone used to compare join/leave dates (default Asia/Kolkata). */
  timeZone?: string;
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
    const joinedDate = isoDateInTimeZone(member.joinedAt, opts.timeZone);
    const activeOnDate = isActiveOnDate(
      member.joinedAt,
      member.leftAt,
      opts.date,
      opts.timeZone
    );
    // If the member joined on an earlier calendar day, they are part of the
    // group by the expense date even if the expense row was recorded earlier
    // (e.g. a future trip). If they joined on the same day, only include them
    // when they had already joined by the time the expense was recorded. Fixed
    // costs are known up front and ignore the recorded-at clause.
    const joinedBeforeExpense =
      opts.isFixedCost === true ||
      opts.expenseCreatedAt === undefined ||
      joinedDate < opts.date ||
      member.joinedAt <= opts.expenseCreatedAt;
    const auto = activeOnDate && joinedBeforeExpense;
    if (auto || include.has(member.id)) {
      result.push(member.id);
    }
  }
  return result;
}

/**
 * IDs an actor is trying to force-include outside the automatic membership set.
 *
 * Excluding people is always allowed, and an existing admin override may be
 * kept while editing (entries in `allowedExistingIds`). Only a *new* inclusion
 * of someone the join/leave rules exclude is an admin-only override.
 */
export function disallowedIncludeIds(opts: {
  members: Member[];
  date: string;
  expenseCreatedAt?: string;
  isFixedCost?: boolean;
  timeZone?: string;
  includeIds: readonly string[];
  allowedExistingIds?: readonly string[];
}): string[] {
  const automatic = new Set(
    resolveIncludedMemberIds({
      members: opts.members,
      date: opts.date,
      expenseCreatedAt: opts.expenseCreatedAt,
      isFixedCost: opts.isFixedCost,
      timeZone: opts.timeZone,
    })
  );
  const allowedExisting = new Set(opts.allowedExistingIds ?? []);
  return opts.includeIds.filter(
    (id) => !automatic.has(id) && !allowedExisting.has(id)
  );
}

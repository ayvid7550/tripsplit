// Deterministic three-way merge for concurrent expense edits.
//
// Two admins can open the same expense and save around the same time. Rather
// than silently letting the last writer win, we merge the *intent* of each edit:
// fields the user did not touch keep the latest server value, and changes to
// different fields are combined. If both people changed the same field to
// different values we report a conflict (the caller shows a message) instead of
// discarding one side without telling anyone.
//
// This module is pure and is shared by the server action, the browser form and
// the data backends (the backends use `expenseFieldEquals` for atomic guards).

import type { Expense } from "./types";

/** Editable fields that can be edited independently of one another. */
const INDEPENDENT_FIELDS = [
  "title",
  "category",
  "date",
  "paidByMemberId",
  "isFixedCost",
] as const;

/**
 * Money/split fields move as one unit: changing the amount must stay consistent
 * with an exact split and its participant list, so a concurrent edit to any of
 * them is treated as a conflict rather than a half-applied merge.
 */
const SPLIT_FIELDS = [
  "amountCents",
  "splitType",
  "exactAmounts",
  "explicitIncludeIds",
  "explicitExcludeIds",
] as const;

export type ExpenseEditField =
  | (typeof INDEPENDENT_FIELDS)[number]
  | (typeof SPLIT_FIELDS)[number];

/** Human-friendly names for conflict messages. */
export type ExpenseConflict =
  | "title"
  | "category"
  | "date"
  | "payer"
  | "fixed cost"
  | "split";

/** The editable state of an expense, used as the base/current snapshots. */
export type ExpenseEditSnapshot = Pick<
  Expense,
  | "title"
  | "amountCents"
  | "category"
  | "date"
  | "paidByMemberId"
  | "splitType"
  | "exactAmounts"
  | "explicitIncludeIds"
  | "explicitExcludeIds"
  | "isFixedCost"
>;

export type ExpenseEditPatch = Partial<ExpenseEditSnapshot>;

/** Guard for an atomic compare-and-set update. */
export interface ExpenseEditGuard {
  /** Values the guarded fields must still have for the update to apply. */
  expected: ExpenseEditSnapshot;
  /** Fields to guard (normally the fields in the patch). */
  fields: ExpenseEditField[];
}

export interface ExpenseMergeResult {
  /** Non-conflicting changes that can be applied on top of `current`. */
  patch: ExpenseEditPatch;
  /** Fields both editors changed differently; these are NOT in the patch. */
  conflicts: ExpenseConflict[];
}

function canonicalJson(value: unknown): string {
  const record = (value ?? {}) as Record<string, unknown>;
  return JSON.stringify(
    Object.keys(record)
      .sort()
      .map((key) => [key, record[key]])
  );
}

function canonicalIds(value: unknown): string {
  return JSON.stringify([...((value ?? []) as string[])].sort());
}

/** Compare two values of an editable expense field. Array order is irrelevant. */
export function expenseFieldEquals(
  field: ExpenseEditField,
  a: unknown,
  b: unknown
): boolean {
  if (field === "exactAmounts") return canonicalJson(a) === canonicalJson(b);
  if (field === "explicitIncludeIds" || field === "explicitExcludeIds") {
    return canonicalIds(a) === canonicalIds(b);
  }
  return a === b;
}

/** Project a full expense into the editable snapshot stored in the form. */
export function expenseEditSnapshot(expense: Expense): ExpenseEditSnapshot {
  return {
    title: expense.title,
    amountCents: expense.amountCents,
    category: expense.category,
    date: expense.date,
    paidByMemberId: expense.paidByMemberId,
    splitType: expense.splitType,
    exactAmounts: expense.exactAmounts ?? {},
    explicitIncludeIds: expense.explicitIncludeIds ?? [],
    explicitExcludeIds: expense.explicitExcludeIds ?? [],
    isFixedCost: expense.isFixedCost,
  };
}

/**
 * Parse the hidden form snapshot. Returns null when the value is missing or
 * malformed so callers can fall back to the server's current row.
 */
export function parseExpenseEditSnapshot(
  raw: string | null | undefined
): ExpenseEditSnapshot | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.title !== "string" ||
    typeof v.amountCents !== "number" ||
    !Number.isInteger(v.amountCents) ||
    typeof v.category !== "string" ||
    typeof v.date !== "string" ||
    typeof v.paidByMemberId !== "string" ||
    (v.splitType !== "equal" && v.splitType !== "exact") ||
    typeof v.isFixedCost !== "boolean"
  ) {
    return null;
  }
  const exactAmounts =
    v.exactAmounts && typeof v.exactAmounts === "object"
      ? (v.exactAmounts as Record<string, number>)
      : {};
  return {
    title: v.title,
    amountCents: v.amountCents,
    category: v.category as ExpenseEditSnapshot["category"],
    date: v.date,
    paidByMemberId: v.paidByMemberId,
    splitType: v.splitType,
    exactAmounts,
    explicitIncludeIds: Array.isArray(v.explicitIncludeIds)
      ? (v.explicitIncludeIds as string[])
      : [],
    explicitExcludeIds: Array.isArray(v.explicitExcludeIds)
      ? (v.explicitExcludeIds as string[])
      : [],
    isFixedCost: v.isFixedCost,
  };
}

const INDEPENDENT_LABELS: Record<
  (typeof INDEPENDENT_FIELDS)[number],
  ExpenseConflict
> = {
  title: "title",
  category: "category",
  date: "date",
  paidByMemberId: "payer",
  isFixedCost: "fixed cost",
};

/**
 * Three-way merge: `base` is what the editor loaded, `submitted` is what they
 * just saved, `current` is the latest stored row. Returns the patch that can be
 * safely applied and any true conflicts.
 */
export function mergeExpenseEdit(
  base: ExpenseEditSnapshot,
  submitted: ExpenseEditSnapshot,
  current: ExpenseEditSnapshot
): ExpenseMergeResult {
  const patch: ExpenseEditPatch = {};
  const conflicts: ExpenseConflict[] = [];

  for (const field of INDEPENDENT_FIELDS) {
    if (expenseFieldEquals(field, submitted[field], base[field])) continue;
    if (expenseFieldEquals(field, current[field], base[field])) {
      (patch as Record<string, unknown>)[field] = submitted[field];
    } else if (!expenseFieldEquals(field, submitted[field], current[field])) {
      conflicts.push(INDEPENDENT_LABELS[field]);
    }
  }

  // The split group is atomic: apply it only when nobody else changed it.
  const userChangedSplit = SPLIT_FIELDS.some(
    (field) => !expenseFieldEquals(field, submitted[field], base[field])
  );
  if (userChangedSplit) {
    const otherChangedSplit = SPLIT_FIELDS.some(
      (field) =>
        !expenseFieldEquals(field, current[field], base[field]) &&
        !expenseFieldEquals(field, submitted[field], current[field])
    );
    if (otherChangedSplit) {
      conflicts.push("split");
    } else {
      for (const field of SPLIT_FIELDS) {
        if (!expenseFieldEquals(field, submitted[field], base[field])) {
          (patch as Record<string, unknown>)[field] = submitted[field];
        }
      }
    }
  }

  return { patch, conflicts };
}

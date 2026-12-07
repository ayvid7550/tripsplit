"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getBackend } from "@/lib/store";
import { toCents } from "@/lib/money";
import { resolveIncludedMemberIds } from "@/lib/lateJoiners";
import {
  expenseEditSnapshot,
  mergeExpenseEdit,
  parseExpenseEditSnapshot,
  type ExpenseEditField,
} from "@/lib/expenseMerge";
import type { ExpenseCategory, SplitType } from "@/lib/types";

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function splitCsv(formData: FormData, key: string): string[] {
  const raw = text(formData, key);
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function expensesRoute(tripId: string): string {
  return `/trips/${tripId}/expenses`;
}

function fail(tripId: string, message: string): never {
  redirect(`${expensesRoute(tripId)}?error=${encodeURIComponent(message)}`);
}

interface ExpenseFields {
  title: string;
  amountCents: number;
  category: ExpenseCategory;
  date: string;
  paidByMemberId: string;
  splitType: SplitType;
  exactAmounts: Record<string, number>;
  explicitIncludeIds: string[];
  explicitExcludeIds: string[];
  isFixedCost: boolean;
}

/**
 * Validate and normalise an expense form. Shared by create and edit so both
 * paths enforce identical rules (including exact-split totals and the
 * late-joiner participant check). Redirects with a friendly message on error.
 */
async function parseExpenseFields(
  formData: FormData,
  tripId: string,
  expenseCreatedAt: string
): Promise<ExpenseFields> {
  const title = text(formData, "title");
  const amountRaw = text(formData, "amount");
  const category = (text(formData, "category") || "other") as ExpenseCategory;
  const date = text(formData, "date");
  const paidByMemberId = text(formData, "paidByMemberId");
  const splitType = (text(formData, "splitType") || "equal") as SplitType;
  const isFixedCost = text(formData, "isFixedCost") === "true";

  if (!tripId || !title || !amountRaw || !date || !paidByMemberId) {
    fail(tripId, "Missing required expense fields.");
  }

  let amountCents: number;
  try {
    amountCents = toCents(amountRaw);
  } catch {
    fail(tripId, `Invalid amount: “${amountRaw}”.`);
  }
  if (amountCents <= 0) {
    fail(tripId, "Amount must be greater than zero.");
  }

  const backend = getBackend();

  if (splitType === "exact") {
    const rawExact = text(formData, "exactAmounts"); // JSON { memberId: "12.34" }
    let parsed: Record<string, string> = {};
    try {
      parsed = rawExact ? JSON.parse(rawExact) : {};
    } catch {
      fail(tripId, "Invalid exact-split data.");
    }

    const exactAmounts: Record<string, number> = {};
    for (const [memberId, raw] of Object.entries(parsed)) {
      try {
        exactAmounts[memberId] = toCents(raw);
      } catch {
        fail(tripId, "Invalid exact-split amount.");
      }
    }

    const sum = Object.values(exactAmounts).reduce((a, b) => a + b, 0);
    if (sum !== amountCents) {
      fail(
        tripId,
        `Exact split sums to ${sum / 100}, but the total is ${amountCents / 100}.`
      );
    }

    return {
      title,
      amountCents,
      category,
      date,
      paidByMemberId,
      splitType,
      exactAmounts,
      explicitIncludeIds: [],
      explicitExcludeIds: [],
      isFixedCost,
    };
  }

  const explicitIncludeIds = splitCsv(formData, "explicitIncludeIds");
  const explicitExcludeIds = splitCsv(formData, "explicitExcludeIds");

  // Reject an equal split with no participants (e.g. everyone excluded, or all
  // members inactive on the expense date) so it can never create a shareless
  // expense that breaks balances at read time.
  const members = await backend.listMembers(tripId);
  const included = resolveIncludedMemberIds({
    members,
    date,
    expenseCreatedAt,
    explicitIncludeIds,
    explicitExcludeIds,
  });
  if (included.length === 0) {
    fail(tripId, "Select at least one person to split this expense with.");
  }

  return {
    title,
    amountCents,
    category,
    date,
    paidByMemberId,
    splitType,
    exactAmounts: {},
    explicitIncludeIds,
    explicitExcludeIds,
    isFixedCost,
  };
}

export async function addExpenseAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const fields = await parseExpenseFields(
    formData,
    tripId,
    new Date().toISOString()
  );

  await getBackend().addExpense(tripId, fields);

  revalidatePath(expensesRoute(tripId));
  revalidatePath(`/trips/${tripId}`);
}

export async function updateExpenseAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const expenseId = text(formData, "expenseId");

  if (!expenseId) {
    fail(tripId, "Missing expense to update.");
  }

  const backend = getBackend();
  const baseOverride = parseExpenseEditSnapshot(text(formData, "baseExpense"));

  // Retry if another edit lands between our read and our guarded write. Each
  // attempt re-reads the latest row and re-merges, so different-field edits are
  // combined and same-field edits surface a conflict instead of being lost.
  for (let attempt = 0; attempt < 4; attempt++) {
    const existing = (await backend.listExpenses(tripId)).find(
      (e) => e.id === expenseId
    );
    if (!existing) {
      fail(tripId, "Expense not found.");
    }

    // Keep the original recorded time so a member added after this expense stays
    // excluded from it (unless explicitly included), even while editing.
    const fields = await parseExpenseFields(formData, tripId, existing.createdAt);
    const current = expenseEditSnapshot(existing);
    const base = baseOverride ?? current;
    const { patch, conflicts } = mergeExpenseEdit(base, fields, current);
    const patchFields = Object.keys(patch) as ExpenseEditField[];

    if (patchFields.length > 0) {
      const updated = await backend.updateExpense(expenseId, patch, {
        expected: current,
        fields: patchFields,
      });
      if (!updated) continue; // raced; re-read and merge again
    }

    revalidatePath(expensesRoute(tripId));
    revalidatePath(`/trips/${tripId}`);
    revalidatePath(`/trips/${tripId}/analysis`);

    if (conflicts.length > 0) {
      redirect(
        `${expensesRoute(tripId)}?edit=${expenseId}&conflict=${encodeURIComponent(
          conflicts.join(",")
        )}`
      );
    }

    redirect(expensesRoute(tripId));
  }

  fail(
    tripId,
    "Someone else is editing this expense right now. Please try again."
  );
}

export async function deleteExpenseAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const expenseId = text(formData, "expenseId");
  await getBackend().deleteExpense(expenseId);
  revalidatePath(expensesRoute(tripId));
  revalidatePath(`/trips/${tripId}`);
}

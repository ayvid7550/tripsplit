"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getBackend } from "@/lib/store";
import { toCents } from "@/lib/money";
import { resolveIncludedMemberIds } from "@/lib/lateJoiners";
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

export async function addExpenseAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const title = text(formData, "title");
  const amountRaw = text(formData, "amount");
  const category = (text(formData, "category") || "other") as ExpenseCategory;
  const date = text(formData, "date");
  const paidByMemberId = text(formData, "paidByMemberId");
  const splitType = (text(formData, "splitType") || "equal") as SplitType;
  const isFixedCost = text(formData, "isFixedCost") === "true";

  if (!tripId || !title || !amountRaw || !date || !paidByMemberId) {
    redirect(
      `${expensesRoute(tripId)}?error=${encodeURIComponent(
        "Missing required expense fields."
      )}`
    );
    return;
  }

  let amountCents: number;
  try {
    amountCents = toCents(amountRaw);
  } catch {
    redirect(
      `${expensesRoute(tripId)}?error=${encodeURIComponent(
        `Invalid amount: “${amountRaw}”.`
      )}`
    );
    return;
  }
  if (amountCents <= 0) {
    redirect(
      `${expensesRoute(tripId)}?error=${encodeURIComponent(
        "Amount must be greater than zero."
      )}`
    );
    return;
  }

  const backend = getBackend();

  if (splitType === "exact") {
    const rawExact = text(formData, "exactAmounts"); // JSON { memberId: "12.34" }
    let parsed: Record<string, string> = {};
    try {
      parsed = rawExact ? JSON.parse(rawExact) : {};
    } catch {
      redirect(
        `${expensesRoute(tripId)}?error=${encodeURIComponent(
          "Invalid exact-split data."
        )}`
      );
      return;
    }

    const exactAmounts: Record<string, number> = {};
    for (const [memberId, raw] of Object.entries(parsed)) {
      try {
        exactAmounts[memberId] = toCents(raw);
      } catch {
        redirect(
          `${expensesRoute(tripId)}?error=${encodeURIComponent(
            "Invalid exact-split amount."
          )}`
        );
        return;
      }
    }

    const sum = Object.values(exactAmounts).reduce((a, b) => a + b, 0);
    if (sum !== amountCents) {
      redirect(
        `${expensesRoute(tripId)}?error=${encodeURIComponent(
          `Exact split sums to ${sum / 100}, but the total is ${amountCents / 100}.`
        )}`
      );
      return;
    }

    await backend.addExpense(tripId, {
      title,
      amountCents,
      category,
      date,
      paidByMemberId,
      splitType,
      exactAmounts,
      isFixedCost,
    });
  } else {
    const explicitIncludeIds = splitCsv(formData, "explicitIncludeIds");
    const explicitExcludeIds = splitCsv(formData, "explicitExcludeIds");

    // Reject an equal split with no participants (e.g. everyone excluded, or all
    // members inactive on the expense date) so it can never create a shareless
    // expense that breaks balances at read time.
    const members = await backend.listMembers(tripId);
    const included = resolveIncludedMemberIds({
      members,
      date,
      explicitIncludeIds,
      explicitExcludeIds,
    });
    if (included.length === 0) {
      redirect(
        `${expensesRoute(tripId)}?error=${encodeURIComponent(
          "Select at least one person to split this expense with."
        )}`
      );
      return;
    }

    await backend.addExpense(tripId, {
      title,
      amountCents,
      category,
      date,
      paidByMemberId,
      splitType,
      explicitIncludeIds,
      explicitExcludeIds,
      isFixedCost,
    });
  }

  revalidatePath(expensesRoute(tripId));
  revalidatePath(`/trips/${tripId}`);
  redirect(expensesRoute(tripId));
}

export async function deleteExpenseAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const expenseId = text(formData, "expenseId");
  await getBackend().deleteExpense(expenseId);
  revalidatePath(expensesRoute(tripId));
  revalidatePath(`/trips/${tripId}`);
  redirect(expensesRoute(tripId));
}

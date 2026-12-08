"use client";

import { useMemo, useState } from "react";
import type { Expense, Member, SplitType } from "@/lib/types";
import { resolveIncludedMemberIds } from "@/lib/lateJoiners";
import { fromCents, toCents } from "@/lib/money";
import { expenseEditSnapshot } from "@/lib/expenseMerge";
import { CATEGORY_LABELS, EXPENSE_CATEGORIES } from "@/lib/labels";
import {
  addExpenseAction,
  updateExpenseAction,
} from "@/app/actions/expenses";
import SubmitButton from "@/components/SubmitButton";
import Badge from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { inputClass, labelClass, selectClass } from "@/components/ui/form";
import { cn } from "@/components/ui/cn";

type Override = "include" | "exclude";

function initialOverrides(expense?: Expense): Record<string, Override> {
  const overrides: Record<string, Override> = {};
  for (const id of expense?.explicitIncludeIds ?? []) overrides[id] = "include";
  for (const id of expense?.explicitExcludeIds ?? []) overrides[id] = "exclude";
  return overrides;
}

function initialExactInputs(expense?: Expense): Record<string, string> {
  const inputs: Record<string, string> = {};
  for (const [id, cents] of Object.entries(expense?.exactAmounts ?? {})) {
    inputs[id] = fromCents(cents);
  }
  return inputs;
}

export default function ExpenseForm({
  tripId,
  members,
  defaultDate,
  isAdmin,
  expense,
}: {
  tripId: string;
  members: Member[];
  defaultDate: string;
  /** Members may exclude anyone; forcing an excluded person in is admin-only. */
  isAdmin: boolean;
  /** When provided, the form edits this expense instead of adding a new one. */
  expense?: Expense;
}) {
  const [splitType, setSplitType] = useState<SplitType>(
    expense?.splitType ?? "equal"
  );
  const [date, setDate] = useState(expense?.date ?? defaultDate);
  const [overrides, setOverrides] = useState<Record<string, Override>>(() =>
    initialOverrides(expense)
  );
  const [exactInputs, setExactInputs] = useState<Record<string, string>>(() =>
    initialExactInputs(expense)
  );
  const [error, setError] = useState<string | null>(null);
  const [isFixedCost, setIsFixedCost] = useState(
    expense?.isFixedCost ?? false
  );
  // A new expense is "recorded" now; an edit keeps its original creation time so
  // members added after it stay excluded unless explicitly included.
  const [expenseCreatedAt] = useState(
    () => expense?.createdAt ?? new Date().toISOString()
  );

  const autoIds = useMemo(
    () =>
      resolveIncludedMemberIds({
        members,
        date,
        expenseCreatedAt,
        isFixedCost,
      }),
    [members, date, expenseCreatedAt, isFixedCost]
  );

  const includeIds = members
    .filter((m) => overrides[m.id] === "include")
    .map((m) => m.id);
  const excludeIds = members
    .filter((m) => overrides[m.id] === "exclude")
    .map((m) => m.id);

  const exactEntries = Object.entries(exactInputs).filter(
    ([, v]) => v.trim() !== ""
  );

  function effectiveChecked(id: string): boolean {
    if (overrides[id] === "include") return true;
    if (overrides[id] === "exclude") return false;
    return autoIds.includes(id);
  }

  function toggle(id: string) {
    // Unchecking (excluding) is always allowed. Checking someone the automatic
    // join/leave rule excludes is an admin override.
    if (!effectiveChecked(id) && !isAdmin && !autoIds.includes(id)) return;
    setOverrides((prev) => ({
      ...prev,
      [id]: effectiveChecked(id) ? "exclude" : "include",
    }));
  }

  // Exact amounts already saved on the expense may be preserved by a member;
  // adding a new person the automatic rule excludes is admin-only.
  const existingExactIds = new Set(
    Object.entries(expense?.exactAmounts ?? {})
      .filter(([, value]) => value > 0)
      .map(([id]) => id)
  );
  function canSetExact(id: string): boolean {
    return isAdmin || autoIds.includes(id) || existingExactIds.has(id);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    setError(null);
    const form = e.currentTarget;
    const amountRaw = (form.elements.namedItem("amount") as HTMLInputElement)
      ?.value;

    let amountCents: number;
    try {
      amountCents = toCents(amountRaw ?? "");
    } catch {
      e.preventDefault();
      setError("Enter a valid amount.");
      return;
    }

    if (splitType === "equal") {
      const included = members.filter((m) => effectiveChecked(m.id));
      if (included.length === 0) {
        e.preventDefault();
        setError("Select at least one person to split with.");
        return;
      }
    }

    if (splitType === "exact") {
      const amounts: Record<string, number> = {};
      let sum = 0;
      for (const [id, raw] of Object.entries(exactInputs)) {
        if (raw.trim() === "") continue;
        try {
          amounts[id] = toCents(raw);
          sum += amounts[id];
        } catch {
          e.preventDefault();
          setError("Enter valid amounts for the exact split.");
          return;
        }
      }
      if (Object.keys(amounts).length === 0) {
        e.preventDefault();
        setError("Enter at least one exact amount.");
        return;
      }
      if (sum !== amountCents) {
        e.preventDefault();
        setError(
          `Exact amounts sum to ${(sum / 100).toFixed(2)}, but the total is ${(
            amountCents / 100
          ).toFixed(2)}.`
        );
        return;
      }
    }
  }

  return (
    <form
      action={expense ? updateExpenseAction : addExpenseAction}
      onSubmit={handleSubmit}
      className={cn(
        "space-y-4 rounded-3xl border bg-surface p-4 sm:p-5",
        expense ? "border-2 border-cobalt/40" : "border-line"
      )}
    >
      <input type="hidden" name="tripId" value={tripId} />
      {expense ? (
        <>
          <input type="hidden" name="expenseId" value={expense.id} />
          {/* Snapshot the form loaded with, so the server can three-way merge
              a concurrent edit instead of blindly overwriting it. */}
          <input
            type="hidden"
            name="baseExpense"
            value={JSON.stringify(expenseEditSnapshot(expense))}
          />
        </>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="expense-title">
            Title
          </label>
          <input
            id="expense-title"
            name="title"
            required
            defaultValue={expense?.title}
            placeholder="e.g. Dinner in Jaipur"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="expense-amount">
            Amount ({members.length > 0 ? "shared" : "total"})
          </label>
          <input
            id="expense-amount"
            name="amount"
            required
            inputMode="decimal"
            defaultValue={expense ? fromCents(expense.amountCents) : undefined}
            placeholder="e.g. 2400"
            className={cn(inputClass, "money")}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className={labelClass} htmlFor="expense-category">
            Category
          </label>
          <select
            id="expense-category"
            name="category"
            defaultValue={expense?.category ?? "stay"}
            className={selectClass}
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="expense-date">
            Date
          </label>
          <input
            id="expense-date"
            name="date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={selectClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="expense-payer">
            Paid by
          </label>
          <select
            id="expense-payer"
            name="paidByMemberId"
            defaultValue={
              expense?.paidByMemberId ??
              (members.find((m) => m.role === "admin")?.id ?? members[0]?.id)
            }
            className={selectClass}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <span className={labelClass}>Split type</span>
        <div className="flex gap-2">
          {(["equal", "exact"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSplitType(t)}
              aria-pressed={splitType === t}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold transition",
                splitType === t
                  ? "bg-cobalt text-white"
                  : "border border-line text-muted hover:bg-canvas hover:text-ink"
              )}
            >
              {t === "equal" ? "Equal split" : "Exact amounts"}
            </button>
          ))}
        </div>
      </div>

      {splitType === "equal" ? (
        <div className="rounded-2xl border border-line bg-canvas/40 p-3">
          <p className="text-xs leading-relaxed text-muted">
            Auto-included based on join/leave dates. Uncheck anyone to split
            among only some people.{isAdmin ? "" : " Adding someone the date rule excludes is admin-only."}
          </p>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {members.map((m) => {
              const checked = effectiveChecked(m.id);
              const overridden = overrides[m.id] !== undefined;
              const adminOnly =
                !isAdmin && !autoIds.includes(m.id) && !checked;
              return (
                <li key={m.id}>
                  <label
                    className={cn(
                      "flex min-h-11 items-center gap-2 rounded-xl px-2 transition-colors",
                      adminOnly ? "opacity-60" : "cursor-pointer hover:bg-surface"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(m.id)}
                      disabled={adminOnly}
                      className="h-4 w-4 accent-cobalt"
                    />
                    <span className="text-sm font-medium text-ink">{m.name}</span>
                    {m.leftAt ? (
                      <Badge variant="danger">left</Badge>
                    ) : null}
                    {adminOnly ? (
                      <Badge variant="warning">admin only</Badge>
                    ) : overridden ? (
                      <Badge variant="warning">{overrides[m.id]}</Badge>
                    ) : null}
                  </label>
                </li>
              );
            })}
          </ul>
          <input
            type="hidden"
            name="explicitIncludeIds"
            value={includeIds.join(",")}
          />
          <input
            type="hidden"
            name="explicitExcludeIds"
            value={excludeIds.join(",")}
          />
          <input type="hidden" name="splitType" value="equal" />
        </div>
      ) : (
        <div className="rounded-2xl border border-line bg-canvas/40 p-3">
          <p className="text-xs text-muted">
            Enter each person&apos;s exact share. The amounts must add up to the
            total.{isAdmin ? "" : " Adding someone the date rule excludes is admin-only."}
          </p>
          <ul className="mt-2 space-y-1.5">
            {members.map((m) => {
              const disabled = !canSetExact(m.id);
              return (
                <li key={m.id} className="flex items-center gap-2">
                  <span className="w-24 shrink-0 truncate text-sm text-ink">
                    {m.name}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder={disabled ? "Admin only" : "0.00"}
                    aria-label={`Exact amount for ${m.name}`}
                    value={exactInputs[m.id] ?? ""}
                    disabled={disabled}
                    onChange={(e) =>
                      setExactInputs((prev) => ({
                        ...prev,
                        [m.id]: e.target.value,
                      }))
                    }
                    className={cn(
                      inputClass,
                      "money flex-1 py-2 disabled:opacity-60"
                    )}
                  />
                </li>
              );
            })}
          </ul>
          <input
            type="hidden"
            name="exactAmounts"
            value={JSON.stringify(Object.fromEntries(exactEntries))}
          />
          <input type="hidden" name="splitType" value="exact" />
        </div>
      )}

      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-canvas/40 px-3 text-sm text-muted">
        <input
          type="checkbox"
          name="isFixedCost"
          value="true"
          checked={isFixedCost}
          onChange={(event) => setIsFixedCost(event.target.checked)}
          className="h-4 w-4 accent-cobalt"
        />
        Fixed / inherent cost known up front
      </label>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {error}
        </p>
      ) : null}

      <SubmitButton
        pendingLabel={expense ? "Saving…" : "Adding…"}
        className={buttonClasses({ className: "w-full" })}
      >
        {expense ? "Save changes" : "Add expense"}
      </SubmitButton>
    </form>
  );
}

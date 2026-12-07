"use client";

import { useMemo, useState } from "react";
import type { Expense, Member, SplitType } from "@/lib/types";
import { resolveIncludedMemberIds } from "@/lib/lateJoiners";
import { fromCents, toCents } from "@/lib/money";
import { CATEGORY_LABELS, EXPENSE_CATEGORIES } from "@/lib/labels";
import {
  addExpenseAction,
  updateExpenseAction,
} from "@/app/actions/expenses";
import SubmitButton from "@/components/SubmitButton";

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

const INPUT_CLASSES =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400";
const LABEL_CLASSES =
  "mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300";
const SELECT_CLASSES =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

export default function ExpenseForm({
  tripId,
  members,
  defaultDate,
  expense,
}: {
  tripId: string;
  members: Member[];
  defaultDate: string;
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

  const autoIds = useMemo(
    () => resolveIncludedMemberIds({ members, date }),
    [members, date]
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
    setOverrides((prev) => ({
      ...prev,
      [id]: effectiveChecked(id) ? "exclude" : "include",
    }));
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
      className={`space-y-4 rounded-2xl border bg-white p-5 shadow-sm dark:bg-slate-900 ${
        expense
          ? "border-2 border-indigo-300 dark:border-indigo-700"
          : "border border-slate-200 dark:border-slate-800"
      }`}
    >
      <input type="hidden" name="tripId" value={tripId} />
      {expense ? (
        <input type="hidden" name="expenseId" value={expense.id} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={LABEL_CLASSES}>Title</label>
          <input
            name="title"
            required
            defaultValue={expense?.title}
            placeholder="e.g. Dinner in Jaipur"
            className={INPUT_CLASSES}
          />
        </div>
        <div>
          <label className={LABEL_CLASSES}>Amount</label>
          <input
            name="amount"
            required
            inputMode="decimal"
            defaultValue={expense ? fromCents(expense.amountCents) : undefined}
            placeholder="e.g. 2400"
            className={INPUT_CLASSES}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className={LABEL_CLASSES}>Category</label>
          <select
            name="category"
            defaultValue={expense?.category ?? "stay"}
            className={SELECT_CLASSES}
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL_CLASSES}>Date</label>
          <input
            name="date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={SELECT_CLASSES}
          />
        </div>
        <div>
          <label className={LABEL_CLASSES}>Paid by</label>
          <select
            name="paidByMemberId"
            defaultValue={
              expense?.paidByMemberId ??
              (members.find((m) => m.role === "admin")?.id ?? members[0]?.id)
            }
            className={SELECT_CLASSES}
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
        <label className={LABEL_CLASSES}>Split type</label>
        <div className="flex gap-2">
          {(["equal", "exact"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSplitType(t)}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                splitType === t
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {t === "equal" ? "Equal split" : "Exact amounts"}
            </button>
          ))}
        </div>
      </div>

      {splitType === "equal" ? (
        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Auto-included based on join/leave dates. Toggle to override.
          </p>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {members.map((m) => {
              const checked = effectiveChecked(m.id);
              const overridden = overrides[m.id] !== undefined;
              return (
                <li key={m.id}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(m.id)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 dark:border-slate-600 dark:bg-slate-950"
                    />
                    <span className="text-sm text-slate-800 dark:text-slate-200">
                      {m.name}
                    </span>
                    {m.leftAt ? (
                      <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
                        left
                      </span>
                    ) : null}
                    {overridden ? (
                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                        {overrides[m.id]}
                      </span>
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
        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Enter each person&apos;s exact share.
          </p>
          <ul className="mt-2 space-y-1">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-2">
                <span className="w-28 text-sm text-slate-800 dark:text-slate-200">
                  {m.name}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={exactInputs[m.id] ?? ""}
                  onChange={(e) =>
                    setExactInputs((prev) => ({
                      ...prev,
                      [m.id]: e.target.value,
                    }))
                  }
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
              </li>
            ))}
          </ul>
          <input
            type="hidden"
            name="exactAmounts"
            value={JSON.stringify(Object.fromEntries(exactEntries))}
          />
          <input type="hidden" name="splitType" value="exact" />
        </div>
      )}

      <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
        <input
          type="checkbox"
          name="isFixedCost"
          value="true"
          defaultChecked={expense?.isFixedCost ?? false}
          className="h-4 w-4 rounded border-slate-300 text-indigo-600 dark:border-slate-600 dark:bg-slate-950"
        />
        Fixed / inherent cost known up front
      </label>

      {error ? (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </p>
      ) : null}

      <SubmitButton
        pendingLabel={expense ? "Saving…" : "Adding…"}
        className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {expense ? "Save changes" : "Add expense"}
      </SubmitButton>
    </form>
  );
}

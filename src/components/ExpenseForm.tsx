"use client";

import { useMemo, useState } from "react";
import type { Member, SplitType } from "@/lib/types";
import { resolveIncludedMemberIds } from "@/lib/lateJoiners";
import { toCents } from "@/lib/money";
import { CATEGORY_LABELS, EXPENSE_CATEGORIES } from "@/lib/labels";
import { addExpenseAction } from "@/app/actions/expenses";

type Override = "include" | "exclude";

export default function ExpenseForm({
  tripId,
  members,
  defaultDate,
}: {
  tripId: string;
  members: Member[];
  defaultDate: string;
}) {
  const [splitType, setSplitType] = useState<SplitType>("equal");
  const [date, setDate] = useState(defaultDate);
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const [exactInputs, setExactInputs] = useState<Record<string, string>>({});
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
      action={addExpenseAction}
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <input type="hidden" name="tripId" value={tripId} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Title
          </label>
          <input
            name="title"
            required
            placeholder="e.g. Dinner in Jaipur"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Amount
          </label>
          <input
            name="amount"
            required
            inputMode="decimal"
            placeholder="e.g. 2400"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Category
          </label>
          <select
            name="category"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Date
          </label>
          <input
            name="date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Paid by
          </label>
          <select
            name="paidByMemberId"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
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
        <label className="mb-1 block text-sm font-medium text-slate-700">
          Split type
        </label>
        <div className="flex gap-2">
          {(["equal", "exact"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSplitType(t)}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                splitType === t
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-300 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t === "equal" ? "Equal split" : "Exact amounts"}
            </button>
          ))}
        </div>
      </div>

      {splitType === "equal" ? (
        <div className="rounded-xl border border-slate-200 p-3">
          <p className="text-xs text-slate-500">
            Auto-included based on join/leave dates. Toggle to override.
          </p>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {members.map((m) => {
              const checked = effectiveChecked(m.id);
              const overridden = overrides[m.id] !== undefined;
              return (
                <li key={m.id}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(m.id)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    <span className="text-sm text-slate-800">{m.name}</span>
                    {m.leftAt ? (
                      <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-600">
                        left
                      </span>
                    ) : null}
                    {overridden ? (
                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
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
        <div className="rounded-xl border border-slate-200 p-3">
          <p className="text-xs text-slate-500">
            Enter each person&apos;s exact share.
          </p>
          <ul className="mt-2 space-y-1">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-2">
                <span className="w-28 text-sm text-slate-800">{m.name}</span>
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
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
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

      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input
          type="checkbox"
          name="isFixedCost"
          value="true"
          className="h-4 w-4 rounded border-slate-300 text-indigo-600"
        />
        Fixed / inherent cost known up front
      </label>

      {error ? (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700"
      >
        Add expense
      </button>
    </form>
  );
}

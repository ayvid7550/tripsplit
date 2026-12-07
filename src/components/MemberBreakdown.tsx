// Expandable "why" panel for one member: the expenses behind their running
// balance. Pure server component — the breakdown comes from the same split
// logic as settlement, so it is deterministic and integer-cents throughout.

import { buildMemberBreakdown } from "@/lib/analytics";
import { formatMoney } from "@/lib/money";
import { CATEGORY_LABELS, formatDate } from "@/lib/labels";
import type { Balance } from "@/lib/settlement";
import type { Currency, Expense, Member } from "@/lib/types";

function formatSigned(cents: number, currency: Currency): string {
  if (cents === 0) return formatMoney(0, currency);
  return `${cents > 0 ? "+" : "−"}${formatMoney(Math.abs(cents), currency)}`;
}

export default function MemberBreakdown({
  member,
  balance,
  members,
  expenses,
  currency,
  maxPerson,
}: {
  member: Member;
  balance: Balance;
  members: Member[];
  expenses: Expense[];
  currency: Currency;
  maxPerson: number;
}) {
  const breakdown = buildMemberBreakdown(member.id, members, expenses);

  return (
    <details className="group rounded-xl border border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/30">
      <summary className="cursor-pointer list-none px-3 py-2.5 [&::-webkit-details-marker]:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              {member.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="truncate text-sm font-medium text-slate-700 dark:text-slate-200">
              {member.name}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                balance.netCents > 0
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : balance.netCents < 0
                    ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                    : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
              }`}
            >
              {formatSigned(balance.netCents, currency)}
            </span>
            <span
              aria-hidden
              className="text-xs text-slate-400 transition-transform group-open:rotate-180 dark:text-slate-500"
            >
              ▾
            </span>
          </div>
        </div>

        <div className="mt-2">
          <ShareBar
            label="Paid"
            value={balance.paidCents}
            max={maxPerson}
            color="bg-emerald-500"
            currency={currency}
          />
          <ShareBar
            label="Consumed"
            value={balance.owedCents}
            max={maxPerson}
            color="bg-indigo-500"
            currency={currency}
          />
        </div>
      </summary>

      <div className="border-t border-slate-200 px-3 py-3 dark:border-slate-800">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Paid {formatMoney(balance.paidCents, currency)} − consumed{" "}
          {formatMoney(balance.owedCents, currency)} ={" "}
          <span className="font-medium text-slate-700 dark:text-slate-200">
            net {formatSigned(balance.netCents, currency)}
          </span>
          .
        </p>

        {breakdown.contributions.length === 0 ? (
          <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
            No expenses involve this member yet.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
            {breakdown.contributions.map((c) => (
              <li
                key={c.expenseId}
                className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2 text-xs"
              >
                <span className="min-w-0 flex-1">
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {c.title}
                  </span>
                  <span className="ml-2 text-slate-400 dark:text-slate-500">
                    {formatDate(c.date)} · {CATEGORY_LABELS[c.category]}
                  </span>
                </span>
                <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  share {formatMoney(c.shareCents, currency)}
                </span>
                {c.paidByMe ? (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    paid {formatMoney(c.amountCents, currency)}
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    paid by {c.payerName}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

function ShareBar({
  label,
  value,
  max,
  color,
  currency,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
  currency: Currency;
}) {
  return (
    <div className="mb-1.5 flex items-center gap-2">
      <span className="w-16 shrink-0 text-xs text-slate-400 dark:text-slate-500">
        {label}
      </span>
      <div className="h-4 flex-1 overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
        <div
          className={`h-full ${color}`}
          style={{ width: `${(value / max) * 100}%` }}
        />
      </div>
      <span className="w-24 shrink-0 text-right text-xs font-medium text-slate-600 dark:text-slate-300">
        {formatMoney(value, currency)}
      </span>
    </div>
  );
}

import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTripFull } from "@/lib/data";
import { computeNetBalances, expenseSplits } from "@/lib/settlement";
import { formatMoney } from "@/lib/money";
import { CATEGORY_LABELS, formatDate } from "@/lib/labels";
import type { Expense, Member } from "@/lib/types";
import TripNav from "@/components/TripNav";
import PageSkeleton from "@/components/PageSkeleton";
import ExpenseForm from "@/components/ExpenseForm";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import { deleteExpenseAction } from "@/app/actions/expenses";

export default function ExpensesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; edit?: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <Suspense fallback={<PageSkeleton />}>
        <ExpensesContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ExpensesContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; edit?: string }>;
}) {
  const [{ id }, { error, edit }] = await Promise.all([params, searchParams]);
  const data = await getTripFull(id);
  if (!data) notFound();

  const { trip, members, expenses } = data;
  const balances = computeNetBalances(members, expenses);
  const editing = edit ? expenses.find((e) => e.id === edit) : undefined;

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
        Expenses
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        {trip.name} · {expenses.length} expense{expenses.length === 1 ? "" : "s"}
      </p>

      <div className="mt-5">
        <TripNav tripId={trip.id} active="expenses" />
      </div>
      <RealtimeRefresh tripId={trip.id} />

      {error ? (
        <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </p>
      ) : null}

      <LiveBalances members={members} balances={balances} currency={trip.currency} />

      <section id="expense-form" className="mt-8 scroll-mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {editing ? "Edit expense" : "Add expense"}
          </h2>
          {editing ? (
            <a
              href={`/trips/${trip.id}/expenses`}
              className="text-sm font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            >
              Cancel edit
            </a>
          ) : null}
        </div>
        <div className="mt-3">
          <ExpenseForm
            key={editing?.id ?? "new"}
            tripId={trip.id}
            members={members}
            defaultDate={trip.startDate}
            expense={editing}
          />
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          All expenses
        </h2>
        {expenses.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
            No expenses yet — add your first one above.
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {expenses.map((expense) => (
              <ExpenseRow
                key={expense.id}
                tripId={trip.id}
                expense={expense}
                members={members}
                currency={trip.currency}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function LiveBalances({
  members,
  balances,
  currency,
}: {
  members: Member[];
  balances: { memberId: string; paidCents: number; owedCents: number; netCents: number }[];
  currency: Parameters<typeof formatMoney>[1];
}) {
  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 className="font-semibold text-slate-900 dark:text-slate-100">
        Live balances
      </h2>
      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
        Positive = owed money · negative = owes money
      </p>
      <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
        {members.map((m) => {
          const b = balances.find((x) => x.memberId === m.id);
          const net = b?.netCents ?? 0;
          return (
            <li key={m.id} className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  {m.name.slice(0, 1).toUpperCase()}
                </div>
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {m.name}
                </span>
              </div>
              <div className="text-right">
                <p
                  className={`text-sm font-semibold ${
                    net > 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : net < 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-slate-400 dark:text-slate-500"
                  }`}
                >
                  {net >= 0 ? "+" : "−"}
                  {formatMoney(Math.abs(net), currency)}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  paid {formatMoney(b?.paidCents ?? 0, currency)} · share{" "}
                  {formatMoney(b?.owedCents ?? 0, currency)}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ExpenseRow({
  tripId,
  expense,
  members,
  currency,
}: {
  tripId: string;
  expense: Expense;
  members: Member[];
  currency: Parameters<typeof formatMoney>[1];
}) {
  const memberName = (id: string) => members.find((m) => m.id === id)?.name ?? "Unknown";
  const shares = expenseSplits(expense, members);
  const splitSummary =
    expense.splitType === "exact"
      ? shares.map((s) => `${memberName(s.memberId)} ${formatMoney(s.amountCents, currency)}`).join(", ")
      : (() => {
          const amounts = shares.map((s) => s.amountCents);
          const allEqual = amounts.every((a) => a === amounts[0]);
          if (allEqual) {
            return `Split among ${shares.length} · ${formatMoney(amounts[0], currency)} each`;
          }
          const min = Math.min(...amounts);
          const max = Math.max(...amounts);
          return `Split among ${shares.length} · ${formatMoney(min, currency)}–${formatMoney(max, currency)}`;
        })();

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">
              {expense.title}
            </h3>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {CATEGORY_LABELS[expense.category]}
            </span>
            {expense.isFixedCost ? (
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300">
                fixed
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {formatDate(expense.date)} · paid by {memberName(expense.paidByMemberId)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {splitSummary}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="mr-1 text-lg font-bold text-slate-900 dark:text-slate-100">
            {formatMoney(expense.amountCents, currency)}
          </span>
          <a
            href={`/trips/${tripId}/expenses?edit=${expense.id}#expense-form`}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Edit
          </a>
          <form action={deleteExpenseAction}>
            <input type="hidden" name="tripId" value={tripId} />
            <input type="hidden" name="expenseId" value={expense.id} />
            <ConfirmSubmit
              message={`Delete “${expense.title}”? This cannot be undone.`}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/50"
            >
              Delete
            </ConfirmSubmit>
          </form>
        </div>
      </div>
    </li>
  );
}

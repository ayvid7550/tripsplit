import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTripFull } from "@/lib/data";
import { getSessionMember } from "@/lib/session";
import { computeNetBalances, expenseSplits } from "@/lib/settlement";
import { formatMoney } from "@/lib/money";
import { defaultExpenseDate } from "@/lib/dates";
import { CATEGORY_LABELS, formatDate } from "@/lib/labels";
import type { Currency, Expense, Member } from "@/lib/types";
import TripNav from "@/components/TripNav";
import TripFab from "@/components/TripFab";
import PageSkeleton from "@/components/PageSkeleton";
import ExpenseForm from "@/components/ExpenseForm";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import Avatar from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import { buttonClasses } from "@/components/ui/Button";
import { deleteExpenseAction } from "@/app/actions/expenses";

function signedMoney(cents: number, currency: Currency): string {
  if (cents === 0) return formatMoney(0, currency);
  return `${cents > 0 ? "+" : "−"}${formatMoney(Math.abs(cents), currency)}`;
}

export default function ExpensesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; edit?: string; conflict?: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-4 sm:py-8 md:pb-8">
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
  searchParams: Promise<{ error?: string; edit?: string; conflict?: string }>;
}) {
  const [{ id }, { error, edit, conflict }] = await Promise.all([params, searchParams]);
  const data = await getTripFull(id);
  if (!data) notFound();

  const { trip, members, expenses } = data;
  const balances = computeNetBalances(members, expenses);
  const editing = edit ? expenses.find((e) => e.id === edit) : undefined;
  const totalCents = expenses.reduce((sum, e) => sum + e.amountCents, 0);
  const me = await getSessionMember(trip.id);
  const canEdit = me !== null && trip.status === "active";

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="rule-dot text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            Money log
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.2rem,6vw,3.2rem)] leading-[1.03] tracking-tight text-ink">
            Expenses
          </h1>
          <p className="mt-1 text-sm text-muted">
            {trip.name} · {expenses.length} expense
            {expenses.length === 1 ? "" : "s"}
          </p>
        </div>
        <Badge variant="cobalt" className="money">
          {formatMoney(totalCents, trip.currency)} total
        </Badge>
      </div>

      <div className="mt-5">
        <TripNav tripId={trip.id} active="expenses" />
      </div>

      {conflict ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
        >
          Someone else changed{" "}
          <span className="font-semibold">
            {conflict.split(",").join(", ")}
          </span>{" "}
          while you were editing. Your other changes were saved; the latest
          values are shown below — review and save again.
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {error}
        </p>
      ) : null}

      <LiveBalances
        members={members}
        balances={balances}
        currency={trip.currency}
      />

      <section id="expense-form" className="mt-6 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="rule-dot text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
              {editing ? "Editing" : "Quick add"}
            </p>
            <h2 className="mt-2 font-display text-[clamp(1.8rem,5vw,2.4rem)] leading-tight tracking-tight text-ink">
              {editing ? "Edit expense" : "Add expense"}
            </h2>
          </div>
          {editing ? (
            <a
              href={`/trips/${trip.id}/expenses`}
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              Cancel edit
            </a>
          ) : null}
        </div>
        <div className="mt-3">
          {canEdit ? (
            <ExpenseForm
              key={editing?.id ?? "new"}
              tripId={trip.id}
              members={members}
              defaultDate={defaultExpenseDate(trip.startDate)}
              isAdmin={me?.role === "admin"}
              expense={editing}
            />
          ) : (
            <p className="rounded-2xl border border-dashed border-line bg-canvas/40 px-4 py-6 text-sm text-muted">
              {trip.status === "closed"
                ? "This trip is closed. Reopen it from the overview to add or edit expenses."
                : "Join this trip with its code to add or edit expenses."}
            </p>
          )}
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-end justify-between gap-2">
          <h2 className="font-display text-[clamp(1.8rem,5vw,2.4rem)] leading-tight tracking-tight text-ink">
            All expenses
          </h2>
          <span className="text-xs text-muted">
            {expenses.length} logged
          </span>
        </div>
        {expenses.length === 0 ? (
          <Card
            variant="dashed"
            className="mt-3 px-6 py-10 text-center text-sm text-muted"
          >
            No expenses yet — add your first one above.
          </Card>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {expenses.map((expense) => (
              <ExpenseRow
                key={expense.id}
                tripId={trip.id}
                expense={expense}
                members={members}
                currency={trip.currency}
                canModify={
                  me?.role === "admin" || me?.id === expense.paidByMemberId
                }
              />
            ))}
          </ul>
        )}
      </section>

      {canEdit ? <TripFab tripId={trip.id} /> : null}
    </>
  );
}

function LiveBalances({
  members,
  balances,
  currency,
}: {
  members: Member[];
  balances: {
    memberId: string;
    paidCents: number;
    owedCents: number;
    netCents: number;
  }[];
  currency: Currency;
}) {
  return (
    <Card className="mt-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-sans text-lg font-bold tracking-tight text-ink">
            Live balances
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Positive = owed money · negative = owes money
          </p>
        </div>
        <Badge variant="neutral">
          {members.length} {members.length === 1 ? "person" : "people"}
        </Badge>
      </div>

      <ul className="mt-3 divide-y divide-line">
        {members.map((m) => {
          const b = balances.find((x) => x.memberId === m.id);
          const net = b?.netCents ?? 0;
          return (
            <li
              key={m.id}
              className="flex items-center justify-between gap-3 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar name={m.name} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {m.name}
                  </p>
                  <p className="money text-[11px] text-muted">
                    paid {formatMoney(b?.paidCents ?? 0, currency)} · share{" "}
                    {formatMoney(b?.owedCents ?? 0, currency)}
                  </p>
                </div>
              </div>
              <Badge
                variant={net > 0 ? "success" : net < 0 ? "danger" : "neutral"}
                className="money shrink-0"
              >
                {signedMoney(net, currency)}
              </Badge>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function ExpenseRow({
  tripId,
  expense,
  members,
  currency,
  canModify,
}: {
  tripId: string;
  expense: Expense;
  members: Member[];
  currency: Currency;
  canModify: boolean;
}) {
  const memberName = (id: string) =>
    members.find((m) => m.id === id)?.name ?? "Unknown";
  const shares = expenseSplits(expense, members);
  const splitSummary =
    expense.splitType === "exact"
      ? shares
          .map(
            (s) =>
              `${memberName(s.memberId)} ${formatMoney(s.amountCents, currency)}`
          )
          .join(", ")
      : (() => {
          const amounts = shares.map((s) => s.amountCents);
          const allEqual = amounts.every((a) => a === amounts[0]);
          if (allEqual) {
            return `Split among ${shares.length} · ${formatMoney(
              amounts[0],
              currency
            )} each`;
          }
          const min = Math.min(...amounts);
          const max = Math.max(...amounts);
          return `Split among ${shares.length} · ${formatMoney(
            min,
            currency
          )}–${formatMoney(max, currency)}`;
        })();

  return (
    <li>
      <Card className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-sans text-base font-bold tracking-tight text-ink">
                {expense.title}
              </h3>
              <Badge variant="neutral">
                {CATEGORY_LABELS[expense.category]}
              </Badge>
              {expense.isFixedCost ? (
                <Badge variant="cobalt">fixed</Badge>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-muted">
              {formatDate(expense.date)} · paid by{" "}
              <span className="font-medium text-ink">
                {memberName(expense.paidByMemberId)}
              </span>
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {splitSummary}
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
            <span className="money font-display text-2xl leading-none tracking-tight text-ink">
              {formatMoney(expense.amountCents, currency)}
            </span>
            {canModify ? (
              <div className="flex items-center gap-1.5">
                <a
                  href={`/trips/${tripId}/expenses?edit=${expense.id}#expense-form`}
                  className={buttonClasses({
                    variant: "secondary",
                    size: "sm",
                  })}
                >
                  Edit
                </a>
                <form action={deleteExpenseAction}>
                  <input type="hidden" name="tripId" value={tripId} />
                  <input type="hidden" name="expenseId" value={expense.id} />
                  <ConfirmSubmit
                    message={`Delete “${expense.title}”? This cannot be undone.`}
                    className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                  >
                    Delete
                  </ConfirmSubmit>
                </form>
              </div>
            ) : null}
          </div>
        </div>
      </Card>
    </li>
  );
}

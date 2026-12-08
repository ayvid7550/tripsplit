import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTripFull } from "@/lib/data";
import { computeNetBalances, minimizeTransactions } from "@/lib/settlement";
import { buildDailySeries } from "@/lib/analytics";
import { formatMoney } from "@/lib/money";
import { buildUpiUri } from "@/lib/upi";
import { countSettled, isSettlementPaid } from "@/lib/settlementProgress";
import { getSessionMember } from "@/lib/session";
import { CATEGORY_LABELS, formatDate } from "@/lib/labels";
import type { ExpenseCategory } from "@/lib/types";
import TripNav from "@/components/TripNav";
import TripFab from "@/components/TripFab";
import PageSkeleton from "@/components/PageSkeleton";
import LineChart from "@/components/LineChart";
import AreaChart from "@/components/AreaChart";
import CategoryDonut from "@/components/CategoryDonut";
import MemberBreakdown from "@/components/MemberBreakdown";
import EmailSettlementForm from "@/components/EmailSettlementForm";
import Avatar from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import Stat from "@/components/ui/Stat";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { IconCheck, IconExpenses } from "@/components/ui/icons";
import { toggleSettlementPaidAction } from "@/app/actions/trips";

// Fixed, high-contrast palette for member lines (works on light + dark).
const LINE_COLORS = [
  "#1e3aff",
  "#6b80ff",
  "#8b9dff",
  "#cbff3c",
  "#5b5f66",
  "#4d66ff",
  "#a2a6ae",
  "#1630db",
];

export default function AnalysisPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-4 sm:py-8 md:pb-8">
      <Suspense fallback={<PageSkeleton />}>
        <AnalysisContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AnalysisContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const data = await getTripFull(id);
  if (!data) notFound();

  const { trip, members, expenses } = data;
  const me = await getSessionMember(trip.id);
  const balances = computeNetBalances(members, expenses);
  const transactions = minimizeTransactions(balances);
  const daily = buildDailySeries(members, expenses);

  const totalCents = expenses.reduce((s, e) => s + e.amountCents, 0);

  const categoryTotals = new Map<ExpenseCategory, number>();
  const dayTotals = new Map<string, number>();
  for (const e of expenses) {
    categoryTotals.set(
      e.category,
      (categoryTotals.get(e.category) ?? 0) + e.amountCents
    );
    dayTotals.set(e.date, (dayTotals.get(e.date) ?? 0) + e.amountCents);
  }
  const categories = [...categoryTotals.entries()].sort((a, b) => b[1] - a[1]);
  const days = [...dayTotals.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const maxDay = Math.max(1, ...days.map(([, v]) => v));
  const maxPerson = Math.max(
    1,
    ...balances.flatMap((b) => [b.paidCents, b.owedCents])
  );

  const labels = daily.points.map((p) => p.date);
  const balanceSeries = members.map((m, i) => ({
    id: m.id,
    label: m.name,
    color: LINE_COLORS[i % LINE_COLORS.length],
    values: daily.points.map((p) => p.netByMember[m.id] ?? 0),
  }));
  const spendValues = daily.points.map((p) => p.cumulativeSpendCents);

  const closed = trip.status === "closed";
  const settledKeys = trip.settledKeys ?? [];
  const settledCount = countSettled(settledKeys, transactions);
  const settledPercent =
    transactions.length === 0
      ? 100
      : Math.round((settledCount / transactions.length) * 100);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="rule-dot text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            Trip analysis
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.2rem,6vw,3.3rem)] leading-[1.03] tracking-tight text-ink">
            Analysis{" "}
            <span className="italic text-cobalt">&amp; settlement</span>
          </h1>
          <p className="mt-1 text-sm text-muted">
            {trip.name} · {formatDate(trip.startDate)} –{" "}
            {formatDate(trip.endDate)} · {trip.currency}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={closed ? "neutral" : "lime"} dot>
            {closed ? "Trip closed" : "In progress"}
          </Badge>
          <Badge variant="cobalt" className="money">
            {formatMoney(totalCents, trip.currency)} total
          </Badge>
        </div>
      </div>

      <div className="mt-5">
        <TripNav tripId={trip.id} active="analysis" />
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {error}
        </p>
      ) : null}

      {expenses.length === 0 ? (
        <Card variant="dashed" className="mt-6 px-6 py-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cobalt-tint text-cobalt">
            <IconExpenses className="h-6 w-6" />
          </span>
          <h2 className="mt-3 font-sans text-lg font-bold tracking-tight text-ink">
            No expenses to analyse yet
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            Add some expenses and this page becomes a live dashboard with
            categories, balances and a settlement plan.
          </p>
          <Link
            href={`/trips/${trip.id}/expenses#expense-form`}
            className={buttonClasses({ className: "mt-5" })}
          >
            Add the first expense
          </Link>
        </Card>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              accent
              label="Total trip cost"
              value={formatMoney(totalCents, trip.currency)}
              hint={`${expenses.length} expense${expenses.length === 1 ? "" : "s"}`}
            />
            <Stat
              label="Categories"
              value={`${categories.length}`}
              hint={categories
                .slice(0, 2)
                .map(([c]) => CATEGORY_LABELS[c])
                .join(" · ")}
            />
            <Stat
              label="Settlement"
              value={`${transactions.length}`}
              hint={`payment${transactions.length === 1 ? "" : "s"} to settle`}
            />
            <Stat
              label="Settled"
              value={`${settledPercent}%`}
              hint={`${settledCount} of ${transactions.length} done`}
            />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card className="p-5 sm:p-6">
              <CardTitle
                eyebrow="Where it went"
                title="Category breakdown"
                description="Every rupee grouped by the kind of expense."
              />
              <div className="mt-5">
                <CategoryDonut
                  categories={categories}
                  totalCents={totalCents}
                  currency={trip.currency}
                />
              </div>
            </Card>

            <Card className="p-5 sm:p-6">
              <CardTitle
                eyebrow="Pace"
                title="Cumulative spend"
                description="Trip spend accumulated day by day as expenses are logged."
              />
              <div className="mt-4">
                <AreaChart
                  labels={labels}
                  values={spendValues}
                  currency={trip.currency}
                  ariaLabel="Area chart of cumulative trip spend over the trip"
                />
              </div>
            </Card>
          </div>

          <Card className="mt-4 p-5 sm:p-6">
            <CardTitle
              eyebrow="Running"
              title="Balance over time"
              description="Each line is a member's running net balance. Above zero means they are owed; below zero means they owe."
            />
            <div className="mt-4">
              <LineChart
                labels={labels}
                series={balanceSeries}
                currency={trip.currency}
                ariaLabel="Line chart of each member's running net balance over the trip"
              />
            </div>
          </Card>

          <div className="mt-4 grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
            <Card className="self-start p-5 sm:p-6">
              <CardTitle
                eyebrow="Day by day"
                title="Daily spend"
                description="Which days carried the budget."
              />
              <div className="mt-5 flex h-40 gap-1.5 sm:gap-2">
                {days.map(([date, value]) => (
                  <div
                    key={date}
                    className="group flex min-w-0 flex-1 flex-col gap-1"
                    title={`${formatDate(date)} · ${formatMoney(
                      value,
                      trip.currency
                    )}`}
                  >
                    <div className="flex min-h-0 flex-1 items-end">
                      <div
                        className="w-full rounded-t-md bg-cobalt/80 transition-colors group-hover:bg-cobalt"
                        style={{
                          height: `${Math.max((value / maxDay) * 100, 4)}%`,
                        }}
                      />
                    </div>
                    <span className="text-center text-[9px] text-muted">
                      {new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5 sm:p-6">
              <CardTitle
                eyebrow="Fair share"
                title="Who paid vs consumed"
                description="Net balance = paid − consumed. Expand a member to see the expenses behind their share."
              />
              <div className="mt-4 space-y-2">
                {balances.map((balance) => {
                  const member = members.find((m) => m.id === balance.memberId);
                  if (!member) return null;
                  return (
                    <MemberBreakdown
                      key={balance.memberId}
                      member={member}
                      balance={balance}
                      members={members}
                      expenses={expenses}
                      currency={trip.currency}
                      maxPerson={maxPerson}
                    />
                  );
                })}
              </div>
            </Card>
          </div>

          <Card className="mt-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <CardTitle
                eyebrow="Final step"
                title="Settlement plan"
                description="The fewest payments needed to settle every balance."
              />
              <Badge
                variant={
                  transactions.length === 0 || settledCount === transactions.length
                    ? "lime"
                    : "cobalt"
                }
              >
                {settledCount}/{transactions.length} settled
              </Badge>
            </div>

            {transactions.length === 0 ? (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-lime/70 bg-lime/15 px-4 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-lime text-lime-ink">
                  <IconCheck className="h-4 w-4" />
                </span>
                <p className="text-sm font-medium text-ink">
                  Everyone is settled — no payments needed.
                </p>
              </div>
            ) : (
              <>
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-muted">
                      {settledCount} of {transactions.length}{" "}
                      {transactions.length === 1 ? "payment" : "payments"} settled
                    </span>
                    <span className="money font-semibold text-ink">
                      {settledPercent}%
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-lime transition-[width] duration-500"
                      style={{ width: `${settledPercent}%` }}
                    />
                  </div>
                </div>

                <ul className="mt-4 space-y-2">
                  {transactions.map((t, i) => {
                    const creditor = members.find((m) => m.id === t.toMemberId);
                    const debtor = members.find((m) => m.id === t.fromMemberId);
                    const fromName = debtor?.name ?? "Unknown";
                    const toName = creditor?.name ?? "Unknown";
                    const paid = isSettlementPaid(settledKeys, t);
                    const upiUri = creditor
                      ? buildUpiUri({
                          upiId: creditor.upiId ?? "",
                          payeeName: creditor.name,
                          amountCents: t.amountCents,
                          currency: trip.currency,
                          note: `${trip.name} settlement`,
                        })
                      : null;

                    return (
                      <li
                        key={`${t.fromMemberId}-${t.toMemberId}-${i}`}
                        className={cn(
                          "rounded-2xl border p-3 transition-colors sm:p-4",
                          paid
                            ? "border-lime/70 bg-lime/10"
                            : "border-line bg-canvas/40"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex shrink-0 items-center">
                            <Avatar name={fromName} size="sm" ring />
                            <span
                              aria-hidden
                              className="relative z-10 -mx-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-line bg-surface text-[9px] text-muted"
                            >
                              →
                            </span>
                            <Avatar name={toName} size="sm" ring />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-ink">
                              <span className="font-semibold">{fromName}</span>{" "}
                              <span className="text-muted">pays</span>{" "}
                              <span className="font-semibold">{toName}</span>
                            </p>
                            <p
                              className={cn(
                                "money mt-0.5 text-lg font-semibold tracking-tight",
                                paid ? "text-muted line-through" : "text-ink"
                              )}
                            >
                              {formatMoney(t.amountCents, trip.currency)}
                            </p>
                          </div>
                          {paid ? (
                            <Badge variant="success" className="shrink-0">
                              Paid ✓
                            </Badge>
                          ) : (
                            <span className="hidden shrink-0 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted sm:block">
                              Transfer {i + 1}
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {upiUri ? (
                            <a
                              href={upiUri}
                              aria-label={`Pay ${toName} ${formatMoney(
                                t.amountCents,
                                trip.currency
                              )} via UPI`}
                              className={buttonClasses({
                                variant: "secondary",
                                size: "sm",
                              })}
                            >
                              Pay via UPI
                            </a>
                          ) : (
                            <span className="text-[11px] text-muted">
                              No UPI on file
                            </span>
                          )}
                          {me?.role === "admin" ||
                          me?.id === t.fromMemberId ? (
                            <form action={toggleSettlementPaidAction}>
                              <input
                                type="hidden"
                                name="tripId"
                                value={trip.id}
                              />
                              <input
                                type="hidden"
                                name="fromMemberId"
                                value={t.fromMemberId}
                              />
                              <input
                                type="hidden"
                                name="toMemberId"
                                value={t.toMemberId}
                              />
                              <input
                                type="hidden"
                                name="amountCents"
                                value={t.amountCents}
                              />
                              <button
                                type="submit"
                                aria-pressed={paid}
                                aria-label={`${
                                  paid ? "Mark unpaid" : "Mark paid"
                                }: ${fromName} to ${toName}`}
                                className={buttonClasses({
                                  variant: paid ? "ghost" : "secondary",
                                  size: "sm",
                                })}
                              >
                                {paid ? "Mark unpaid" : "Mark paid"}
                              </button>
                            </form>
                          ) : (
                            <span className="text-[11px] text-muted">
                              Only {fromName} or an admin can mark this paid
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}

            <EmailSettlementForm
              tripId={trip.id}
              defaultEmail={me?.email ?? ""}
            />
          </Card>
        </>
      )}

      <TripFab tripId={trip.id} />
    </>
  );
}

function CardTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div>
      <p className="rule-dot text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
        {eyebrow}
      </p>
      <h2 className="mt-2 font-sans text-lg font-bold tracking-tight text-ink">
        {title}
      </h2>
      {description ? (
        <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>
      ) : null}
    </div>
  );
}

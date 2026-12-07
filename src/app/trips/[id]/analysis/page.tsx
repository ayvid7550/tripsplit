import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTripFull } from "@/lib/data";
import { computeNetBalances, minimizeTransactions } from "@/lib/settlement";
import { buildDailySeries } from "@/lib/analytics";
import { formatMoney } from "@/lib/money";
import { buildUpiUri } from "@/lib/upi";
import { countSettled, isSettlementPaid } from "@/lib/settlementProgress";
import { getSessionMember } from "@/lib/session";
import { CATEGORY_LABELS } from "@/lib/labels";
import type { ExpenseCategory, Member } from "@/lib/types";
import TripNav from "@/components/TripNav";
import PageSkeleton from "@/components/PageSkeleton";
import LineChart from "@/components/LineChart";
import MemberBreakdown from "@/components/MemberBreakdown";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import EmailSettlementForm from "@/components/EmailSettlementForm";
import { toggleSettlementPaidAction } from "@/app/actions/trips";

const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  stay: "bg-indigo-500",
  food: "bg-amber-500",
  transport: "bg-sky-500",
  activities: "bg-emerald-500",
  shopping: "bg-fuchsia-500",
  other: "bg-slate-400",
};

// Fixed, high-contrast palette for member lines (works on light + dark).
const LINE_COLORS = [
  "#6366f1", // indigo
  "#10b981", // emerald
  "#f59e0b", // amber
  "#f43f5e", // rose
  "#0ea5e9", // sky
  "#d946ef", // fuchsia
  "#8b5cf6", // violet
  "#14b8a6", // teal
];

export default function AnalysisPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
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
    categoryTotals.set(e.category, (categoryTotals.get(e.category) ?? 0) + e.amountCents);
    dayTotals.set(e.date, (dayTotals.get(e.date) ?? 0) + e.amountCents);
  }
  const categories = [...categoryTotals.entries()].sort((a, b) => b[1] - a[1]);
  const days = [...dayTotals.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const maxCategory = Math.max(1, ...categories.map(([, v]) => v));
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
  const spendSeries = [
    {
      id: "spend",
      label: "Cumulative spend",
      color: "#6366f1",
      values: daily.points.map((p) => p.cumulativeSpendCents),
    },
  ];

  const closed = trip.status === "closed";
  const settledKeys = trip.settledKeys ?? [];
  const settledCount = countSettled(settledKeys, transactions);

  return (
    <>
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Analysis &amp; settlement
        </h1>
        {closed ? (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            Trip closed
          </span>
        ) : (
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            In progress
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{trip.name}</p>

      <div className="mt-5">
        <TripNav tripId={trip.id} active="analysis" />
        <RealtimeRefresh tripId={trip.id} />
      </div>

      {error ? (
        <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </p>
      ) : null}

      {expenses.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
          Add some expenses to see the analysis and settlement.
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <MetricCard
              label="Total trip cost"
              value={formatMoney(totalCents, trip.currency)}
            />
            <MetricCard label="Expenses" value={`${expenses.length}`} />
            <MetricCard
              label="Settlement payments"
              value={`${transactions.length}`}
            />
          </div>

          <Card title="Category breakdown">
            <div className="space-y-3">
              {categories.map(([category, value]) => (
                <div key={category}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {CATEGORY_LABELS[category]}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {formatMoney(value, trip.currency)}
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${CATEGORY_COLORS[category]}`}
                      style={{ width: `${(value / maxCategory) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Day-wise spending trend">
            <div className="flex h-44 items-end gap-2">
              {days.map(([date, value]) => (
                <div key={date} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {formatMoney(value, trip.currency)}
                  </span>
                  <div
                    className="w-full rounded-t-md bg-indigo-500"
                    style={{ height: `${Math.max((value / maxDay) * 100, 3)}%` }}
                  />
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">
                    {new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Balance over time">
            <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
              Each line is a member&apos;s running net balance after each day&apos;s
              expenses. Above zero means they are owed money; below zero means they
              owe.
            </p>
            <LineChart
              labels={labels}
              series={balanceSeries}
              currency={trip.currency}
              ariaLabel="Line chart of each member's running net balance over the trip"
            />
          </Card>

          <Card title="Cumulative spend">
            <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
              Trip spend accumulated day by day as expenses are logged.
            </p>
            <LineChart
              labels={labels}
              series={spendSeries}
              currency={trip.currency}
              ariaLabel="Line chart of cumulative trip spend over the trip"
            />
          </Card>

          <Card title="Who paid vs. consumed">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Net balance = <strong>paid</strong> − <strong>consumed</strong>.
              Expand a member to see the exact expenses behind their share.
            </p>
            <div className="mt-3 space-y-2.5">
              {balances.map((b) => {
                const member = members.find((m) => m.id === b.memberId)!;
                return (
                  <MemberBreakdown
                    key={b.memberId}
                    member={member}
                    balance={b}
                    members={members}
                    expenses={expenses}
                    currency={trip.currency}
                    maxPerson={maxPerson}
                  />
                );
              })}
            </div>
          </Card>

          <Card title="Settlement plan">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Minimal number of payments to settle every balance.
            </p>
            {transactions.length === 0 ? (
              <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                Everyone is settled — no payments needed. 🎉
              </p>
            ) : (
              <>
                <div className="mt-3">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {settledCount} of {transactions.length}{" "}
                    {transactions.length === 1 ? "payment" : "payments"} settled
                  </p>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{
                        width: `${(settledCount / transactions.length) * 100}%`,
                      }}
                    />
                  </div>
                </div>
                <ul className="mt-3 space-y-2">
                  {transactions.map((t, i) => {
                    const creditor = members.find((m) => m.id === t.toMemberId);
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
                        className={`flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2.5 ${
                          paid
                            ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30"
                            : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/40"
                        }`}
                      >
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                          {i + 1}
                        </span>
                        <span className="text-sm text-slate-700 dark:text-slate-300">
                          <strong>{memberName(t.fromMemberId, members)}</strong> pays{" "}
                          <strong>{memberName(t.toMemberId, members)}</strong>
                        </span>
                        <span
                          className={`ml-auto font-semibold text-slate-900 dark:text-slate-100 ${
                            paid ? "line-through opacity-70" : ""
                          }`}
                        >
                          {formatMoney(t.amountCents, trip.currency)}
                        </span>
                        {upiUri ? (
                          <a
                            href={upiUri}
                            aria-label={`Pay ${creditor?.name} ${formatMoney(
                              t.amountCents,
                              trip.currency
                            )} via UPI`}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:border-slate-700 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
                          >
                            Pay via UPI
                          </a>
                        ) : null}
                        <form action={toggleSettlementPaidAction}>
                          <input type="hidden" name="tripId" value={trip.id} />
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
                            aria-label={`${paid ? "Mark unpaid" : "Mark paid"}: ${memberName(
                              t.fromMemberId,
                              members
                            )} to ${memberName(t.toMemberId, members)}`}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                              paid
                                ? "border-emerald-300 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/60"
                                : "border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            }`}
                          >
                            {paid ? "Paid ✓" : "Mark paid"}
                          </button>
                        </form>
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
    </>
  );
}

function memberName(id: string, members: Member[]): string {
  return members.find((m) => m.id === id)?.name ?? "Unknown";
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
        {label}
      </p>
      <p className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
        {value}
      </p>
    </div>
  );
}

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 className="font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

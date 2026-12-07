import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTripFull } from "@/lib/data";
import { computeNetBalances, minimizeTransactions } from "@/lib/settlement";
import { formatMoney } from "@/lib/money";
import { CATEGORY_LABELS } from "@/lib/labels";
import type { ExpenseCategory, Member } from "@/lib/types";
import TripNav from "@/components/TripNav";
import PageSkeleton from "@/components/PageSkeleton";

const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  stay: "bg-indigo-500",
  food: "bg-amber-500",
  transport: "bg-sky-500",
  activities: "bg-emerald-500",
  shopping: "bg-fuchsia-500",
  other: "bg-slate-400",
};

export default function AnalysisPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <Suspense fallback={<PageSkeleton />}>
        <AnalysisContent params={params} />
      </Suspense>
    </div>
  );
}

async function AnalysisContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getTripFull(id);
  if (!data) notFound();

  const { trip, members, expenses } = data;
  const balances = computeNetBalances(members, expenses);
  const transactions = minimizeTransactions(balances);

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

  const closed = trip.status === "closed";

  return (
    <>
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Analysis &amp; settlement</h1>
        {closed ? (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            Trip closed
          </span>
        ) : (
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
            In progress
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-500">{trip.name}</p>

      <div className="mt-5">
        <TripNav tripId={trip.id} active="analysis" />
      </div>

      {expenses.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Add some expenses to see the analysis and settlement.
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <MetricCard
              label="Total trip cost"
              value={formatMoney(totalCents, trip.currency)}
            />
            <MetricCard
              label="Expenses"
              value={`${expenses.length}`}
            />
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
                    <span className="font-medium text-slate-700">
                      {CATEGORY_LABELS[category]}
                    </span>
                    <span className="text-slate-500">
                      {formatMoney(value, trip.currency)}
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-slate-100">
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
                  <span className="text-[10px] font-medium text-slate-500">
                    {formatMoney(value, trip.currency)}
                  </span>
                  <div
                    className="w-full rounded-t-md bg-indigo-500"
                    style={{ height: `${Math.max((value / maxDay) * 100, 3)}%` }}
                  />
                  <span className="text-[10px] text-slate-400">
                    {new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Who paid vs. consumed">
            <div className="space-y-4">
              {balances.map((b) => {
                const member = members.find((m) => m.id === b.memberId)!;
                return (
                  <div key={b.memberId}>
                    <p className="mb-1 text-sm font-medium text-slate-700">
                      {member.name}
                    </p>
                    <PaidConsumedBar
                      label="Paid"
                      value={b.paidCents}
                      max={maxPerson}
                      color="bg-emerald-500"
                      currency={trip.currency}
                    />
                    <PaidConsumedBar
                      label="Consumed"
                      value={b.owedCents}
                      max={maxPerson}
                      color="bg-indigo-500"
                      currency={trip.currency}
                    />
                  </div>
                );
              })}
            </div>
          </Card>

          <Card title="Settlement plan">
            <p className="text-xs text-slate-500">
              Minimal number of payments to settle every balance.
            </p>
            {transactions.length === 0 ? (
              <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                Everyone is settled — no payments needed. 🎉
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {transactions.map((t, i) => (
                  <li
                    key={`${t.fromMemberId}-${t.toMemberId}-${i}`}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                      {i + 1}
                    </span>
                    <span className="text-sm text-slate-700">
                      <strong>{memberName(t.fromMemberId, members)}</strong> pays{" "}
                      <strong>{memberName(t.toMemberId, members)}</strong>
                    </span>
                    <span className="ml-auto font-semibold text-slate-900">
                      {formatMoney(t.amountCents, trip.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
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
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className="mt-1 text-xl font-bold text-slate-900">{value}</p>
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
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-slate-900">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function PaidConsumedBar({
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
  currency: Parameters<typeof formatMoney>[1];
}) {
  return (
    <div className="mb-1.5 flex items-center gap-2">
      <span className="w-16 shrink-0 text-xs text-slate-400">{label}</span>
      <div className="h-4 flex-1 overflow-hidden rounded bg-slate-100">
        <div
          className={`h-full ${color}`}
          style={{ width: `${(value / max) * 100}%` }}
        />
      </div>
      <span className="w-24 shrink-0 text-right text-xs font-medium text-slate-600">
        {formatMoney(value, currency)}
      </span>
    </div>
  );
}

// Expandable "why" panel for one member: the expenses behind their running
// balance. Pure server component — the breakdown comes from the same split
// logic as settlement, so it is deterministic and integer-cents throughout.

import { buildMemberBreakdown } from "@/lib/analytics";
import { formatMoney } from "@/lib/money";
import { CATEGORY_LABELS, formatDate } from "@/lib/labels";
import type { Balance } from "@/lib/settlement";
import type { Currency, Expense, Member } from "@/lib/types";
import Avatar from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";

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
    <details className="group rounded-2xl border border-line bg-canvas/40 transition-colors open:bg-surface">
      <summary className="cursor-pointer list-none p-3 [&::-webkit-details-marker]:hidden sm:p-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar name={member.name} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-ink">
                {member.name}
              </p>
              <p className="money text-[11px] text-muted">
                paid {formatMoney(balance.paidCents, currency)} · share{" "}
                {formatMoney(balance.owedCents, currency)}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Badge
              variant={
                balance.netCents > 0
                  ? "success"
                  : balance.netCents < 0
                    ? "danger"
                    : "neutral"
              }
              className="money"
            >
              {formatSigned(balance.netCents, currency)}
            </Badge>
            <span
              aria-hidden
              className="text-xs text-muted transition-transform group-open:rotate-180 motion-reduce:transform-none"
            >
              ▾
            </span>
          </div>
        </div>

        <div className="mt-2.5 space-y-1.5">
          <ShareBar
            label="Paid"
            value={balance.paidCents}
            max={maxPerson}
            color="bg-cobalt"
            currency={currency}
          />
          <ShareBar
            label="Consumed"
            value={balance.owedCents}
            max={maxPerson}
            color="bg-ink/70"
            currency={currency}
          />
        </div>
      </summary>

      <div className="border-t border-line px-3 py-3 sm:px-3.5">
        <p className="text-xs text-muted">
          Paid {formatMoney(balance.paidCents, currency)} − consumed{" "}
          {formatMoney(balance.owedCents, currency)} ={" "}
          <span className="font-semibold text-ink">
            net {formatSigned(balance.netCents, currency)}
          </span>
          .
        </p>

        {breakdown.contributions.length === 0 ? (
          <p className="mt-2 text-xs text-muted">
            No expenses involve this member yet.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {breakdown.contributions.map((c) => (
              <li
                key={c.expenseId}
                className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2 text-xs"
              >
                <span className="min-w-0 flex-1">
                  <span className="font-medium text-ink">{c.title}</span>
                  <span className="ml-2 text-muted">
                    {formatDate(c.date)} · {CATEGORY_LABELS[c.category]}
                  </span>
                </span>
                <Badge variant="neutral" className="money">
                  share {formatMoney(c.shareCents, currency)}
                </Badge>
                {c.paidByMe ? (
                  <Badge variant="lime" className="money">
                    paid {formatMoney(c.amountCents, currency)}
                  </Badge>
                ) : (
                  <Badge variant="neutral">paid by {c.payerName}</Badge>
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
    <div className="flex items-center gap-2">
      <span className="w-14 shrink-0 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
        {label}
      </span>
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-line/70">
        <div
          className={`h-full rounded-full ${color}`}
          style={{ width: `${Math.min(100, (value / Math.max(max, 1)) * 100)}%` }}
        />
      </div>
      <span className="money w-20 shrink-0 text-right text-[11px] font-semibold text-muted">
        {formatMoney(value, currency)}
      </span>
    </div>
  );
}

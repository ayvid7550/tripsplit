import { CATEGORY_LABELS } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import type { Currency, ExpenseCategory } from "@/lib/types";

const SLICE_STROKES = [
  "stroke-cobalt",
  "stroke-cobalt/55",
  "stroke-lime",
  "stroke-ink/75",
  "stroke-muted/60",
  "stroke-cobalt/30",
];
const DOT_CLASSES = [
  "bg-cobalt",
  "bg-cobalt/55",
  "bg-lime",
  "bg-ink/75",
  "bg-muted/60",
  "bg-cobalt/30",
];

const SIZE = 220;
const STROKE = 26;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function CategoryDonut({
  categories,
  totalCents,
  currency,
}: {
  categories: [ExpenseCategory, number][];
  totalCents: number;
  currency: Currency;
}) {
  const safeTotal = Math.max(totalCents, 1);

  const slices = categories.map(([category, value], index) => {
    const length = (value / safeTotal) * CIRCUMFERENCE;
    const priorValue = categories
      .slice(0, index)
      .reduce((sum, [, v]) => sum + v, 0);
    const offset = (priorValue / safeTotal) * CIRCUMFERENCE;
    return {
      category,
      value,
      stroke: SLICE_STROKES[index % SLICE_STROKES.length],
      dot: DOT_CLASSES[index % DOT_CLASSES.length],
      dashArray: `${Math.max(length, 0)} ${CIRCUMFERENCE - Math.max(length, 0)}`,
      dashOffset: -offset,
      percent: Math.round((value / safeTotal) * 100),
    };
  });

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-8">
      <div className="relative shrink-0">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={`Spending by category. Total ${formatMoney(
            totalCents,
            currency
          )} across ${categories.length} categories.`}
          className="h-48 w-48 -rotate-90 sm:h-52 sm:w-52"
        >
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            className="stroke-line"
          />
          {slices.map((slice) => (
            <circle
              key={slice.category}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE}
              strokeDasharray={slice.dashArray}
              strokeDashoffset={slice.dashOffset}
              className={slice.stroke}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-muted">
            Total
          </span>
          <span className="money mt-1 font-display text-[clamp(1.3rem,4.5vw,1.7rem)] leading-none text-ink">
            {formatMoney(totalCents, currency)}
          </span>
          <span className="mt-1 text-[10px] text-muted">
            {categories.length} categor{categories.length === 1 ? "y" : "ies"}
          </span>
        </div>
      </div>

      <ul className="w-full min-w-0 space-y-2.5">
        {slices.map((slice) => (
          <li
            key={slice.category}
            className="flex items-center justify-between gap-3 text-sm"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${slice.dot}`}
              />
              <span className="truncate font-medium text-ink">
                {CATEGORY_LABELS[slice.category]}
              </span>
              <span className="shrink-0 text-[11px] text-muted">
                {slice.percent}%
              </span>
            </span>
            <span className="money shrink-0 text-xs font-semibold text-muted">
              {formatMoney(slice.value, currency)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

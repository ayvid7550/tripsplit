// Hand-rolled, dependency-free SVG area chart for cumulative spend. Values are
// integer cents; labels are ISO dates. Server-rendered and responsive via a
// viewBox. A subtle grow-in respects prefers-reduced-motion.

import { currencySymbol } from "@/lib/money";
import type { Currency } from "@/lib/types";

const WIDTH = 640;
const HEIGHT = 230;
const PADDING = { left: 58, right: 16, top: 16, bottom: 34 };

function compactMoney(cents: number, currency: Currency): string {
  const symbol = currencySymbol(currency);
  const abs = Math.abs(cents);
  if (abs >= 100_000) {
    const whole = Math.floor(abs / 100_000);
    const tenths = Math.floor((abs % 100_000) / 10_000);
    return `${symbol}${whole}${tenths ? `.${tenths}` : ""}k`;
  }
  if (abs >= 100) {
    return `${symbol}${Math.floor(abs / 100).toLocaleString("en-IN")}`;
  }
  return `${symbol}${abs}`;
}

function shortDate(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function sampledIndices(count: number, max = 6): Set<number> {
  if (count <= max) return new Set(Array.from({ length: count }, (_, i) => i));
  const picked = new Set<number>([0, count - 1]);
  for (let k = 1; k < max - 1; k++) {
    picked.add(Math.round((k * (count - 1)) / (max - 1)));
  }
  return picked;
}

export default function AreaChart({
  labels,
  values,
  currency,
  ariaLabel,
}: {
  labels: string[];
  values: number[];
  currency: Currency;
  ariaLabel: string;
}) {
  if (labels.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
        Not enough data to draw this chart yet.
      </p>
    );
  }

  const innerW = WIDTH - PADDING.left - PADDING.right;
  const innerH = HEIGHT - PADDING.top - PADDING.bottom;
  const maxValue = Math.max(1, ...values);
  const top = maxValue * 1.08;

  const x = (index: number) =>
    labels.length === 1
      ? PADDING.left + innerW / 2
      : PADDING.left + (index * innerW) / (labels.length - 1);
  const y = (value: number) =>
    PADDING.top + ((top - value) / top) * innerH;
  const baseline = PADDING.top + innerH;

  const points = values.map((value, index) => `${x(index)},${y(value)}`);
  const firstX = x(0);
  const lastX = x(values.length - 1);
  const areaPath = `M ${firstX} ${baseline} L ${points.join(" L ")} L ${lastX} ${baseline} Z`;

  const ticks = Array.from({ length: 4 }, (_, i) => {
    const value = (maxValue / 3) * i;
    return { value, y: y(value) };
  });

  return (
    <figure className="w-full">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <linearGradient id="area-spend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor="var(--cobalt)"
              stopOpacity="0.3"
            />
            <stop
              offset="100%"
              stopColor="var(--cobalt)"
              stopOpacity="0.02"
            />
          </linearGradient>
        </defs>

        {ticks.map((tick, index) => (
          <g key={index}>
            <line
              x1={PADDING.left}
              x2={WIDTH - PADDING.right}
              y1={tick.y}
              y2={tick.y}
              className="stroke-line"
              strokeWidth={1}
              strokeDasharray={index === 0 ? undefined : "3 5"}
            />
            <text
              x={PADDING.left - 8}
              y={tick.y}
              textAnchor="end"
              dominantBaseline="middle"
              className="fill-muted text-[10px]"
            >
              {compactMoney(Math.round(tick.value), currency)}
            </text>
          </g>
        ))}

        {labels.map((label, index) =>
          sampledIndices(labels.length).has(index) ? (
            <text
              key={`${label}-${index}`}
              x={x(index)}
              y={HEIGHT - PADDING.bottom + 16}
              textAnchor={
                index === 0
                  ? "start"
                  : index === labels.length - 1
                    ? "end"
                    : "middle"
              }
              className="fill-muted text-[10px]"
            >
              {shortDate(label)}
            </text>
          ) : null
        )}

        <g className="chart-in">
          <path d={areaPath} fill="url(#area-spend-fill)" />
          <polyline
            points={points.join(" ")}
            fill="none"
            stroke="var(--cobalt)"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {values.map((value, index) => (
            <circle
              key={index}
              cx={x(index)}
              cy={y(value)}
              r={2.5}
              fill="var(--cobalt)"
            />
          ))}
        </g>
      </svg>
    </figure>
  );
}

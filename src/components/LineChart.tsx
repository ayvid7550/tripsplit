// Hand-rolled, dependency-free SVG line chart. Server-rendered and responsive
// via a viewBox (the SVG scales with its container). All values are integer
// cents; formatting is integer-only (no float money math).

import { currencySymbol } from "@/lib/money";
import type { Currency } from "@/lib/types";

export interface ChartSeries {
  id: string;
  label: string;
  /** CSS color used for the line and legend swatch. */
  color: string;
  /** One value (integer cents) per label. */
  values: number[];
}

interface LineChartProps {
  labels: string[];
  series: ChartSeries[];
  currency: Currency;
  /** Accessible description of the chart. */
  ariaLabel: string;
  /** Short suffix for the x-axis caption, e.g. "2026". */
  xCaption?: string;
}

const WIDTH = 640;
const HEIGHT = 230;
const PADDING = { left: 58, right: 16, top: 14, bottom: 34 };

/** Compact integer-only money label for axis ticks (e.g. ₹1.2k). */
function compactMoney(cents: number, currency: Currency): string {
  const symbol = currencySymbol(currency);
  const sign = cents < 0 ? "−" : "";
  const abs = Math.abs(cents);

  if (abs >= 100_000) {
    const whole = Math.floor(abs / 100_000);
    const tenths = Math.floor((abs % 100_000) / 10_000);
    return `${sign}${symbol}${whole}${tenths ? `.${tenths}` : ""}k`;
  }
  if (abs >= 100) {
    const whole = Math.floor(abs / 100);
    const remainder = abs % 100;
    return `${sign}${symbol}${whole.toLocaleString("en-IN")}${
      remainder ? `.${String(remainder).padStart(2, "0")}` : ""
    }`;
  }
  return `${sign}${symbol}${abs}`;
}

/** Pick at most `max` evenly spaced indices, always keeping first and last. */
function sampledIndices(count: number, max = 6): Set<number> {
  if (count <= max) return new Set(Array.from({ length: count }, (_, i) => i));
  const picked = new Set<number>([0, count - 1]);
  for (let k = 1; k < max - 1; k++) {
    picked.add(Math.round((k * (count - 1)) / (max - 1)));
  }
  return picked;
}

/** "2026-12-01" -> "1 Dec" without timezone surprises. */
function shortDate(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export default function LineChart({
  labels,
  series,
  currency,
  ariaLabel,
  xCaption,
}: LineChartProps) {
  if (labels.length === 0 || series.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
        Not enough data to draw this chart yet.
      </p>
    );
  }

  const innerW = WIDTH - PADDING.left - PADDING.right;
  const innerH = HEIGHT - PADDING.top - PADDING.bottom;

  const allValues = series.flatMap((s) => s.values);
  let minValue = Math.min(0, ...allValues);
  let maxValue = Math.max(0, ...allValues);
  if (minValue === maxValue) maxValue = minValue + 100; // flat line / all zero

  // Small headroom so lines never sit exactly on the frame.
  const span = maxValue - minValue;
  minValue -= Math.round(span * 0.05);
  maxValue += Math.round(span * 0.05);
  const range = maxValue - minValue || 1;

  const x = (i: number) =>
    labels.length === 1
      ? PADDING.left + innerW / 2
      : PADDING.left + (i * innerW) / (labels.length - 1);
  const y = (value: number) =>
    PADDING.top + ((maxValue - value) / range) * innerH;

  const ticks = Array.from({ length: 5 }, (_, i) => {
    const value = maxValue - (i * range) / 4;
    return { value, y: y(value) };
  });
  const labelIndices = sampledIndices(labels.length);

  return (
    <figure className="w-full">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {series.map((s) => (
          <span
            key={s.id}
            className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300"
          >
            <span
              className="h-2 w-2.5 rounded-full"
              style={{ backgroundColor: s.color }}
              aria-hidden
            />
            {s.label}
          </span>
        ))}
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={ariaLabel}
      >
        {/* Horizontal grid + y-axis ticks */}
        {ticks.map((tick, i) => (
          <g key={i}>
            <line
              x1={PADDING.left}
              x2={WIDTH - PADDING.right}
              y1={tick.y}
              y2={tick.y}
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth={1}
            />
            <text
              x={PADDING.left - 8}
              y={tick.y}
              textAnchor="end"
              dominantBaseline="middle"
              className="fill-slate-400 text-[10px] dark:fill-slate-500"
            >
              {compactMoney(Math.round(tick.value), currency)}
            </text>
          </g>
        ))}

        {/* Zero baseline, emphasised when values go negative */}
        {minValue < 0 && maxValue > 0 ? (
          <line
            x1={PADDING.left}
            x2={WIDTH - PADDING.right}
            y1={y(0)}
            y2={y(0)}
            className="stroke-slate-400 dark:stroke-slate-600"
            strokeWidth={1.25}
            strokeDasharray="4 4"
          />
        ) : null}

        {/* X-axis labels */}
        {labels.map((label, i) =>
          labelIndices.has(i) ? (
            <text
              key={`${label}-${i}`}
              x={x(i)}
              y={HEIGHT - PADDING.bottom + 16}
              textAnchor={i === 0 ? "start" : i === labels.length - 1 ? "end" : "middle"}
              className="fill-slate-400 text-[10px] dark:fill-slate-500"
            >
              {shortDate(label)}
            </text>
          ) : null
        )}

        {/* One polyline (and point markers) per series */}
        {series.map((s) => {
          const points = s.values.map((value, i) => `${x(i)},${y(value)}`).join(" ");
          return (
            <g key={s.id}>
              <polyline
                points={points}
                fill="none"
                stroke={s.color}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {s.values.map((value, i) => (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(value)}
                  r={2.5}
                  fill={s.color}
                />
              ))}
            </g>
          );
        })}
      </svg>

      {xCaption ? (
        <figcaption className="mt-2 text-right text-[10px] uppercase tracking-wide text-slate-400 dark:text-slate-500">
          {xCaption}
        </figcaption>
      ) : null}
    </figure>
  );
}

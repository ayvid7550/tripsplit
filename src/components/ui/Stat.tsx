import type { ReactNode } from "react";
import { cn } from "./cn";

export default function Stat({
  label,
  value,
  hint,
  accent = false,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  accent?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-3xl border p-4 sm:p-5",
        accent
          ? "border-cobalt/15 bg-cobalt-tint"
          : "border-line bg-surface",
        className
      )}
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted sm:text-[11px]">
        {label}
      </p>
      <p
        className={cn(
          "money mt-1.5 font-display text-[clamp(1.6rem,5vw,2.25rem)] leading-none tracking-tight",
          accent ? "text-cobalt" : "text-ink"
        )}
      >
        {value}
      </p>
      {hint ? (
        <div className="mt-2 text-xs leading-relaxed text-muted">{hint}</div>
      ) : null}
    </div>
  );
}

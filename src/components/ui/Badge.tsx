import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export type BadgeVariant =
  | "neutral"
  | "cobalt"
  | "lime"
  | "success"
  | "warning"
  | "danger"
  | "outline"
  | "ink";

const VARIANTS: Record<BadgeVariant, string> = {
  neutral: "bg-canvas text-muted border border-line",
  cobalt: "bg-cobalt-tint text-cobalt border border-cobalt/15",
  lime: "bg-lime text-lime-ink border border-lime",
  success:
    "bg-lime/25 text-ink border border-lime/70 dark:bg-lime/15 dark:text-lime",
  warning:
    "bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-900",
  danger:
    "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900",
  outline: "border border-line bg-surface text-ink",
  ink: "bg-ink text-canvas border border-ink",
};

export default function Badge({
  variant = "neutral",
  dot = false,
  className,
  children,
  ...props
}: HTMLAttributes<HTMLSpanElement> & {
  variant?: BadgeVariant;
  dot?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      {...props}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        VARIANTS[variant],
        className
      )}
    >
      {dot ? (
        <span
          aria-hidden
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            variant === "lime" || variant === "success"
              ? "bg-lime-ink"
              : "bg-current"
          )}
        />
      ) : null}
      {children}
    </span>
  );
}

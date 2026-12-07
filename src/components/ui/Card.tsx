import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export type CardVariant = "plain" | "tint" | "dark" | "dashed" | "flat";

const VARIANTS: Record<CardVariant, string> = {
  plain: "border border-line bg-surface",
  flat: "border border-line bg-canvas",
  tint: "border border-cobalt/10 bg-cobalt-tint",
  dark: "border border-ink bg-ink text-canvas",
  dashed: "border border-dashed border-line bg-surface/60",
};

export default function Card({
  variant = "plain",
  interactive = false,
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  variant?: CardVariant;
  interactive?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      {...props}
      className={cn(
        "rounded-3xl",
        VARIANTS[variant],
        interactive &&
          "transition duration-200 ease-out hover:-translate-y-0.5 hover:border-cobalt/35 hover:shadow-[0_18px_40px_-28px_rgba(10,11,15,0.45)] motion-reduce:transform-none",
        className
      )}
    >
      {children}
    </div>
  );
}

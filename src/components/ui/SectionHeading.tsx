import type { ReactNode } from "react";
import { cn } from "./cn";

export default function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  className?: string;
}) {
  return (
    <div
      className={cn(
        align === "center" && "flex flex-col items-center text-center",
        className
      )}
    >
      {eyebrow ? (
        <p
          className={cn(
            "rule-dot text-[11px] font-semibold uppercase tracking-[0.2em] text-muted",
            align === "center" && "justify-center"
          )}
        >
          {eyebrow}
        </p>
      ) : null}
      <h2 className="mt-3 font-display text-[clamp(2rem,5vw,2.9rem)] leading-[1.06] tracking-tight text-ink">
        {title}
      </h2>
      {description ? (
        <p
          className={cn(
            "mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base",
            align === "center" && "mx-auto"
          )}
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}

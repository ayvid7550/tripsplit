import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "dark"
  | "lime";
export type ButtonSize = "sm" | "md" | "lg";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-tight transition duration-200 ease-out select-none disabled:pointer-events-none disabled:opacity-50 active:translate-y-px motion-reduce:transform-none";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-cobalt text-white shadow-[0_14px_30px_-16px_rgba(30,58,255,0.9)] hover:bg-cobalt-hover",
  secondary:
    "border border-line bg-surface text-ink hover:border-cobalt/40 hover:bg-canvas",
  ghost: "text-ink hover:bg-cobalt-tint",
  dark: "bg-ink text-canvas hover:opacity-90",
  lime: "bg-lime text-lime-ink hover:brightness-95",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-11 px-3.5 text-xs",
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-12 px-6 text-sm sm:text-base",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}

export default function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}) {
  return (
    <button
      {...props}
      type={type}
      className={buttonClasses({ variant, size, className })}
    >
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}) {
  return (
    <Link
      {...props}
      href={props.href}
      className={buttonClasses({ variant, size, className })}
    >
      {children}
    </Link>
  );
}

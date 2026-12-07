"use client";

import { useFormStatus } from "react-dom";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * Submit button that reflects the parent <form>'s pending state (React 19
 * server actions) so actions feel responsive: it disables and shows a
 * "Working…" label until the server responds.
 */
export default function SubmitButton({
  children,
  pendingLabel = "Working…",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      {...props}
      type="submit"
      disabled={pending || props.disabled}
      className={className}
      aria-busy={pending}
    >
      {pending ? (
        <span className="inline-flex items-center justify-center gap-2">
          <span
            aria-hidden
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent opacity-80 motion-reduce:animate-none"
          />
          {pendingLabel}
        </span>
      ) : (
        children
      )}
    </button>
  );
}

"use client";

import type { ButtonHTMLAttributes } from "react";

/**
 * A submit button that asks for confirmation before submitting. Cancelling the
 * native confirm prevents the form submission.
 */
export default function ConfirmSubmit({
  message,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  message: string;
}) {
  return (
    <button
      type="submit"
      {...props}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

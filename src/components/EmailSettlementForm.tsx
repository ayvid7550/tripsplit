"use client";

import { useState, useTransition } from "react";
import {
  emailSettlementAction,
  type EmailSettlementResponse,
} from "@/app/actions/email";
import { buttonClasses } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/form";
import { IconMail } from "@/components/ui/icons";

/**
 * Compact "email the settlement to me" form. Shows the server action's friendly
 * success/error message inline. The email body is built server-side from the
 * deterministic settlement — this component never computes money.
 */
export default function EmailSettlementForm({
  tripId,
  defaultEmail,
}: {
  tripId: string;
  defaultEmail: string;
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<EmailSettlementResponse | null>(null);

  function submit(formData: FormData) {
    startTransition(async () => {
      try {
        setResult(await emailSettlementAction(formData));
      } catch {
        setResult({
          ok: false,
          message: "Could not send the email right now. Please try again.",
        });
      }
    });
  }

  return (
    <form action={submit} className="mt-4 border-t border-line pt-4">
      <input type="hidden" name="tripId" value={tripId} />
      <label
        htmlFor="settlement-email"
        className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted"
      >
        Email me this plan
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="settlement-email"
          name="recipient"
          type="email"
          defaultValue={defaultEmail}
          placeholder="you@email.com"
          aria-label="Email address to receive the settlement"
          className={inputClass}
        />
        <button
          type="submit"
          disabled={pending}
          className={buttonClasses({
            variant: "secondary",
            className: "shrink-0 disabled:cursor-wait",
          })}
        >
          <IconMail className="h-4 w-4" />
          {pending ? "Sending…" : "Email settlement"}
        </button>
      </div>
      {result ? (
        <p
          role="status"
          className={`mt-2 rounded-xl border px-3 py-2 text-sm ${
            result.ok
              ? "border-lime/70 bg-lime/15 text-ink dark:border-lime/40 dark:bg-lime/10 dark:text-lime"
              : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
          }`}
        >
          {result.message}
        </p>
      ) : null}
      <p className="mt-2 text-[11px] text-muted">
        Needs an email on your member row plus a RESEND_API_KEY on the server.
      </p>
    </form>
  );
}

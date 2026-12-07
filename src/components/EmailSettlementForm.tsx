"use client";

import { useState, useTransition } from "react";
import {
  emailSettlementAction,
  type EmailSettlementResponse,
} from "@/app/actions/email";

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
    <form
      action={submit}
      className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800"
    >
      <input type="hidden" name="tripId" value={tripId} />
      <div className="flex flex-wrap items-center gap-2">
        <input
          name="recipient"
          type="email"
          defaultValue={defaultEmail}
          placeholder="you@email.com"
          aria-label="Email address to receive the settlement"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60"
        >
          {pending ? "Sending…" : "Email settlement to me"}
        </button>
      </div>
      {result ? (
        <p
          role="status"
          className={`mt-2 rounded-lg px-3 py-2 text-sm ${
            result.ok
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
              : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
          }`}
        >
          {result.message}
        </p>
      ) : null}
      <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
        Needs an email on your member row plus a RESEND_API_KEY on the server.
      </p>
    </form>
  );
}

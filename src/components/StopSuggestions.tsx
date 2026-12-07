"use client";

import { useState, useTransition } from "react";
import { suggestStopAction } from "@/app/actions/ai";
import type { SuggestionResponse } from "@/lib/ai";

/**
 * Compact "Suggest" control for one stop. Calls the env-gated server action and
 * shows the result inline (or the friendly "not configured" message). Purely
 * informational: suggestions never contain or influence money math.
 */
export default function StopSuggestions({
  stopName,
  origin,
  destination,
}: {
  stopName: string;
  origin: string;
  destination: string;
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<SuggestionResponse | null>(null);
  const [open, setOpen] = useState(false);

  function run() {
    setOpen(true);
    const formData = new FormData();
    formData.set("stopName", stopName);
    formData.set("origin", origin);
    formData.set("destination", destination);

    startTransition(async () => {
      try {
        const response = await suggestStopAction(formData);
        setResult(response);
      } catch {
        setResult({
          ok: false,
          message: "Could not fetch suggestions right now. Please try again.",
        });
      }
    });
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={run}
        disabled={pending}
        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 disabled:cursor-wait disabled:opacity-60 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300 dark:hover:bg-indigo-950/70"
      >
        {pending ? "Thinking…" : "✨ Suggest"}
      </button>

      {open ? (
        <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300">
          {pending ? (
            <p className="text-slate-500 dark:text-slate-400">
              Looking up ideas for {stopName}…
            </p>
          ) : result?.ok ? (
            <p className="whitespace-pre-line leading-relaxed">{result.text}</p>
          ) : (
            <p className="text-slate-600 dark:text-slate-400">
              {result?.message ?? "No suggestions yet."}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

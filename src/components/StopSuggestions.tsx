"use client";

import { useState, useTransition } from "react";
import { suggestStopAction } from "@/app/actions/ai";
import type { SuggestionResponse } from "@/lib/ai";
import { IconSparkles } from "@/components/ui/icons";

const CACHE_PREFIX = "tripsplit.suggest.v1:";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function cacheKey(stopName: string, origin: string, destination: string): string {
  return `${CACHE_PREFIX}${stopName.trim().toLowerCase()}|${origin.trim().toLowerCase()}|${destination.trim().toLowerCase()}`;
}

/** Reuse a recent suggestion per browser so repeat clicks cost zero API calls. */
function readSuggestionCache(
  stopName: string,
  origin: string,
  destination: string
): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(
      cacheKey(stopName, origin, destination)
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { text?: unknown; at?: unknown };
    if (
      typeof parsed.text === "string" &&
      typeof parsed.at === "number" &&
      Date.now() - parsed.at < CACHE_TTL_MS
    ) {
      return parsed.text;
    }
  } catch {
    // Ignore corrupt/unavailable storage.
  }
  return null;
}

function writeSuggestionCache(
  stopName: string,
  origin: string,
  destination: string,
  text: string
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      cacheKey(stopName, origin, destination),
      JSON.stringify({ text, at: Date.now() })
    );
  } catch {
    // Storage may be full/blocked; caching is best-effort.
  }
}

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
    if (pending) return;

    // Cached result => instant answer, no server/AI call.
    const cached = readSuggestionCache(stopName, origin, destination);
    if (cached) {
      setResult({ ok: true, text: cached });
      return;
    }

    const formData = new FormData();
    formData.set("stopName", stopName);
    formData.set("origin", origin);
    formData.set("destination", destination);

    startTransition(async () => {
      try {
        const response = await suggestStopAction(formData);
        if (response.ok) {
          writeSuggestionCache(stopName, origin, destination, response.text);
        }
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
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-cobalt/25 bg-cobalt-tint px-3 text-xs font-semibold text-cobalt transition hover:border-cobalt/40 disabled:cursor-wait disabled:opacity-60"
      >
        <IconSparkles className="h-3.5 w-3.5" />
        {pending ? "Thinking…" : "Suggest things to do"}
      </button>

      {open ? (
        <div className="mt-2 rounded-2xl border border-line bg-canvas/70 px-3 py-2 text-sm text-ink">
          {pending ? (
            <p className="text-muted">Looking up ideas for {stopName}…</p>
          ) : result?.ok ? (
            <p className="whitespace-pre-line leading-relaxed">{result.text}</p>
          ) : (
            <p className="text-muted">
              {result?.message ?? "No suggestions yet."}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

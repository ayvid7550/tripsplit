"use server";

import { generateSuggestions, type SuggestionResponse } from "@/lib/ai";

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Optional AI suggestions for one stop. Suggestions only — this action never
 * returns or computes money. Env-gated and fail-soft: with no key configured it
 * returns a friendly configuration message instead of throwing.
 */
export async function suggestStopAction(
  formData: FormData
): Promise<SuggestionResponse> {
  const stopName = text(formData, "stopName");
  if (!stopName) {
    return { ok: false, message: "Add a stop name first." };
  }

  return generateSuggestions({
    stopName,
    origin: text(formData, "origin"),
    destination: text(formData, "destination"),
  });
}

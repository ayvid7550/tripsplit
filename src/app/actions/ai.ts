"use server";

import {
  generateSuggestions,
  selectSuggestionProvider,
  SUGGESTIONS_NOT_CONFIGURED,
  type SuggestionResponse,
} from "@/lib/ai";
import { checkAiRateLimit } from "@/lib/aiRateLimit";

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

  // No key => no external call, so don't consume a rate-limit slot.
  if (!selectSuggestionProvider()) {
    return { ok: false, message: SUGGESTIONS_NOT_CONFIGURED };
  }

  // Protect the shared free-tier key before any provider request.
  const limit = await checkAiRateLimit();
  if (!limit.allowed) {
    return { ok: false, message: limit.message };
  }

  return generateSuggestions({
    stopName,
    origin: text(formData, "origin"),
    destination: text(formData, "destination"),
  });
}

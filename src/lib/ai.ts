// Optional LLM travel suggestions. SUGGESTIONS ONLY: this module never touches
// money, totals, balances, or settlements. Money is always computed by the
// deterministic integer-cents helpers in `money.ts` / `settlement.ts`.
//
// The provider is selected by environment variable (Gemini preferred, then
// OpenAI). With no key configured every function fails gracefully with a
// friendly message, so the app keeps working with zero external calls.

export type SuggestionProvider = "gemini" | "openai";

export interface SuggestionInput {
  /** The stop the traveller is asking about, e.g. "Jaipur". */
  stopName: string;
  /** Trip origin, used only as prompt context. */
  origin: string;
  /** Trip destination, used only as prompt context. */
  destination: string;
}

export type SuggestionResponse =
  | { ok: true; text: string }
  | { ok: false; message: string };

export interface SuggestionProviderConfig {
  provider: SuggestionProvider;
  apiKey: string;
}

/** Friendly message shown when no provider key is present. */
export const SUGGESTIONS_NOT_CONFIGURED =
  "AI suggestions are not configured (add GEMINI_API_KEY or OPENAI_API_KEY).";

const TIMEOUT_MS = 8000;

const GEMINI_MODELS = [
  // Try current models first, then fall back. A 404 from Gemini means the model
  // is not available for this API key/version, so we walk the list.
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
  "gemini-flash-latest",
];
const OPENAI_MODEL = "gpt-4o-mini";

type EnvLike = Record<string, string | undefined>;

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

/**
 * Pick the configured LLM provider. Gemini wins when both keys are set.
 * `env` is injectable so this stays a pure, testable function.
 */
export function selectSuggestionProvider(
  env: EnvLike = process.env
): SuggestionProviderConfig | null {
  const geminiKey = clean(env.GEMINI_API_KEY);
  if (geminiKey) return { provider: "gemini", apiKey: geminiKey };

  const openaiKey = clean(env.OPENAI_API_KEY);
  if (openaiKey) return { provider: "openai", apiKey: openaiKey };

  return null;
}

/**
 * Build the deterministic prompt for a stop. It deliberately asks only for
 * places and local food, and explicitly forbids cost/money discussion.
 */
export function buildSuggestionsPrompt(input: SuggestionInput): string {
  const stop = clean(input.stopName) || "this stop";
  const origin = clean(input.origin) || "the trip start";
  const destination = clean(input.destination) || "the trip destination";

  return [
    `Suggest 3 places to visit and 2 local foods for ${stop} on a trip from ${origin} to ${destination}.`,
    "Return plain text only: no Markdown, no **bold**, no headings, no code blocks, no tables.",
    "Put each suggestion on its own line, starting with a simple number and a period.",
    "Keep it concise. Do not discuss money or costs.",
  ].join(" ");
}

/**
 * Defensive cleanup for provider output. Even with the plain-text instruction,
 * models sometimes return Markdown; strip the common markers so the UI shows
 * readable text instead of literal `**` or `#`.
 */
export function stripMarkdown(text: string): string {
  let out = text.replace(/\r\n/g, "\n");
  // Code fences: drop the fence markers, keep the content.
  out = out.replace(/```[a-zA-Z0-9_-]*\n?/g, "");
  out = out.replace(/```/g, "");
  // Inline code.
  out = out.replace(/`([^`\n]+)`/g, "$1");
  // Headings and blockquotes.
  out = out.replace(/^\s{0,3}#{1,6}\s+/gm, "");
  out = out.replace(/^\s{0,3}>\s?/gm, "");
  // Bold / bold-italic.
  out = out.replace(/\*\*\*(.+?)\*\*\*/g, "$1");
  out = out.replace(/\*\*(.+?)\*\*/g, "$1");
  out = out.replace(/__(.+?)__/g, "$1");
  // Markdown bullets become a plain bullet character.
  out = out.replace(/^\s*[-*+]\s+/gm, "• ");
  // Collapse excess blank lines.
  out = out.replace(/\n{3,}/g, "\n\n");
  return out.trim();
}

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
}

interface OpenAiResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

function readGeminiText(data: unknown): string {
  const parsed = data as GeminiResponse;
  const parts = parsed.candidates?.[0]?.content?.parts ?? [];
  return parts
    .map((part) => part.text ?? "")
    .join("")
    .trim();
}

function readOpenAiText(data: unknown): string {
  const parsed = data as OpenAiResponse;
  return (parsed.choices?.[0]?.message?.content ?? "").trim();
}

async function callGemini(
  apiKey: string,
  prompt: string,
  signal: AbortSignal
): Promise<Response> {
  let lastResponse: Response | null = null;

  for (const model of GEMINI_MODELS) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 400 },
        }),
        signal,
      }
    );

    // 404 => this model isn't available for the key; try the next candidate.
    if (response.status === 404) {
      lastResponse = response;
      continue;
    }
    return response;
  }

  // All candidates 404'd — return the last so the caller can report it.
  return lastResponse as Response;
}

/** Best-effort human-readable detail from a provider error body. */
async function readErrorDetail(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: { message?: string } };
    const message = data?.error?.message;
    return typeof message === "string" ? message.slice(0, 180) : "";
  } catch {
    return "";
  }
}

async function callOpenAi(
  apiKey: string,
  prompt: string,
  signal: AbortSignal
): Promise<Response> {
  return fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 400,
    }),
    signal,
  });
}

/**
 * Ask the configured provider for suggestions. Env-gated, time-boxed (~8s), and
 * never throws: every failure comes back as `{ ok: false, message }`.
 */
export async function generateSuggestions(
  input: SuggestionInput
): Promise<SuggestionResponse> {
  const config = selectSuggestionProvider();
  if (!config) return { ok: false, message: SUGGESTIONS_NOT_CONFIGURED };

  const prompt = buildSuggestionsPrompt(input);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response =
      config.provider === "gemini"
        ? await callGemini(config.apiKey, prompt, controller.signal)
        : await callOpenAi(config.apiKey, prompt, controller.signal);

    if (!response.ok) {
      const detail = await readErrorDetail(response);
      return {
        ok: false,
        message: `The AI provider returned an error (${response.status}${
          detail ? `: ${detail}` : ""
        }). Please try again later.`,
      };
    }

    const data: unknown = await response.json();
    const text =
      config.provider === "gemini" ? readGeminiText(data) : readOpenAiText(data);
    const cleaned = stripMarkdown(text);

    if (!cleaned) {
      return {
        ok: false,
        message: "The AI provider returned an empty response. Please try again.",
      };
    }

    return { ok: true, text: cleaned };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return {
        ok: false,
        message: "AI suggestions took too long to respond. Please try again.",
      };
    }
    return {
      ok: false,
      message: "Could not reach the AI provider. Check your connection and try again.",
    };
  } finally {
    clearTimeout(timer);
  }
}

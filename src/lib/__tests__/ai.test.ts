import { describe, expect, it, vi } from "vitest";
import {
  buildSuggestionsPrompt,
  generateSuggestions,
  selectSuggestionProvider,
  stripMarkdown,
  SUGGESTIONS_NOT_CONFIGURED,
} from "../ai";

describe("buildSuggestionsPrompt", () => {
  it("asks for 3 places, 2 foods, and the route context", () => {
    const prompt = buildSuggestionsPrompt({
      stopName: "Jaipur",
      origin: "Delhi",
      destination: "Udaipur",
    });

    expect(prompt).toContain("Suggest 3 places to visit and 2 local foods");
    expect(prompt).toContain("Jaipur");
    expect(prompt).toContain("Delhi");
    expect(prompt).toContain("Udaipur");
    expect(prompt).toContain("plain text only");
    expect(prompt).toContain("no Markdown");
    expect(prompt).toContain("no **bold**");
  });

  it("forbids money/cost discussion", () => {
    const prompt = buildSuggestionsPrompt({
      stopName: "Pushkar",
      origin: "Jaipur",
      destination: "Udaipur",
    });

    expect(prompt).toContain("Do not discuss money or costs.");
  });

  it("is deterministic and trims input whitespace", () => {
    const input = {
      stopName: "  Jaipur  ",
      origin: " Delhi ",
      destination: " Udaipur ",
    };
    expect(buildSuggestionsPrompt(input)).toBe(buildSuggestionsPrompt(input));
    expect(buildSuggestionsPrompt(input)).not.toContain("  Jaipur");
  });

  it("falls back to neutral wording for blank fields", () => {
    const prompt = buildSuggestionsPrompt({
      stopName: "   ",
      origin: "",
      destination: "",
    });

    expect(prompt).toContain("this stop");
    expect(prompt).toContain("the trip start");
    expect(prompt).toContain("the trip destination");
  });
});

describe("stripMarkdown", () => {
  it("removes bold markers and headings", () => {
    expect(stripMarkdown("**Amber Fort**\n## Food")).toBe("Amber Fort\nFood");
    expect(stripMarkdown("__Hawa Mahal__")).toBe("Hawa Mahal");
    expect(stripMarkdown("***Both***")).toBe("Both");
  });

  it("drops code fences, inline code and blockquotes", () => {
    expect(stripMarkdown("```\n1. Thing\n```")).toBe("1. Thing");
    expect(stripMarkdown("Try `dal baati`")).toBe("Try dal baati");
    expect(stripMarkdown("> A quote")).toBe("A quote");
  });

  it("turns Markdown bullets into plain bullets and keeps line breaks", () => {
    expect(stripMarkdown("- One\n* Two\n+ Three")).toBe("• One\n• Two\n• Three");
  });

  it("is a no-op for already plain text", () => {
    const plain = "1. Amber Fort\n2. Hawa Mahal\n\nFood: dal baati";
    expect(stripMarkdown(plain)).toBe(plain);
  });
});

describe("selectSuggestionProvider", () => {
  it("prefers Gemini when both keys are present", () => {
    expect(
      selectSuggestionProvider({
        GEMINI_API_KEY: "gemini-key",
        OPENAI_API_KEY: "openai-key",
      })
    ).toEqual({ provider: "gemini", apiKey: "gemini-key" });
  });

  it("falls back to OpenAI when only its key is set", () => {
    expect(
      selectSuggestionProvider({
        OPENAI_API_KEY: "openai-key",
      })
    ).toEqual({ provider: "openai", apiKey: "openai-key" });
  });

  it("returns null when no key is configured", () => {
    expect(selectSuggestionProvider({})).toBeNull();
  });

  it("treats blank/whitespace keys as unconfigured", () => {
    expect(
      selectSuggestionProvider({
        GEMINI_API_KEY: "   ",
        OPENAI_API_KEY: "",
      })
    ).toBeNull();
  });

  it("exposes a friendly unconfigured message", () => {
    expect(SUGGESTIONS_NOT_CONFIGURED).toContain("GEMINI_API_KEY");
    expect(SUGGESTIONS_NOT_CONFIGURED).toContain("OPENAI_API_KEY");
  });
});

describe("generateSuggestions", () => {
  it("fails soft (no network call) when no provider key is configured", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");

    const result = await generateSuggestions({
      stopName: "Jaipur",
      origin: "Delhi",
      destination: "Udaipur",
    });

    expect(result).toEqual({
      ok: false,
      message: SUGGESTIONS_NOT_CONFIGURED,
    });
    vi.unstubAllEnvs();
  });

  it("strips Markdown from provider output before returning it", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    { text: "**Amber Fort**\n## Food\n- Dal baati" },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    const result = await generateSuggestions({
      stopName: "Jaipur",
      origin: "Delhi",
      destination: "Udaipur",
    });

    expect(result).toEqual({
      ok: true,
      text: "Amber Fort\nFood\n• Dal baati",
    });
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});

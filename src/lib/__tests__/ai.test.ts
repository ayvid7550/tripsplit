import { describe, expect, it, vi } from "vitest";
import {
  buildSuggestionsPrompt,
  generateSuggestions,
  selectSuggestionProvider,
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
    expect(prompt).toContain("Return concise bullet points.");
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
});

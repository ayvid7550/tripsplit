import { describe, it, expect } from "vitest";

// Minimal smoke test to verify the Vitest runner is wired up correctly.
describe("test runner", () => {
  it("runs", () => {
    expect(1 + 1).toBe(2);
  });
});

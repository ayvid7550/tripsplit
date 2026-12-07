import { describe, it, expect } from "vitest";
import {
  MultiWindowLimiter,
  msUntilUtcMidnight,
  parseAiBrowserState,
  utcDay,
} from "../aiRateLimit";
import { encodeSessionValue } from "../session";

describe("MultiWindowLimiter", () => {
  it("allows up to the limit and blocks the next request with a retry time", () => {
    let t = 1_000;
    const limiter = new MultiWindowLimiter(
      [{ max: 2, windowMs: 1_000 }],
      () => t
    );

    expect(limiter.check("ip").allowed).toBe(true);
    t += 100;
    expect(limiter.check("ip").allowed).toBe(true);

    t += 100;
    const blocked = limiter.check("ip");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBe(800); // first hit at 1000 + 1000ms window
  });

  it("frees a slot once the window has passed", () => {
    let t = 0;
    const limiter = new MultiWindowLimiter(
      [{ max: 1, windowMs: 1_000 }],
      () => t
    );
    expect(limiter.check("k").allowed).toBe(true);
    expect(limiter.check("k").allowed).toBe(false);
    t = 1_001;
    expect(limiter.check("k").allowed).toBe(true);
  });

  it("applies multiple windows without consuming a blocked request", () => {
    let t = 0;
    const limiter = new MultiWindowLimiter(
      [
        { max: 2, windowMs: 1_000 },
        { max: 3, windowMs: 5_000 },
      ],
      () => t
    );

    expect(limiter.check("k").allowed).toBe(true); // 1
    expect(limiter.check("k").allowed).toBe(true); // 2
    expect(limiter.check("k").allowed).toBe(false); // 1s window full

    t = 1_001; // 1s window clears, 5s window still has 2
    expect(limiter.check("k").allowed).toBe(true); // 3
    expect(limiter.check("k").allowed).toBe(false); // 5s window full

    t = 5_002; // all old hits out of both windows
    expect(limiter.check("k").allowed).toBe(true);
  });

  it("keys are independent", () => {
    const limiter = new MultiWindowLimiter([{ max: 1, windowMs: 1_000 }]);
    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("b").allowed).toBe(true);
    expect(limiter.check("a").allowed).toBe(false);
  });
});

describe("AI browser cookie state", () => {
  it("parses a signed usage state", () => {
    const cookie = encodeSessionValue({
      day: "2026-12-08",
      count: "7",
      last: "1700000000000",
    });
    expect(parseAiBrowserState(cookie)).toEqual({
      day: "2026-12-08",
      count: 7,
      last: 1700000000000,
    });
  });

  it("treats missing/tampered cookies as a fresh state", () => {
    expect(parseAiBrowserState(undefined)).toEqual({
      day: "",
      count: 0,
      last: 0,
    });
    expect(parseAiBrowserState("not-a-signed-cookie")).toEqual({
      day: "",
      count: 0,
      last: 0,
    });
  });

  it("computes UTC days and the time until midnight", () => {
    const now = Date.UTC(2026, 11, 8, 23, 30, 0); // 2026-12-08 23:30 UTC
    expect(utcDay(now)).toBe("2026-12-08");
    expect(msUntilUtcMidnight(now)).toBe(30 * 60 * 1000);
  });
});

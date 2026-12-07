// Layered protection for the optional AI suggestion feature, so a shared free
// tier key cannot be drained by repeated clicks or a small burst of traffic.
//
// Layers:
//   1. Per-browser signed cookie: min interval + daily cap (survives cold starts
//      and works across serverless instances).
//   2. Per-IP sliding window (in-memory, per instance): short burst protection.
//   3. Global sliding windows (in-memory, per instance): hourly + daily ceiling.
//
// The in-memory layers reset on a cold start, so the cookie layer is the durable
// one. Caps are deliberately conservative and configurable via env, independent
// of the provider's own quota. This module never calls an LLM itself.

import { cookies, headers } from "next/headers";
import {
  decodeSessionValue,
  encodeSessionValue,
  SESSION_COOKIE_OPTIONS,
} from "./session";

export const AI_LIMIT_COOKIE = "ts_ai";

function envInt(name: string, fallback: number): number {
  const raw = (process.env[name] ?? "").trim();
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

export interface WindowRule {
  /** Maximum hits allowed inside this window. */
  max: number;
  /** Window length in milliseconds. */
  windowMs: number;
}

export interface LimitCheck {
  allowed: boolean;
  /** How long until a slot frees up (0 when allowed). */
  retryAfterMs: number;
}

/**
 * Sliding-window limiter with one or more windows per key. A hit is recorded
 * only when every window has room, so a blocked request does not consume slots.
 * The clock is injectable for deterministic tests.
 */
export class MultiWindowLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly maxWindowMs: number;

  constructor(
    private readonly rules: WindowRule[],
    private readonly now: () => number = Date.now
  ) {
    if (rules.length === 0) throw new Error("At least one window rule is required");
    this.maxWindowMs = Math.max(...rules.map((rule) => rule.windowMs));
  }

  check(key: string): LimitCheck {
    const t = this.now();
    const hits = (this.buckets.get(key) ?? []).filter(
      (at) => t - at < this.maxWindowMs
    );

    let retryAfterMs = 0;
    for (const rule of this.rules) {
      const inWindow = hits.filter((at) => t - at < rule.windowMs);
      if (inWindow.length >= rule.max) {
        retryAfterMs = Math.max(
          retryAfterMs,
          inWindow[0] + rule.windowMs - t
        );
      }
    }

    if (retryAfterMs > 0) {
      this.buckets.set(key, hits);
      return { allowed: false, retryAfterMs };
    }

    hits.push(t);
    this.buckets.set(key, hits);
    this.gc();
    return { allowed: true, retryAfterMs: 0 };
  }

  reset(): void {
    this.buckets.clear();
  }

  /** Drop idle keys so the map cannot grow without bound. */
  private gc(): void {
    if (this.buckets.size < 500) return;
    const t = this.now();
    for (const [key, hits] of this.buckets) {
      if (hits.every((at) => t - at >= this.maxWindowMs)) {
        this.buckets.delete(key);
      }
    }
  }
}

// Per-instance singletons. Values are read once per deployment.
const ipLimiter = new MultiWindowLimiter([
  {
    max: envInt("AI_MAX_SUGGESTIONS_PER_IP_PER_10MIN", 5),
    windowMs: 10 * 60 * 1000,
  },
]);

const globalLimiter = new MultiWindowLimiter([
  {
    max: envInt("AI_MAX_SUGGESTIONS_PER_HOUR", 30),
    windowMs: 60 * 60 * 1000,
  },
  {
    max: envInt("AI_MAX_SUGGESTIONS_PER_DAY", 100),
    windowMs: 24 * 60 * 60 * 1000,
  },
]);

export interface AiLimitDecision {
  allowed: boolean;
  retryAfterMs: number;
  message: string;
}

const ALLOWED: AiLimitDecision = {
  allowed: true,
  retryAfterMs: 0,
  message: "",
};

function blocked(retryAfterMs: number, message: string): AiLimitDecision {
  return {
    allowed: false,
    retryAfterMs: Math.max(0, Math.round(retryAfterMs)),
    message,
  };
}

export interface AiBrowserState {
  /** UTC day (`YYYY-MM-DD`) the count belongs to. */
  day: string;
  /** Requests used on that day. */
  count: number;
  /** Epoch ms of the last request, for the minimum interval. */
  last: number;
}

/** Decode the signed browser usage cookie (tampered/missing => empty state). */
export function parseAiBrowserState(raw: string | null | undefined): AiBrowserState {
  const map = decodeSessionValue(raw);
  const day = typeof map.day === "string" ? map.day : "";
  const count = Number(map.count);
  const last = Number(map.last);
  return {
    day,
    count: Number.isFinite(count) && count > 0 ? Math.floor(count) : 0,
    last: Number.isFinite(last) && last > 0 ? last : 0,
  };
}

export function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

export function msUntilUtcMidnight(now: number): number {
  const d = new Date(now);
  const next = Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate() + 1
  );
  return next - now;
}

function clientIp(headerStore: { get(name: string): string | null }): string {
  const forwarded = headerStore.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headerStore.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Apply all AI rate-limit layers. Call only from a Server Action / Route
 * Handler (reads and may set the signed usage cookie).
 */
export async function checkAiRateLimit(): Promise<AiLimitDecision> {
  const now = Date.now();
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);

  const state = parseAiBrowserState(cookieStore.get(AI_LIMIT_COOKIE)?.value);

  // 1a. Per-browser minimum interval (durable across instances).
  const minIntervalMs =
    envInt("AI_MIN_SECONDS_BETWEEN_SUGGESTIONS", 15) * 1000;
  if (state.last > 0 && now - state.last < minIntervalMs) {
    const wait = minIntervalMs - (now - state.last);
    return blocked(
      wait,
      `Please wait ${Math.max(1, Math.ceil(wait / 1000))}s before asking for suggestions again.`
    );
  }

  // 1b. Per-browser daily cap (durable across instances).
  const day = utcDay(now);
  const browserDailyMax = envInt(
    "AI_MAX_SUGGESTIONS_PER_BROWSER_PER_DAY",
    20
  );
  if (state.day === day && state.count >= browserDailyMax) {
    return blocked(
      msUntilUtcMidnight(now),
      "Daily AI suggestion limit reached. Please try again tomorrow."
    );
  }

  // 2. Per-IP burst window (per instance).
  const ipCheck = ipLimiter.check(clientIp(headerStore));
  if (!ipCheck.allowed) {
    return blocked(
      ipCheck.retryAfterMs,
      `Too many AI suggestion requests from this device. Try again in ${Math.max(
        1,
        Math.ceil(ipCheck.retryAfterMs / 60000)
      )} min.`
    );
  }

  // 3. Global hourly + daily ceiling (per instance).
  const globalCheck = globalLimiter.check("global");
  if (!globalCheck.allowed) {
    return blocked(
      globalCheck.retryAfterMs,
      "AI suggestions are temporarily paused to protect the free-tier key. Please try again later."
    );
  }

  // Record the browser hit only after every layer allowed it.
  const nextState: AiBrowserState = {
    day,
    count: (state.day === day ? state.count : 0) + 1,
    last: now,
  };
  cookieStore.set(
    AI_LIMIT_COOKIE,
    encodeSessionValue({
      day: nextState.day,
      count: String(nextState.count),
      last: String(nextState.last),
    }),
    { ...SESSION_COOKIE_OPTIONS, maxAge: 60 * 60 * 24 * 2 }
  );

  return ALLOWED;
}

/** Test hook: reset only the in-memory layers (not the browser cookie). */
export function resetAiRateLimitMemory(): void {
  ipLimiter.reset();
  globalLimiter.reset();
}

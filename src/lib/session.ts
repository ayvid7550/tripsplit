// Anonymous per-trip identity. No passwords: we store a signed cookie mapping
// tripId -> memberId, so the app knows "who am I" and can enforce Admin vs
// Member. This is intentionally lightweight (no email/signup) so evaluators can
// join instantly. The cookie is HMAC-signed so it cannot be tampered with.

import { cache } from "react";
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "crypto";
import { getTripMembers } from "./data";
import type { Member } from "./types";

export const SESSION_COOKIE = "ts_session";
/** Remembers the per-browser sandbox trip created for `/demo`. */
export const DEMO_SANDBOX_COOKIE = "ts_demo";

export type SessionMap = Record<string, string>;

/** Development-only fallback. Production must set SESSION_SECRET. */
const DEV_SECRET = "dev-only-insecure-secret-change-me";

function sessionSecret(): string {
  const value = process.env.SESSION_SECRET?.trim();
  if (value) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET must be set in production so session cookies cannot be forged."
    );
  }
  return DEV_SECRET;
}

function sign(payload: string): string {
  return createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
}

export function encodeSessionValue(map: SessionMap): string {
  const payload = Buffer.from(JSON.stringify(map)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeSessionValue(value: string | undefined | null): SessionMap {
  if (!value) return {};
  const idx = value.lastIndexOf(".");
  if (idx < 0) return {};
  const payload = value.slice(0, idx);
  const sig = value.slice(idx + 1);
  const expected = sign(payload);
  if (sig.length !== expected.length) return {};
  try {
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return {};
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return parsed && typeof parsed === "object" ? (parsed as SessionMap) : {};
  } catch {
    return {};
  }
}

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 30,
};

export async function getSessionMap(): Promise<SessionMap> {
  const store = await cookies();
  return decodeSessionValue(store.get(SESSION_COOKIE)?.value);
}

export async function getSessionMemberId(tripId: string): Promise<string | null> {
  const map = await getSessionMap();
  return map[tripId] ?? null;
}

/** Remember which member this browser is within a trip (call only in actions/route handlers). */
export async function setSessionMember(tripId: string, memberId: string): Promise<void> {
  const map = await getSessionMap();
  map[tripId] = memberId;
  const store = await cookies();
  store.set(SESSION_COOKIE, encodeSessionValue(map), SESSION_COOKIE_OPTIONS);
}

/** The current member for a trip, or null if this browser hasn't joined it. */
export const getSessionMember = cache(
  async (tripId: string): Promise<Member | null> => {
    const id = await getSessionMemberId(tripId);
    if (!id) return null;
    // Reuse the per-request member list fetched by getTripFull (one query).
    const members = await getTripMembers(tripId);
    return members.find((m) => m.id === id) ?? null;
  }
);

/**
 * The demo sandbox trip id for this browser, or null if it has not opened
 * `/demo` yet. Stored in its own signed cookie so it survives across visits
 * without affecting the canonical demo trip.
 */
export async function getDemoSandboxId(): Promise<string | null> {
  const store = await cookies();
  const map = decodeSessionValue(store.get(DEMO_SANDBOX_COOKIE)?.value);
  return typeof map.id === "string" && map.id ? map.id : null;
}

/** Remember the per-browser demo sandbox trip (call only in actions/route handlers). */
export async function setDemoSandboxId(id: string): Promise<void> {
  const store = await cookies();
  store.set(
    DEMO_SANDBOX_COOKIE,
    encodeSessionValue({ id }),
    SESSION_COOKIE_OPTIONS
  );
}

/**
 * Whether the current browser may manage this trip (members/roles/settings).
 * An identified non-admin member is blocked; an unclaimed browser (e.g. an
 * evaluator exploring the public demo) is allowed so the demo stays usable.
 */
export async function canManageTrip(tripId: string): Promise<boolean> {
  const member = await getSessionMember(tripId);
  return member?.role === "admin";
}

/** Whether this browser has joined the trip (any role). */
export async function isTripMember(tripId: string): Promise<boolean> {
  return (await getSessionMember(tripId)) !== null;
}

import { type NextRequest, NextResponse } from "next/server";
import { getBackend } from "@/lib/store";
import {
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
  decodeSessionValue,
  encodeSessionValue,
} from "@/lib/session";

/**
 * Backend-agnostic demo entry point. Finds the demo trip by join code RAJ123
 * (present on both the in-memory seed and Supabase seed), signs this browser in
 * as the demo admin so evaluators can try admin actions, then redirects to it.
 */
export async function GET(request: NextRequest) {
  const backend = getBackend();
  const trip = await backend.getTripByJoinCode("RAJ123");
  if (!trip) return NextResponse.redirect(new URL("/trips", request.url));

  const members = await backend.listMembers(trip.id);
  const admin = members.find((m) => m.role === "admin");

  const res = NextResponse.redirect(new URL(`/trips/${trip.id}`, request.url));
  if (admin) {
    const existing = decodeSessionValue(request.cookies.get(SESSION_COOKIE)?.value);
    existing[trip.id] = admin.id;
    res.cookies.set(SESSION_COOKIE, encodeSessionValue(existing), SESSION_COOKIE_OPTIONS);
  }
  return res;
}

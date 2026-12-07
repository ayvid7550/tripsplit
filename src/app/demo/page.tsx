import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getBackend } from "@/lib/store";

// This route resolves at request time (it redirects to a DB-backed trip id), so
// allow it to block instead of being prerendered (Next 16 cacheComponents).
export const instant = false;

/**
 * Backend-agnostic demo entry point. On the in-memory backend the seed trip has
 * join code RAJ123; on Supabase, `supabase/seed_demo.sql` inserts the same trip.
 * This avoids hard-coding a trip id (memory uses "trip-demo", Supabase uses a
 * uuid), so the "Explore demo" link works on both.
 */
export default async function DemoPage() {
  await connection();
  const trip = await getBackend().getTripByJoinCode("RAJ123");
  redirect(trip ? `/trips/${trip.id}` : "/trips");
}

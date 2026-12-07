// Server-side data access helpers. Reads happen at request time (via connection)
// so pages reflect the latest data instead of a build-time prerender. Results are
// memoised per request with React cache() so the same trip is never fetched twice
// in one render (and getSessionMember reuses the member list).

import { cache } from "react";
import { connection } from "next/server";
import { getBackend } from "./store";
import type { Expense, Leg, Member, Stop, Trip } from "./types";

export interface TripFull {
  trip: Trip;
  members: Member[];
  stops: Stop[];
  legs: Leg[];
  expenses: Expense[];
}

/** Per-request memoised member list, shared by getTripFull and session lookups. */
export const getTripMembers = cache(async (tripId: string): Promise<Member[]> => {
  return getBackend().listMembers(tripId);
});

/**
 * Load everything a trip page needs in ONE parallel round-trip: the five reads
 * fan out concurrently instead of `getTrip` first and the lists second.
 * Memoised per request so repeated calls within a render are free.
 */
export const getTripFull = cache(async (id: string): Promise<TripFull | null> => {
  await connection();
  const backend = getBackend();
  const [trip, members, stops, legs, expenses] = await Promise.all([
    backend.getTrip(id),
    getTripMembers(id),
    backend.listStops(id),
    backend.listLegs(id),
    backend.listExpenses(id),
  ]);
  if (!trip) return null;
  return { trip, members, stops, legs, expenses };
});

export const listTrips = cache(async (): Promise<Trip[]> => {
  await connection();
  return getBackend().listTrips();
});

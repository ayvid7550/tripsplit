// Server-side data access helpers. Always read at request time (via connection)
// so pages reflect the latest in-memory store state instead of a build-time
// prerender.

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

export async function getTripFull(id: string): Promise<TripFull | null> {
  await connection();
  const backend = getBackend();
  const trip = await backend.getTrip(id);
  if (!trip) return null;

  const [members, stops, legs, expenses] = await Promise.all([
    backend.listMembers(id),
    backend.listStops(id),
    backend.listLegs(id),
    backend.listExpenses(id),
  ]);
  return { trip, members, stops, legs, expenses };
}

export async function listTrips(): Promise<Trip[]> {
  await connection();
  return getBackend().listTrips();
}

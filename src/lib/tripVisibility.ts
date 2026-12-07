// Visibility rules for the trips list.
//
// There are no accounts: a browser's signed session cookie maps tripId ->
// memberId for every trip it created or joined. That cookie is the identity, so
// the list must only include trips in that map — otherwise a test trip created
// on one device would appear on everyone else's device.

import type { Trip } from "./types";
import { visibleTrips } from "./demoTrips";

/** Trips this browser has joined (demo sandbox clones stay hidden). */
export function tripsForSession<T extends Pick<Trip, "id" | "name">>(
  trips: T[],
  session: Record<string, string>
): T[] {
  const joinedTripIds = new Set(Object.keys(session));
  return visibleTrips(trips).filter((trip) => joinedTripIds.has(trip.id));
}

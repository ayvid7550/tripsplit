// Demo sandbox helpers. Each browser that opens `/demo` gets a private clone of
// the canonical demo trip (see `src/app/demo/route.ts`). Those clones are meant
// to be played with, so they should not clutter the shared trips list.

import type { Trip } from "./types";

/** Suffix appended to the per-browser sandbox clone created by `/demo`. */
export const DEMO_CLONE_SUFFIX = " (demo)";

/** True for a private demo sandbox clone (hidden from the trips list). */
export function isDemoClone(trip: Pick<Trip, "name">): boolean {
  return trip.name.endsWith(DEMO_CLONE_SUFFIX);
}

/** Filter the trips list down to the trips everyone should see. */
export function visibleTrips<T extends Pick<Trip, "name">>(trips: T[]): T[] {
  return trips.filter((trip) => !isDemoClone(trip));
}

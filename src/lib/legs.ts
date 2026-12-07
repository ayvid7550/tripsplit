// Pure, deterministic route-leg reconciliation. No DB/UI imports.

import type { Leg, Stop, TravelMode } from "./types";

export interface LegMeta {
  mode: TravelMode;
  notes: string;
  distanceKm: number | null;
  durationMinutes: number | null;
}

export const DEFAULT_LEG_META: LegMeta = {
  mode: "car",
  notes: "",
  distanceKm: null,
  durationMinutes: null,
};

/**
 * Given stops ordered by position, produce the ordered list of leg metadata for
 * every consecutive pair. Existing metadata (mode/notes/etc.) is preserved for
 * pairs that survive; new pairs get the default travel mode.
 */
export function reconcileLegMeta(
  orderedStops: Stop[],
  existingLegs: Leg[]
): ({ fromStopId: string; toStopId: string } & LegMeta)[] {
  const byKey = new Map<string, LegMeta>();
  for (const leg of existingLegs) {
    byKey.set(`${leg.fromStopId}->${leg.toStopId}`, {
      mode: leg.mode,
      notes: leg.notes,
      distanceKm: leg.distanceKm,
      durationMinutes: leg.durationMinutes,
    });
  }

  const out: ({ fromStopId: string; toStopId: string } & LegMeta)[] = [];
  for (let i = 0; i < orderedStops.length - 1; i++) {
    const from = orderedStops[i];
    const to = orderedStops[i + 1];
    const key = `${from.id}->${to.id}`;
    const prev = byKey.get(key);
    out.push(
      prev
        ? { fromStopId: from.id, toStopId: to.id, ...prev }
        : { fromStopId: from.id, toStopId: to.id, ...DEFAULT_LEG_META }
    );
  }
  return out;
}

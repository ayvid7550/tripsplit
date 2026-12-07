import { describe, it, expect } from "vitest";
import { reconcileLegMeta, DEFAULT_LEG_META } from "../legs";
import type { Leg, Stop } from "../types";

function stop(id: string, order: number): Stop {
  return {
    id,
    tripId: "t",
    name: id,
    order,
    arrivalAt: null,
    departureAt: null,
    stayHours: null,
    notes: "",
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

function leg(fromStopId: string, toStopId: string, mode: Leg["mode"]): Leg {
  return {
    id: `${fromStopId}-${toStopId}`,
    tripId: "t",
    fromStopId,
    toStopId,
    mode,
    notes: "",
    distanceKm: null,
    durationMinutes: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("reconcileLegMeta", () => {
  it("creates default legs for a fresh route", () => {
    const stops = [stop("a", 0), stop("b", 1), stop("c", 2)];
    const result = reconcileLegMeta(stops, []);
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({ fromStopId: "a", toStopId: "b", mode: "car" });
    expect(result[1]).toMatchObject({ fromStopId: "b", toStopId: "c", mode: "car" });
  });

  it("preserves mode for surviving pairs", () => {
    const stops = [stop("a", 0), stop("b", 1), stop("c", 2)];
    const existing = [leg("a", "b", "train")];
    const result = reconcileLegMeta(stops, existing);
    expect(result[0].mode).toBe("train");
    expect(result[1].mode).toBe(DEFAULT_LEG_META.mode);
  });

  it("inserting a stop in the middle creates new default legs", () => {
    // a -> b becomes a -> x -> b
    const existing = [leg("a", "b", "bus")];
    const inserted = [stop("a", 0), stop("x", 1), stop("b", 2)];
    const result = reconcileLegMeta(inserted, existing);
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({ fromStopId: "a", toStopId: "x", mode: "car" });
    expect(result[1]).toMatchObject({ fromStopId: "x", toStopId: "b", mode: "car" });
  });

  it("reordering stops recomputes pairs and preserves surviving leg metadata", () => {
    const existing = [leg("a", "b", "flight"), leg("b", "c", "train")];
    // swap b and c -> a, c, b
    const reordered = [stop("a", 0), stop("c", 1), stop("b", 2)];
    const result = reconcileLegMeta(reordered, existing);
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({ fromStopId: "a", toStopId: "c", mode: "car" });
    expect(result[1]).toMatchObject({ fromStopId: "c", toStopId: "b", mode: "car" });
  });
});

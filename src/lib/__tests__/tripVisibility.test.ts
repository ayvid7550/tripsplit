import { describe, it, expect } from "vitest";
import { tripsForSession } from "../tripVisibility";

describe("tripsForSession", () => {
  const trips = [
    { id: "trip-a", name: "Shillong Trip" },
    { id: "trip-b", name: "Manali" },
    { id: "trip-demo", name: "Rajasthan Trip (demo)" },
  ];

  it("only includes trips this browser has joined", () => {
    expect(tripsForSession(trips, { "trip-a": "member-1" })).toEqual([
      { id: "trip-a", name: "Shillong Trip" },
    ]);
  });

  it("returns nothing for a fresh browser with no session", () => {
    expect(tripsForSession(trips, {})).toEqual([]);
  });

  it("still hides demo sandbox clones even if the session has them", () => {
    expect(
      tripsForSession(trips, { "trip-a": "m1", "trip-demo": "m2" })
    ).toEqual([{ id: "trip-a", name: "Shillong Trip" }]);
  });

  it("ignores stale session ids that no longer exist", () => {
    expect(
      tripsForSession(trips, { "deleted-trip": "m1", "trip-b": "m2" })
    ).toEqual([{ id: "trip-b", name: "Manali" }]);
  });
});

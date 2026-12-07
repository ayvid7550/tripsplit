import { describe, it, expect } from "vitest";
import { DEMO_CLONE_SUFFIX, isDemoClone, visibleTrips } from "../demoTrips";

describe("demo trip visibility", () => {
  it("hides browser sandbox clones from the trips list", () => {
    const trips = [
      { name: "Rajasthan Trip" },
      { name: "Manali" },
      { name: `Rajasthan Trip${DEMO_CLONE_SUFFIX}` },
      { name: `Manali${DEMO_CLONE_SUFFIX}` },
    ];

    expect(visibleTrips(trips).map((trip) => trip.name)).toEqual([
      "Rajasthan Trip",
      "Manali",
    ]);
  });

  it("keeps the canonical demo and ordinary names containing 'demo'", () => {
    expect(isDemoClone({ name: "Rajasthan Trip" })).toBe(false);
    expect(isDemoClone({ name: "Demo trip" })).toBe(false);
    expect(isDemoClone({ name: "My (demo) plan" })).toBe(false);
  });

  it("recognises names ending in the clone suffix", () => {
    expect(isDemoClone({ name: "Rajasthan Trip (demo)" })).toBe(true);
  });
});

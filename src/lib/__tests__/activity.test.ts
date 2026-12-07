import { describe, expect, it } from "vitest";
import { buildActivity } from "../activity";
import { makeExpense, makeMember, makeStop, makeTrip } from "./factories";

describe("buildActivity", () => {
  it("orders events newest first", () => {
    const trip = makeTrip("t1", { createdAt: "2026-01-01T08:00:00.000Z" });
    const members = [
      makeMember("a", {
        name: "Aman",
        joinedAt: "2026-01-01T08:00:00.000Z",
        createdAt: "2026-01-01T08:00:00.000Z",
      }),
    ];
    const stops = [
      makeStop("s1", { name: "Jaipur", createdAt: "2026-01-02T10:00:00.000Z" }),
      makeStop("s2", { name: "Ajmer", createdAt: "2026-01-03T10:00:00.000Z" }),
    ];
    const expenses = [
      makeExpense("e1", {
        title: "Hotel",
        paidByMemberId: "a",
        createdAt: "2026-01-04T10:00:00.000Z",
      }),
    ];

    const events = buildActivity({ trip, members, stops, expenses });

    expect(events.map((e) => e.title)).toEqual([
      "Aman added Hotel",
      "Stop Ajmer added",
      "Stop Jaipur added",
      "Aman joined",
      "Trip created",
    ]);
    for (let i = 1; i < events.length; i++) {
      expect(Date.parse(events[i - 1].at)).toBeGreaterThanOrEqual(
        Date.parse(events[i].at)
      );
    }
  });

  it("returns just the creation event for an empty trip", () => {
    const trip = makeTrip("t1");
    const events = buildActivity({
      trip,
      members: [],
      stops: [],
      expenses: [],
    });

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      id: "trip:t1",
      type: "trip_created",
      at: trip.createdAt,
      title: "Trip created",
      detail: "Delhi → Jaipur",
    });
  });

  it("notes a member who has left", () => {
    const trip = makeTrip("t1");
    const members = [
      makeMember("a", { name: "Aman" }),
      makeMember("r", {
        name: "Riya",
        joinedAt: "2026-01-02T10:00:00.000Z",
        leftAt: "2026-01-03T12:30:00.000Z",
      }),
    ];

    const events = buildActivity({ trip, members, stops: [], expenses: [] });
    const joined = events.find((e) => e.title === "Riya joined");

    expect(joined).toBeDefined();
    expect(joined?.detail).toContain("Left");
    expect(joined?.detail).toContain("2026-01-03");

    const stillActive = events.find((e) => e.title === "Aman joined");
    expect(stillActive?.detail).toBeUndefined();
  });

  it("carries expense amount in cents and resolves the payer name", () => {
    const trip = makeTrip("t1");
    const members = [makeMember("a", { name: "Aman" })];
    const expenses = [
      makeExpense("e1", {
        title: "Cab",
        amountCents: 123456,
        paidByMemberId: "a",
      }),
    ];

    const events = buildActivity({ trip, members, stops: [], expenses: [] });
    expect(events.some((e) => e.type === "expense_added")).toBe(false);

    const withExpense = buildActivity({ trip, members, stops: [], expenses });
    const event = withExpense.find((e) => e.type === "expense_added");
    expect(event).toMatchObject({
      id: "expense:e1",
      title: "Aman added Cab",
      amountCents: 123456,
    });
  });

  it("falls back to a generic payer when the member is missing", () => {
    const trip = makeTrip("t1");
    const events = buildActivity({
      trip,
      members: [],
      stops: [],
      expenses: [
        makeExpense("e1", { title: "Tickets", paidByMemberId: "ghost" }),
      ],
    });
    const event = events.find((e) => e.type === "expense_added");
    expect(event?.title).toBe("Someone added Tickets");
  });

  it("orders ties deterministically by id", () => {
    const at = "2026-01-02T10:00:00.000Z";
    const events = buildActivity({
      trip: makeTrip("t1", { createdAt: "2026-01-01T00:00:00.000Z" }),
      members: [],
      stops: [
        makeStop("b", { name: "B", createdAt: at }),
        makeStop("a", { name: "A", createdAt: at }),
      ],
      expenses: [],
    });
    expect(events.map((e) => e.id)).toEqual(["stop:a", "stop:b", "trip:t1"]);
  });
});

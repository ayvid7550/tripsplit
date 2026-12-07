import { describe, it, expect, beforeEach } from "vitest";
import { MemoryStore } from "../store/memory";
import { computeSettlement, expenseSplits } from "../settlement";

describe("MemoryStore CRUD", () => {
  let store: MemoryStore;

  beforeEach(() => {
    store = new MemoryStore();
  });

  it("creates a trip with an admin member and a join code", async () => {
    const trip = await store.createTrip({
      name: "Goa Trip",
      origin: "Mumbai",
      destination: "Goa",
      startDate: "2026-02-01",
      endDate: "2026-02-05",
      currency: "INR",
      adminName: "Dev",
    });
    expect(trip.joinCode).toHaveLength(6);

    const members = await store.listMembers(trip.id);
    expect(members).toHaveLength(1);
    expect(members[0]).toMatchObject({ name: "Dev", role: "admin" });

    // Origin and destination are seeded as the first/last route stops.
    const stops = await store.listStops(trip.id);
    expect(stops.map((s) => s.name)).toEqual(["Mumbai", "Goa"]);
  });

  it("supports full stop lifecycle and leg reconciliation", async () => {
    const trip = await store.createTrip({
      name: "Trip",
      origin: "A",
      destination: "C",
      startDate: "2026-02-01",
      endDate: "2026-02-03",
      currency: "USD",
      adminName: "Admin",
    });

    // createTrip seeds the origin and destination as the first/last stops.
    const seeded = await store.listStops(trip.id);
    expect(seeded.map((s) => s.name)).toEqual(["A", "C"]);
    const [a, c] = seeded;
    const legs = await store.listLegs(trip.id);
    expect(legs).toHaveLength(1);
    expect(legs[0]).toMatchObject({ fromStopId: a.id, toStopId: c.id, mode: "car" });

    // Insert a stop in the middle.
    const b = await store.addStop(trip.id, { name: "B", position: 1 });
    const legs2 = await store.listLegs(trip.id);
    expect(legs2).toHaveLength(2);
    expect((await store.listStops(trip.id)).map((s) => s.name)).toEqual([
      "A",
      "B",
      "C",
    ]);

    // Update a leg mode.
    await store.updateLeg(legs2[0].id, { mode: "train" });
    expect((await store.listLegs(trip.id))[0].mode).toBe("train");

    // Reorder stops.
    await store.reorderStops(trip.id, [c.id, b.id, a.id]);
    expect((await store.listStops(trip.id)).map((s) => s.name)).toEqual([
      "C",
      "B",
      "A",
    ]);

    // Delete a stop.
    await store.deleteStop(b.id);
    expect((await store.listStops(trip.id)).map((s) => s.name)).toEqual([
      "C",
      "A",
    ]);
    expect(await store.listLegs(trip.id)).toHaveLength(1);
  });

  it("defaults and updates UPI IDs and settled settlement keys", async () => {
    const trip = await store.createTrip({
      name: "Trip",
      origin: "A",
      destination: "B",
      startDate: "2026-02-01",
      endDate: "2026-02-02",
      currency: "INR",
      adminName: "Admin",
    });
    expect(trip.settledKeys).toEqual([]);

    const member = (await store.listMembers(trip.id))[0];
    expect(member.upiId).toBe("");
    expect(member.email).toBe("");

    await store.updateMember(member.id, { upiId: "admin@upi" });
    expect((await store.listMembers(trip.id))[0].upiId).toBe("admin@upi");

    await store.updateTrip(trip.id, { settledKeys: ["a|b|100"] });
    expect((await store.getTrip(trip.id))?.settledKeys).toEqual(["a|b|100"]);
  });

  it("stores optional member emails and can clear them", async () => {
    const trip = await store.createTrip({
      name: "Trip",
      origin: "A",
      destination: "B",
      startDate: "2026-02-01",
      endDate: "2026-02-02",
      currency: "INR",
      adminName: "Admin",
    });

    const member = await store.addMember(trip.id, {
      name: "Riya",
      email: "riya@example.com",
    });
    expect(member.email).toBe("riya@example.com");

    await store.updateMember(member.id, { email: "" });
    expect((await store.listMembers(trip.id)).find((m) => m.id === member.id)?.email)
      .toBe("");
  });

  it("adds and deletes expenses", async () => {
    const trip = await store.createTrip({
      name: "Trip",
      origin: "A",
      destination: "B",
      startDate: "2026-02-01",
      endDate: "2026-02-02",
      currency: "INR",
      adminName: "Admin",
    });
    const member = (await store.listMembers(trip.id))[0];
    const expense = await store.addExpense(trip.id, {
      title: "Lunch",
      amountCents: 1000,
      category: "food",
      date: "2026-02-01",
      paidByMemberId: member.id,
      splitType: "equal",
    });
    expect((await store.listExpenses(trip.id))).toHaveLength(1);
    await store.deleteExpense(expense.id);
    expect(await store.listExpenses(trip.id)).toHaveLength(0);
  });
});

describe("MemoryStore demo seed", () => {
  it("seeds the Rajasthan trip with members, stops, legs and expenses", async () => {
    const store = new MemoryStore();
    store.seedDemo();

    const trips = await store.listTrips();
    expect(trips).toHaveLength(1);
    expect(trips[0].name).toBe("Rajasthan Trip");

    const members = await store.listMembers("trip-demo");
    expect(members.map((m) => m.name)).toEqual(["Aman", "Riya", "Karan", "Neha"]);

    const stops = await store.listStops("trip-demo");
    expect(stops.map((s) => s.name)).toEqual([
      "Delhi",
      "Jaipur",
      "Pushkar",
      "Udaipur",
    ]);

    const legs = await store.listLegs("trip-demo");
    expect(legs.map((l) => l.mode)).toEqual(["train", "car", "bus"]);

    const expenses = await store.listExpenses("trip-demo");
    expect(expenses).toHaveLength(5);
  });

  it("produces a valid, minimal settlement for the demo trip", async () => {
    const store = new MemoryStore();
    store.seedDemo();
    const members = await store.listMembers("trip-demo");
    const expenses = await store.listExpenses("trip-demo");

    // Every expense's shares sum exactly to its total.
    for (const e of expenses) {
      const shares = expenseSplits(e, members);
      const sum = shares.reduce((acc, s) => acc + s.amountCents, 0);
      expect(sum).toBe(e.amountCents);
    }

    const { balances, transactions } = computeSettlement(members, expenses);
    expect(balances.reduce((s, b) => s + b.netCents, 0)).toBe(0);

    // Applying transactions zeroes every balance.
    const remaining = new Map(balances.map((b) => [b.memberId, b.netCents]));
    for (const tx of transactions) {
      expect(tx.amountCents).toBeGreaterThan(0);
      remaining.set(
        tx.fromMemberId,
        (remaining.get(tx.fromMemberId) ?? 0) + tx.amountCents
      );
      remaining.set(
        tx.toMemberId,
        (remaining.get(tx.toMemberId) ?? 0) - tx.amountCents
      );
    }
    for (const v of remaining.values()) expect(v).toBe(0);

    // Neha (late joiner) should owe nothing for pre-join expenses, so her net
    // balance equals only her Day 4+ share.
    const neha = balances.find((b) => b.memberId === "m-neha")!;
    expect(neha.netCents).toBeLessThan(0);
    expect(neha.owedCents).toBeGreaterThan(0);
  });
});

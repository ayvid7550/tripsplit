// In-memory data backend (the default). Data lives in module memory for the
// lifetime of the server process. A demo "Rajasthan Trip" is seeded lazily so
// the app is immediately demonstrable.

import type {
  Expense,
  Leg,
  Member,
  Stop,
  Trip,
} from "../types";
import { randomInt } from "node:crypto";
import { reconcileLegMeta } from "../legs";
import { DEMO_CLONE_SUFFIX } from "../demoTrips";
import { expenseFieldEquals, type ExpenseEditGuard } from "../expenseMerge";
import type {
  AddExpenseInput,
  AddMemberInput,
  AddStopInput,
  CreateTripInput,
  DataBackend,
  UpdateExpenseInput,
  UpdateLegInput,
  UpdateMemberInput,
  UpdateStopInput,
  UpdateTripInput,
} from "./types";

const JOIN_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newId(): string {
  return crypto.randomUUID();
}

function newJoinCode(existing: Set<string>): string {
  for (;;) {
    let code = "";
    for (let i = 0; i < 6; i++) {
      code += JOIN_CODE_ALPHABET[randomInt(JOIN_CODE_ALPHABET.length)];
    }
    if (!existing.has(code)) return code;
  }
}

function now(): string {
  return new Date().toISOString();
}

export class MemoryStore implements DataBackend {
  private trips = new Map<string, Trip>();
  private members = new Map<string, Member>();
  private stops = new Map<string, Stop>();
  private legs = new Map<string, Leg>();
  private expenses = new Map<string, Expense>();

  // ---------------------------------------------------------------- trips

  async listTrips(): Promise<Trip[]> {
    return [...this.trips.values()].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  async getTrip(id: string): Promise<Trip | null> {
    return this.trips.get(id) ?? null;
  }

  async getTripByJoinCode(code: string): Promise<Trip | null> {
    const normalized = code.trim().toUpperCase();
    for (const trip of this.trips.values()) {
      if (trip.joinCode === normalized) return trip;
    }
    return null;
  }

  async createTrip(input: CreateTripInput): Promise<Trip> {
    const id = newId();
    const joinCode = newJoinCode(new Set([...this.trips.values()].map((t) => t.joinCode)));
    const createdAt = now();
    const trip: Trip = {
      id,
      name: input.name,
      origin: input.origin,
      destination: input.destination,
      startDate: input.startDate,
      endDate: input.endDate,
      currency: input.currency,
      joinCode,
      status: "active",
      settledKeys: [],
      createdAt,
    };
    this.trips.set(id, trip);

    // The creator becomes the trip admin.
    await this.addMember(id, { name: input.adminName, role: "admin", joinedAt: createdAt });

    // Seed the route with the origin and destination so users don't re-enter
    // them on the route page — they just add intermediate stops.
    const originName = input.origin.trim();
    const destName = input.destination.trim();
    if (originName) await this.addStop(id, { name: originName });
    if (destName && destName.toLowerCase() !== originName.toLowerCase()) {
      await this.addStop(id, { name: destName });
    }
    return trip;
  }

  async updateTrip(id: string, patch: UpdateTripInput): Promise<Trip | null> {
    const trip = this.trips.get(id);
    if (!trip) return null;
    const updated: Trip = { ...trip, ...patch };
    this.trips.set(id, updated);
    return updated;
  }

  /**
   * Deep-copy a trip into an independent sandbox. Every member, stop, leg and
   * expense gets a fresh id (with all cross-references remapped), and the clone
   * starts active with no settled payments. The source is never modified.
   */
  async cloneTrip(sourceId: string): Promise<Trip | null> {
    const source = this.trips.get(sourceId);
    if (!source) return null;

    const [sourceMembers, sourceStops, sourceLegs, sourceExpenses] =
      await Promise.all([
        this.listMembers(sourceId),
        this.listStops(sourceId),
        this.listLegs(sourceId),
        this.listExpenses(sourceId),
      ]);

    const tripId = newId();
    const createdAt = now();
    const clone: Trip = {
      id: tripId,
      name: `${source.name}${DEMO_CLONE_SUFFIX}`,
      origin: source.origin,
      destination: source.destination,
      startDate: source.startDate,
      endDate: source.endDate,
      currency: source.currency,
      joinCode: newJoinCode(new Set([...this.trips.values()].map((t) => t.joinCode))),
      status: "active",
      settledKeys: [],
      createdAt,
    };
    this.trips.set(tripId, clone);

    const memberIds = new Map<string, string>();
    for (const member of sourceMembers) {
      const id = newId();
      memberIds.set(member.id, id);
      this.members.set(id, {
        ...member,
        id,
        tripId,
        createdAt,
      });
    }

    const stopIds = new Map<string, string>();
    for (const stop of sourceStops) {
      const id = newId();
      stopIds.set(stop.id, id);
      this.stops.set(id, {
        ...stop,
        id,
        tripId,
        createdAt,
      });
    }

    for (const leg of sourceLegs) {
      const fromStopId = stopIds.get(leg.fromStopId);
      const toStopId = stopIds.get(leg.toStopId);
      if (!fromStopId || !toStopId) continue;
      const id = newId();
      this.legs.set(id, {
        ...leg,
        id,
        tripId,
        fromStopId,
        toStopId,
        createdAt,
      });
    }

    for (const expense of sourceExpenses) {
      const paidByMemberId = memberIds.get(expense.paidByMemberId);
      if (!paidByMemberId) continue;
      const exactAmounts: Record<string, number> = {};
      for (const [memberId, cents] of Object.entries(expense.exactAmounts)) {
        const remapped = memberIds.get(memberId);
        if (remapped) exactAmounts[remapped] = cents;
      }
      const id = newId();
      this.expenses.set(id, {
        ...expense,
        id,
        tripId,
        paidByMemberId,
        exactAmounts,
        explicitIncludeIds: expense.explicitIncludeIds
          .map((memberId) => memberIds.get(memberId))
          .filter((memberId): memberId is string => Boolean(memberId)),
        explicitExcludeIds: expense.explicitExcludeIds
          .map((memberId) => memberIds.get(memberId))
          .filter((memberId): memberId is string => Boolean(memberId)),
      });
    }

    return clone;
  }

  // -------------------------------------------------------------- members

  async listMembers(tripId: string): Promise<Member[]> {
    return [...this.members.values()]
      .filter((m) => m.tripId === tripId)
      .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
  }

  async addMember(tripId: string, input: AddMemberInput): Promise<Member> {
    const id = newId();
    const createdAt = now();
    const member: Member = {
      id,
      tripId,
      name: input.name,
      role: input.role ?? "member",
      joinedAt: input.joinedAt ?? createdAt,
      leftAt: null,
      upiId: input.upiId ?? "",
      email: input.email ?? "",
      createdAt,
    };
    this.members.set(id, member);
    return member;
  }

  async updateMember(
    memberId: string,
    patch: UpdateMemberInput
  ): Promise<Member | null> {
    const member = this.members.get(memberId);
    if (!member) return null;
    const updated: Member = { ...member, ...patch };
    this.members.set(memberId, updated);
    return updated;
  }

  // ---------------------------------------------------------------- stops

  async listStops(tripId: string): Promise<Stop[]> {
    return this._orderedStops(tripId);
  }

  async addStop(tripId: string, input: AddStopInput): Promise<Stop> {
    const stops = this._orderedStops(tripId);
    const position =
      input.position === undefined || input.position < 0 || input.position > stops.length
        ? stops.length
        : Math.floor(input.position);

    const id = newId();
    const stop: Stop = {
      id,
      tripId,
      name: input.name,
      order: position,
      arrivalAt: input.arrivalAt ?? null,
      departureAt: input.departureAt ?? null,
      stayHours: input.stayHours ?? null,
      notes: input.notes ?? "",
      createdAt: now(),
    };
    this.stops.set(id, stop);

    // Shift stops at/after the insertion point and normalize order.
    stops.splice(position, 0, stop);
    this._renumber(stops);
    this._reconcileLegs(tripId);
    return stop;
  }

  async updateStop(stopId: string, patch: UpdateStopInput): Promise<Stop | null> {
    const stop = this.stops.get(stopId);
    if (!stop) return null;
    const updated: Stop = { ...stop, ...patch };
    this.stops.set(stopId, updated);
    return updated;
  }

  async deleteStop(stopId: string): Promise<void> {
    const stop = this.stops.get(stopId);
    if (!stop) return;
    this.stops.delete(stopId);
    this._renumber(this._orderedStops(stop.tripId));
    this._reconcileLegs(stop.tripId);
  }

  async reorderStops(tripId: string, orderedStopIds: string[]): Promise<void> {
    const current = this._orderedStops(tripId);
    if (orderedStopIds.length !== current.length) {
      throw new Error("Reorder must include every stop exactly once");
    }
    const idSet = new Set(current.map((s) => s.id));
    for (const id of orderedStopIds) {
      if (!idSet.has(id)) throw new Error(`Unknown stop id: ${id}`);
    }
    const byId = new Map(current.map((s) => [s.id, s]));
    const reordered = orderedStopIds.map((id) => byId.get(id)!);
    this._renumber(reordered);
    this._reconcileLegs(tripId);
  }

  // ----------------------------------------------------------------- legs

  async listLegs(tripId: string): Promise<Leg[]> {
    const ordered = this._orderedStops(tripId);
    const result: Leg[] = [];
    for (let i = 0; i < ordered.length - 1; i++) {
      const from = ordered[i];
      const to = ordered[i + 1];
      const leg = [...this.legs.values()].find(
        (l) => l.fromStopId === from.id && l.toStopId === to.id
      );
      if (leg) result.push(leg);
    }
    return result;
  }

  async updateLeg(legId: string, patch: UpdateLegInput): Promise<Leg | null> {
    const leg = this.legs.get(legId);
    if (!leg) return null;
    const updated: Leg = { ...leg, ...patch };
    this.legs.set(legId, updated);
    return updated;
  }

  // ------------------------------------------------------------- expenses

  async listExpenses(tripId: string): Promise<Expense[]> {
    return [...this.expenses.values()]
      .filter((e) => e.tripId === tripId)
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  }

  async addExpense(tripId: string, input: AddExpenseInput): Promise<Expense> {
    const id = newId();
    const expense: Expense = {
      id,
      tripId,
      title: input.title,
      amountCents: input.amountCents,
      category: input.category,
      date: input.date,
      paidByMemberId: input.paidByMemberId,
      splitType: input.splitType,
      exactAmounts: input.exactAmounts ?? {},
      explicitIncludeIds: input.explicitIncludeIds ?? [],
      explicitExcludeIds: input.explicitExcludeIds ?? [],
      isFixedCost: input.isFixedCost ?? false,
      createdAt: now(),
    };
    this.expenses.set(id, expense);
    return expense;
  }

  async updateExpense(
    expenseId: string,
    patch: UpdateExpenseInput,
    guard?: ExpenseEditGuard
  ): Promise<Expense | null> {
    const expense = this.expenses.get(expenseId);
    if (!expense) return null;
    if (guard) {
      for (const field of guard.fields) {
        if (!expenseFieldEquals(field, expense[field], guard.expected[field])) {
          return null;
        }
      }
    }
    const updated: Expense = { ...expense, ...patch };
    this.expenses.set(expenseId, updated);
    return updated;
  }

  async deleteExpense(expenseId: string): Promise<void> {
    this.expenses.delete(expenseId);
  }

  // ----------------------------------------------------------- demo seed

  /** Seed the demo trip. Idempotent (no-op if the demo trip already exists). */
  seedDemo(): void {
    if (this.trips.has("trip-demo")) return;

    const createdAt = now();
    const trip: Trip = {
      id: "trip-demo",
      name: "Rajasthan Trip",
      origin: "Delhi",
      destination: "Udaipur",
      startDate: "2026-12-01",
      endDate: "2026-12-06",
      currency: "INR",
      joinCode: "RAJ123",
      status: "active",
      settledKeys: [],
      createdAt,
    };
    this.trips.set(trip.id, trip);

    const members: Member[] = [
      {
        id: "m-aman",
        tripId: trip.id,
        name: "Aman",
        role: "admin",
        joinedAt: "2026-12-01T08:00:00.000Z",
        leftAt: null,
        upiId: "aman@okhdfcbank",
        createdAt,
      },
      {
        id: "m-riya",
        tripId: trip.id,
        name: "Riya",
        role: "member",
        joinedAt: "2026-12-01T08:00:00.000Z",
        leftAt: null,
        upiId: "riya@okicici",
        createdAt,
      },
      {
        id: "m-karan",
        tripId: trip.id,
        name: "Karan",
        role: "member",
        joinedAt: "2026-12-01T08:00:00.000Z",
        leftAt: null,
        createdAt,
      },
      {
        id: "m-neha",
        tripId: trip.id,
        name: "Neha",
        role: "member",
        joinedAt: "2026-12-04T10:00:00.000Z",
        leftAt: null,
        createdAt,
      },
    ];
    for (const m of members) this.members.set(m.id, m);

    const stops: Stop[] = [
      {
        id: "s-delhi",
        tripId: trip.id,
        name: "Delhi",
        order: 0,
        arrivalAt: "2026-12-01T08:00:00.000Z",
        departureAt: "2026-12-01T10:00:00.000Z",
        stayHours: null,
        notes: "Start of the trip",
        createdAt,
      },
      {
        id: "s-jaipur",
        tripId: trip.id,
        name: "Jaipur",
        order: 1,
        arrivalAt: "2026-12-01T16:00:00.000Z",
        departureAt: "2026-12-03T09:00:00.000Z",
        stayHours: 41,
        notes: "Pink City",
        createdAt,
      },
      {
        id: "s-pushkar",
        tripId: trip.id,
        name: "Pushkar",
        order: 2,
        arrivalAt: "2026-12-03T13:00:00.000Z",
        departureAt: "2026-12-05T08:00:00.000Z",
        stayHours: 43,
        notes: "Brahma temple & lake",
        createdAt,
      },
      {
        id: "s-udaipur",
        tripId: trip.id,
        name: "Udaipur",
        order: 3,
        arrivalAt: "2026-12-05T16:00:00.000Z",
        departureAt: "2026-12-06T18:00:00.000Z",
        stayHours: 26,
        notes: "City of Lakes",
        createdAt,
      },
    ];
    for (const s of stops) this.stops.set(s.id, s);
    this._reconcileLegs(trip.id);

    // Set the travel modes from the sample scenario.
    this._setLegModeByStops("s-delhi", "s-jaipur", "train", "Delhi → Jaipur by train");
    this._setLegModeByStops("s-jaipur", "s-pushkar", "car", "Jaipur → Pushkar by cab");
    this._setLegModeByStops("s-pushkar", "s-udaipur", "bus", "Pushkar → Udaipur by bus");

    const expenses: Expense[] = [
      {
        id: "e-hotel",
        tripId: trip.id,
        title: "Jaipur hotel booking",
        amountCents: 900000,
        category: "stay",
        date: "2026-12-01",
        paidByMemberId: "m-aman",
        splitType: "equal",
        exactAmounts: {},
        explicitIncludeIds: [],
        explicitExcludeIds: [],
        isFixedCost: true,
        createdAt,
      },
      {
        id: "e-cab",
        tripId: trip.id,
        title: "Cab to railway station",
        amountCents: 60000,
        category: "transport",
        date: "2026-12-01",
        paidByMemberId: "m-karan",
        splitType: "equal",
        exactAmounts: {},
        explicitIncludeIds: [],
        explicitExcludeIds: [],
        isFixedCost: false,
        createdAt,
      },
      {
        id: "e-dinner",
        tripId: trip.id,
        title: "Dinner in Jaipur",
        amountCents: 240000,
        category: "food",
        date: "2026-12-02",
        paidByMemberId: "m-riya",
        splitType: "equal",
        exactAmounts: {},
        explicitIncludeIds: [],
        explicitExcludeIds: [],
        isFixedCost: false,
        createdAt,
      },
      {
        id: "e-scooter",
        tripId: trip.id,
        title: "Scooter rental in Pushkar",
        amountCents: 120000,
        category: "transport",
        date: "2026-12-04",
        paidByMemberId: "m-karan",
        splitType: "equal",
        exactAmounts: {},
        explicitIncludeIds: [],
        explicitExcludeIds: [],
        isFixedCost: false,
        createdAt,
      },
      {
        id: "e-tour",
        tripId: trip.id,
        title: "Udaipur city tour",
        amountCents: 150000,
        category: "activities",
        date: "2026-12-05",
        paidByMemberId: "m-riya",
        splitType: "equal",
        exactAmounts: {},
        explicitIncludeIds: [],
        explicitExcludeIds: [],
        isFixedCost: false,
        createdAt,
      },
    ];
    for (const e of expenses) this.expenses.set(e.id, e);
  }

  // ------------------------------------------------------------- helpers

  private _orderedStops(tripId: string): Stop[] {
    return [...this.stops.values()]
      .filter((s) => s.tripId === tripId)
      .sort((a, b) => a.order - b.order);
  }

  private _renumber(stops: Stop[]): void {
    stops.forEach((s, i) => {
      if (s.order !== i) {
        this.stops.set(s.id, { ...s, order: i });
      }
    });
  }

  private _reconcileLegs(tripId: string): void {
    const ordered = this._orderedStops(tripId);
    const existing = [...this.legs.values()].filter((l) => l.tripId === tripId);
    const meta = reconcileLegMeta(ordered, existing);

    const rebuilt: Leg[] = meta.map((m) => {
      const prev = existing.find(
        (l) => l.fromStopId === m.fromStopId && l.toStopId === m.toStopId
      );
      if (prev) {
        return {
          ...prev,
          mode: m.mode,
          notes: m.notes,
          distanceKm: m.distanceKm,
          durationMinutes: m.durationMinutes,
        };
      }
      return {
        id: newId(),
        tripId,
        fromStopId: m.fromStopId,
        toStopId: m.toStopId,
        mode: m.mode,
        notes: m.notes,
        distanceKm: m.distanceKm,
        durationMinutes: m.durationMinutes,
        createdAt: now(),
      };
    });

    // Replace all legs for this trip.
    for (const leg of existing) this.legs.delete(leg.id);
    for (const leg of rebuilt) this.legs.set(leg.id, leg);
  }

  private _setLegModeByStops(
    fromStopId: string,
    toStopId: string,
    mode: Leg["mode"],
    notes: string
  ): void {
    const leg = [...this.legs.values()].find(
      (l) => l.fromStopId === fromStopId && l.toStopId === toStopId
    );
    if (leg) {
      this.legs.set(leg.id, { ...leg, mode, notes });
    }
  }
}

// Singleton anchored on globalThis so Server Actions and Server Components share
// one instance even if the module is bundled more than once.
type GlobalStore = typeof globalThis & { __tripsplitStore?: MemoryStore };

export function getMemoryStore(): MemoryStore {
  const g = globalThis as GlobalStore;
  if (!g.__tripsplitStore) {
    const store = new MemoryStore();
    store.seedDemo();
    g.__tripsplitStore = store;
  }
  return g.__tripsplitStore;
}

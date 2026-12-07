// Shared test factories. Not a test file (not matched by *.test.ts).
import type { Expense, Member, Stop, Trip } from "../types";

export function makeTrip(id = "trip-1", overrides: Partial<Trip> = {}): Trip {
  return {
    id,
    name: "Test Trip",
    origin: "Delhi",
    destination: "Jaipur",
    startDate: "2026-01-01",
    endDate: "2026-01-05",
    currency: "INR",
    joinCode: "ABC123",
    status: "active",
    settledKeys: [],
    createdAt: "2026-01-01T08:00:00.000Z",
    ...overrides,
  };
}

export function makeStop(
  id: string,
  overrides: Partial<Stop> = {}
): Stop {
  return {
    id,
    tripId: "trip-1",
    name: `Stop ${id}`,
    order: 0,
    arrivalAt: null,
    departureAt: null,
    stayHours: null,
    notes: "",
    createdAt: "2026-01-01T09:00:00.000Z",
    ...overrides,
  };
}

export function makeMember(
  id: string,
  overrides: Partial<Member> = {}
): Member {
  return {
    id,
    tripId: "trip-1",
    name: `Member ${id}`,
    role: "member",
    joinedAt: "2026-01-01T09:00:00.000Z",
    leftAt: null,
    createdAt: "2026-01-01T09:00:00.000Z",
    ...overrides,
  };
}

export function makeExpense(
  id: string,
  overrides: Partial<Expense> = {}
): Expense {
  return {
    id,
    tripId: "trip-1",
    title: `Expense ${id}`,
    amountCents: 1000,
    category: "food",
    date: "2026-01-01",
    paidByMemberId: "a",
    splitType: "equal",
    exactAmounts: {},
    explicitIncludeIds: [],
    explicitExcludeIds: [],
    isFixedCost: false,
    createdAt: "2026-01-01T09:00:00.000Z",
    ...overrides,
  };
}

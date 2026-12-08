// The storage abstraction behind the app. The default backend is an in-memory
// store; Supabase is a secondary, env-gated backend. Both implement DataBackend.

import type {
  Currency,
  Expense,
  ExpenseCategory,
  Leg,
  Member,
  Role,
  SplitType,
  Stop,
  Trip,
} from "../types";
import type { ExpenseEditGuard } from "../expenseMerge";

export interface CreateTripInput {
  name: string;
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  currency: Currency;
  adminName: string;
}

export type UpdateTripInput = Partial<
  Pick<
    Trip,
    | "name"
    | "origin"
    | "destination"
    | "startDate"
    | "endDate"
    | "currency"
    | "status"
    | "settledKeys"
  >
>;

export interface AddMemberInput {
  name: string;
  role?: Role;
  /** Defaults to now. */
  joinedAt?: string;
  /** Optional UPI ID (e.g. name@bank) for settlement deep links. */
  upiId?: string;
  /** Optional contact email for "email settlement" notifications. */
  email?: string;
}

export type UpdateMemberInput = Partial<
  Pick<Member, "name" | "role" | "joinedAt" | "leftAt" | "upiId" | "email">
>;

export interface AddStopInput {
  name: string;
  /** 0-based insertion index. Omit to append to the end. */
  position?: number;
  arrivalAt?: string | null;
  departureAt?: string | null;
  stayHours?: number | null;
  notes?: string;
}

export type UpdateStopInput = Partial<
  Pick<Stop, "name" | "arrivalAt" | "departureAt" | "stayHours" | "notes">
>;

export type UpdateLegInput = Partial<
  Pick<Leg, "mode" | "notes" | "distanceKm" | "durationMinutes">
>;

export interface AddExpenseInput {
  title: string;
  amountCents: number;
  category: ExpenseCategory;
  date: string;
  paidByMemberId: string;
  splitType: SplitType;
  exactAmounts?: Record<string, number>;
  explicitIncludeIds?: string[];
  explicitExcludeIds?: string[];
  isFixedCost?: boolean;
}

export type UpdateExpenseInput = Partial<
  Pick<
    Expense,
    | "title"
    | "amountCents"
    | "category"
    | "date"
    | "paidByMemberId"
    | "splitType"
    | "exactAmounts"
    | "explicitIncludeIds"
    | "explicitExcludeIds"
    | "isFixedCost"
  >
>;

export interface DataBackend {
  listTrips(): Promise<Trip[]>;
  getTrip(id: string): Promise<Trip | null>;
  getTripByJoinCode(code: string): Promise<Trip | null>;
  createTrip(input: CreateTripInput): Promise<Trip>;
  /** Deep-copy a trip (members/stops/legs/expenses) into a fresh sandbox trip. */
  cloneTrip(sourceId: string): Promise<Trip | null>;
  updateTrip(id: string, patch: UpdateTripInput): Promise<Trip | null>;

  listMembers(tripId: string): Promise<Member[]>;
  addMember(tripId: string, input: AddMemberInput): Promise<Member>;
  updateMember(memberId: string, patch: UpdateMemberInput): Promise<Member | null>;

  listStops(tripId: string): Promise<Stop[]>;
  addStop(tripId: string, input: AddStopInput): Promise<Stop>;
  updateStop(stopId: string, patch: UpdateStopInput): Promise<Stop | null>;
  deleteStop(stopId: string): Promise<void>;
  reorderStops(tripId: string, orderedStopIds: string[]): Promise<void>;

  listLegs(tripId: string): Promise<Leg[]>;
  updateLeg(legId: string, patch: UpdateLegInput): Promise<Leg | null>;

  listExpenses(tripId: string): Promise<Expense[]>;
  addExpense(tripId: string, input: AddExpenseInput): Promise<Expense>;
  updateExpense(
    expenseId: string,
    patch: UpdateExpenseInput,
    guard?: ExpenseEditGuard
  ): Promise<Expense | null>;
  deleteExpense(expenseId: string): Promise<void>;
}

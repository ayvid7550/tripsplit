// Domain types for TripSplit. All money is stored as integer cents.

/** Currency code (ISO 4217). */
export type Currency = "INR" | "USD" | "EUR" | "GBP" | "JPY";

/** A user's role within a trip. */
export type Role = "admin" | "member";

export type TripStatus = "active" | "closed";

/** A member of a trip. Joined/left times are ISO 8601 strings (YYYY-MM-DDTHH:mm:ss). */
export interface Member {
  id: string;
  tripId: string;
  name: string;
  role: Role;
  /** When this person joined the trip (ISO datetime). */
  joinedAt: string;
  /** When this person left the trip, or null if still active. */
  leftAt: string | null;
  /** Optional UPI ID (e.g. name@bank) used for "Pay via UPI" settlement links. */
  upiId?: string;
  /** Optional contact email, used to email a member their settlement summary. */
  email?: string;
  createdAt: string;
}

/** A stop on the trip route. `order` is a 0-based position along the route. */
export interface Stop {
  id: string;
  tripId: string;
  name: string;
  order: number;
  /** Planned arrival datetime (ISO) or null. */
  arrivalAt: string | null;
  /** Planned departure datetime (ISO) or null. */
  departureAt: string | null;
  /** Planned duration of stay in hours, or null. */
  stayHours: number | null;
  notes: string;
  createdAt: string;
}

/** Mode of travel between two consecutive stops. */
export type TravelMode =
  | "car"
  | "bus"
  | "train"
  | "flight"
  | "bike"
  | "walking";

/** A journey leg connecting two consecutive stops. */
export interface Leg {
  id: string;
  tripId: string;
  fromStopId: string;
  toStopId: string;
  mode: TravelMode;
  notes: string;
  /** Approximate distance in km, or null. */
  distanceKm: number | null;
  /** Approximate duration in minutes, or null. */
  durationMinutes: number | null;
  createdAt: string;
}

export type ExpenseCategory =
  | "stay"
  | "food"
  | "transport"
  | "activities"
  | "shopping"
  | "other";

export type SplitType = "equal" | "exact";

/**
 * A shared expense. `amountCents` is the total. For `equal` splits, the set of
 * participants is derived at read time from the late-joiner rule plus the
 * explicit include/exclude overrides below. For `exact` splits, `exactAmounts`
 * maps each participant to their exact share in cents.
 */
export interface Expense {
  id: string;
  tripId: string;
  title: string;
  amountCents: number;
  category: ExpenseCategory;
  /** The date the expense occurred (YYYY-MM-DD). */
  date: string;
  /** The member who paid the full amount up front. */
  paidByMemberId: string;
  splitType: SplitType;
  /** Exact split: memberId -> cents. Only used when splitType === "exact". */
  exactAmounts: Record<string, number>;
  /** Members explicitly forced in even if the late-joiner rule would exclude them. */
  explicitIncludeIds: string[];
  /** Members explicitly forced out even if the late-joiner rule would include them. */
  explicitExcludeIds: string[];
  /** True if this expense was entered as a known fixed/inherent cost up front. */
  isFixedCost: boolean;
  createdAt: string;
}

/** A trip. */
export interface Trip {
  id: string;
  name: string;
  origin: string;
  destination: string;
  /** Trip start date (YYYY-MM-DD). */
  startDate: string;
  /** Trip end date (YYYY-MM-DD). */
  endDate: string;
  currency: Currency;
  /** Short shareable code used to join the trip. */
  joinCode: string;
  status: TripStatus;
  /** Stable keys (`fromId|toId|amountCents`) of settlement payments marked paid. */
  settledKeys?: string[];
  createdAt: string;
}

/** A resolved per-member share of a single expense. */
export interface SplitAmount {
  memberId: string;
  amountCents: number;
}

/** A settlement payment instruction (debtor pays creditor). */
export interface SettlementTransaction {
  fromMemberId: string;
  toMemberId: string;
  amountCents: number;
}

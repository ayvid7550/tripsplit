// Trip activity feed. Derived purely from timestamps that already exist on the
// records (no extra schema, no money math). Kept free of DB/UI imports so it is
// unit-testable with Vitest.

import type { Expense, Member, Stop, Trip } from "./types";
import { APP_TIME_ZONE, isoDateInTimeZone } from "./dates";

export type ActivityType =
  | "trip_created"
  | "member_joined"
  | "stop_added"
  | "expense_added";

export interface ActivityEvent {
  /** Stable id derived from the source record (`type:recordId`). */
  id: string;
  type: ActivityType;
  /** ISO timestamp the event happened (already present on the record). */
  at: string;
  title: string;
  detail?: string;
  /**
   * Expense events only: amount in integer cents, for the UI to format with
   * `formatMoney`. Never used for arithmetic here.
   */
  amountCents?: number;
}

export interface BuildActivityInput {
  trip: Trip;
  members: Member[];
  stops: Stop[];
  expenses: Expense[];
}

/**
 * Build the activity feed, newest first. Timestamps are compared numerically
 * (not lexically) so mixed-precision ISO strings still order correctly, and
 * ties fall back to the id for a deterministic order.
 */
export function buildActivity({
  trip,
  members,
  stops,
  expenses,
}: BuildActivityInput): ActivityEvent[] {
  const memberName = new Map(members.map((m) => [m.id, m.name]));
  const events: ActivityEvent[] = [];

  events.push({
    id: `trip:${trip.id}`,
    type: "trip_created",
    at: trip.createdAt,
    title: "Trip created",
    detail: `${trip.origin} → ${trip.destination}`,
  });

  for (const member of members) {
    events.push({
      id: `member:${member.id}`,
      type: "member_joined",
      at: member.joinedAt,
      title: `${member.name} joined`,
      detail: member.leftAt
        ? `Left the trip on ${isoDateInTimeZone(member.leftAt, APP_TIME_ZONE)}`
        : undefined,
    });
  }

  for (const stop of stops) {
    events.push({
      id: `stop:${stop.id}`,
      type: "stop_added",
      at: stop.createdAt,
      title: `Stop ${stop.name} added`,
    });
  }

  for (const expense of expenses) {
    const payer = memberName.get(expense.paidByMemberId) ?? "Someone";
    events.push({
      id: `expense:${expense.id}`,
      type: "expense_added",
      at: expense.createdAt,
      title: `${payer} added ${expense.title}`,
      amountCents: expense.amountCents,
    });
  }

  return events.sort((a, b) => {
    const delta = Date.parse(b.at) - Date.parse(a.at);
    if (delta !== 0 && !Number.isNaN(delta)) return delta;
    return a.id.localeCompare(b.id);
  });
}

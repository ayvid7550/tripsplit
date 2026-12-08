// Supabase (Postgres) backend. Env-gated and DORMANT until real credentials are
// added: it is only selected when DATA_BACKEND=supabase AND SUPABASE_URL /
// SUPABASE_SERVICE_ROLE_KEY are present. The app runs on the in-memory backend
// by default. See supabase/migrations/0001_init.sql for the schema + RLS.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID, randomInt } from "node:crypto";
import type { Expense, Leg, Member, Stop, Trip } from "../types";
import { reconcileLegMeta } from "../legs";
import { DEMO_CLONE_SUFFIX } from "../demoTrips";
import type { ExpenseEditField, ExpenseEditGuard } from "../expenseMerge";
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

function isConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

let client: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  if (!isConfigured()) {
    throw new Error("Supabase backend is not configured (missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)");
  }
  if (!client) {
    client = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } }
    );
  }
  return client;
}

// Row mappers (snake_case -> camelCase domain types).
function mapTrip(row: Record<string, unknown>): Trip {
  return {
    id: row.id as string,
    name: row.name as string,
    origin: row.origin as string,
    destination: row.destination as string,
    startDate: row.start_date as string,
    endDate: row.end_date as string,
    currency: row.currency as Trip["currency"],
    joinCode: row.join_code as string,
    status: row.status as Trip["status"],
    // Missing before migration 0003 is applied: default gracefully.
    settledKeys: (row.settled_keys as string[] | null) ?? [],
    createdAt: row.created_at as string,
  };
}

function mapMember(row: Record<string, unknown>): Member {
  return {
    id: row.id as string,
    tripId: row.trip_id as string,
    name: row.name as string,
    role: row.role as Member["role"],
    joinedAt: row.joined_at as string,
    leftAt: (row.left_at as string | null) ?? null,
    // Missing before migration 0003 is applied: default gracefully.
    upiId: (row.upi_id as string | null) ?? "",
    // Missing before migration 0005 is applied: default gracefully.
    email: (row.email as string | null) ?? "",
    createdAt: row.created_at as string,
  };
}

function mapStop(row: Record<string, unknown>): Stop {
  return {
    id: row.id as string,
    tripId: row.trip_id as string,
    name: row.name as string,
    order: row.order as number,
    arrivalAt: (row.arrival_at as string | null) ?? null,
    departureAt: (row.departure_at as string | null) ?? null,
    stayHours: (row.stay_hours as number | null) ?? null,
    notes: row.notes as string,
    createdAt: row.created_at as string,
  };
}

function mapLeg(row: Record<string, unknown>): Leg {
  return {
    id: row.id as string,
    tripId: row.trip_id as string,
    fromStopId: row.from_stop_id as string,
    toStopId: row.to_stop_id as string,
    mode: row.mode as Leg["mode"],
    notes: row.notes as string,
    distanceKm: (row.distance_km as number | null) ?? null,
    durationMinutes: (row.duration_minutes as number | null) ?? null,
    createdAt: row.created_at as string,
  };
}

const EXPENSE_GUARD_COLUMNS: Record<ExpenseEditField, string> = {
  title: "title",
  amountCents: "amount_cents",
  category: "category",
  date: "date",
  paidByMemberId: "paid_by_member_id",
  splitType: "split_type",
  exactAmounts: "exact_amounts",
  explicitIncludeIds: "explicit_include_ids",
  explicitExcludeIds: "explicit_exclude_ids",
  isFixedCost: "is_fixed_cost",
};

/** Encode a value for the PostgREST `eq` filter (arrays/jsonb included). */
function encodeGuardValue(field: ExpenseEditField, value: unknown): string {
  if (field === "explicitIncludeIds" || field === "explicitExcludeIds") {
    const ids = (value as string[] | undefined) ?? [];
    return ids.length ? `{${ids.join(",")}}` : "{}";
  }
  if (field === "exactAmounts") return JSON.stringify(value ?? {});
  return String(value);
}

/** Domain patch -> Postgres columns. */
function expensePatchRow(patch: UpdateExpenseInput): Record<string, unknown> {
  return {
    ...(patch.title !== undefined && { title: patch.title }),
    ...(patch.amountCents !== undefined && { amount_cents: patch.amountCents }),
    ...(patch.category !== undefined && { category: patch.category }),
    ...(patch.date !== undefined && { date: patch.date }),
    ...(patch.paidByMemberId !== undefined && {
      paid_by_member_id: patch.paidByMemberId,
    }),
    ...(patch.splitType !== undefined && { split_type: patch.splitType }),
    ...(patch.exactAmounts !== undefined && { exact_amounts: patch.exactAmounts }),
    ...(patch.explicitIncludeIds !== undefined && {
      explicit_include_ids: patch.explicitIncludeIds,
    }),
    ...(patch.explicitExcludeIds !== undefined && {
      explicit_exclude_ids: patch.explicitExcludeIds,
    }),
    ...(patch.isFixedCost !== undefined && { is_fixed_cost: patch.isFixedCost }),
  };
}

function mapExpense(row: Record<string, unknown>): Expense {
  return {
    id: row.id as string,
    tripId: row.trip_id as string,
    title: row.title as string,
    amountCents: Number(row.amount_cents),
    category: row.category as Expense["category"],
    date: row.date as string,
    paidByMemberId: row.paid_by_member_id as string,
    splitType: row.split_type as Expense["splitType"],
    exactAmounts: (row.exact_amounts as Record<string, number>) ?? {},
    explicitIncludeIds: (row.explicit_include_ids as string[]) ?? [],
    explicitExcludeIds: (row.explicit_exclude_ids as string[]) ?? [],
    isFixedCost: Boolean(row.is_fixed_cost),
    createdAt: row.created_at as string,
  };
}

function isMissingRpc(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST202" ||
    error.code === "42883" ||
    /could not find the function|does not exist/i.test(error.message ?? "")
  );
}

export class SupabaseBackend implements DataBackend {
  async listTrips(): Promise<Trip[]> {
    const { data, error } = await getClient()
      .from("trips")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapTrip);
  }

  async getTrip(id: string): Promise<Trip | null> {
    const { data, error } = await getClient()
      .from("trips")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? mapTrip(data) : null;
  }

  async getTripByJoinCode(code: string): Promise<Trip | null> {
    const { data, error } = await getClient()
      .from("trips")
      .select("*")
      .eq("join_code", code.trim().toUpperCase())
      .maybeSingle();
    if (error) throw error;
    return data ? mapTrip(data) : null;
  }

  async createTrip(input: CreateTripInput): Promise<Trip> {
    const joinCode = await this.uniqueJoinCode();
    const { data, error } = await getClient()
      .from("trips")
      .insert({
        name: input.name,
        origin: input.origin,
        destination: input.destination,
        start_date: input.startDate,
        end_date: input.endDate,
        currency: input.currency,
        join_code: joinCode,
        status: "active",
      })
      .select()
      .single();
    if (error) throw error;
    await this.addMember(data.id, { name: input.adminName, role: "admin" });

    // Seed the route with the origin and destination as the first/last stops
    // (plus their leg) so users don't re-enter them on the route page.
    const originName = input.origin.trim();
    const destName = input.destination.trim();
    const stopRows: { id: string; trip_id: string; name: string; order: number }[] = [];
    if (originName) {
      stopRows.push({ id: randomUUID(), trip_id: data.id, name: originName, order: 0 });
    }
    if (destName && destName.toLowerCase() !== originName.toLowerCase()) {
      stopRows.push({
        id: randomUUID(),
        trip_id: data.id,
        name: destName,
        order: stopRows.length,
      });
    }
    if (stopRows.length > 0) {
      const { error: stopError } = await getClient().from("stops").insert(stopRows);
      if (stopError) throw stopError;
      if (stopRows.length === 2) {
        const { error: legError } = await getClient().from("legs").insert({
          trip_id: data.id,
          from_stop_id: stopRows[0].id,
          to_stop_id: stopRows[1].id,
          mode: "car",
        });
        if (legError) throw legError;
      }
    }
    return mapTrip(data);
  }

  async updateTrip(id: string, patch: UpdateTripInput): Promise<Trip | null> {
    const { data, error } = await getClient()
      .from("trips")
      .update({
        ...(patch.name !== undefined && { name: patch.name }),
        ...(patch.origin !== undefined && { origin: patch.origin }),
        ...(patch.destination !== undefined && { destination: patch.destination }),
        ...(patch.startDate !== undefined && { start_date: patch.startDate }),
        ...(patch.endDate !== undefined && { end_date: patch.endDate }),
        ...(patch.currency !== undefined && { currency: patch.currency }),
        ...(patch.status !== undefined && { status: patch.status }),
        ...(patch.settledKeys !== undefined && { settled_keys: patch.settledKeys }),
      })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return mapTrip(data);
  }

  /**
   * Copy a trip (members/stops/legs/expenses) into a brand-new trip with fresh
   * UUIDs and a new join code. The clone is active with no settled payments.
   * If any insert fails, the partially-created trip is deleted (cascade) so no
   * orphaned sandbox is left behind. The source rows are never written to.
   */
  async cloneTrip(sourceId: string): Promise<Trip | null> {
    const source = await this.getTrip(sourceId);
    if (!source) return null;

    const client = getClient();
    const [members, stops, legs, expenses] = await Promise.all([
      this.listMembers(sourceId),
      this.listStops(sourceId),
      this.listLegs(sourceId),
      this.listExpenses(sourceId),
    ]);
    const joinCode = await this.uniqueJoinCode();
    const tripId = randomUUID();

    const memberIds = new Map<string, string>(
      members.map((m) => [m.id, randomUUID()])
    );
    const stopIds = new Map<string, string>(
      stops.map((s) => [s.id, randomUUID()])
    );

    let tripCreated = false;
    try {
      const { error: tripError } = await client.from("trips").insert({
        id: tripId,
        name: `${source.name}${DEMO_CLONE_SUFFIX}`,
        origin: source.origin,
        destination: source.destination,
        start_date: source.startDate,
        end_date: source.endDate,
        currency: source.currency,
        join_code: joinCode,
        status: "active",
        settled_keys: [],
      });
      if (tripError) throw tripError;
      tripCreated = true;

      if (members.length > 0) {
        const { error } = await client.from("trip_members").insert(
          members.map((m) => ({
            id: memberIds.get(m.id)!,
            trip_id: tripId,
            name: m.name,
            role: m.role,
            joined_at: m.joinedAt,
            left_at: m.leftAt,
            upi_id: m.upiId ?? "",
            email: m.email ?? "",
          }))
        );
        if (error) throw error;
      }

      if (stops.length > 0) {
        const { error } = await client.from("stops").insert(
          stops.map((s) => ({
            id: stopIds.get(s.id)!,
            trip_id: tripId,
            name: s.name,
            order: s.order,
            arrival_at: s.arrivalAt,
            departure_at: s.departureAt,
            stay_hours: s.stayHours,
            notes: s.notes,
          }))
        );
        if (error) throw error;
      }

      const legRows = legs
        .map((l) => {
          const fromStopId = stopIds.get(l.fromStopId);
          const toStopId = stopIds.get(l.toStopId);
          if (!fromStopId || !toStopId) return null;
          return {
            id: randomUUID(),
            trip_id: tripId,
            from_stop_id: fromStopId,
            to_stop_id: toStopId,
            mode: l.mode,
            notes: l.notes,
            distance_km: l.distanceKm,
            duration_minutes: l.durationMinutes,
          };
        })
        .filter((row): row is NonNullable<typeof row> => row !== null);
      if (legRows.length > 0) {
        const { error } = await client.from("legs").insert(legRows);
        if (error) throw error;
      }

      const expenseRows = expenses
        .map((e) => {
          const paidByMemberId = memberIds.get(e.paidByMemberId);
          if (!paidByMemberId) return null;
          const exactAmounts: Record<string, number> = {};
          for (const [memberId, cents] of Object.entries(e.exactAmounts)) {
            const remapped = memberIds.get(memberId);
            if (remapped) exactAmounts[remapped] = cents;
          }
          const remapIds = (ids: string[]) =>
            ids
              .map((memberId) => memberIds.get(memberId))
              .filter((memberId): memberId is string => Boolean(memberId));
          return {
            id: randomUUID(),
            trip_id: tripId,
            title: e.title,
            amount_cents: e.amountCents,
            category: e.category,
            date: e.date,
            paid_by_member_id: paidByMemberId,
            split_type: e.splitType,
            exact_amounts: exactAmounts,
            explicit_include_ids: remapIds(e.explicitIncludeIds),
            explicit_exclude_ids: remapIds(e.explicitExcludeIds),
            is_fixed_cost: e.isFixedCost,
            created_at: e.createdAt,
          };
        })
        .filter((row): row is NonNullable<typeof row> => row !== null);
      if (expenseRows.length > 0) {
        const { error } = await client.from("expenses").insert(expenseRows);
        if (error) throw error;
      }
    } catch (error) {
      if (tripCreated) {
        // ON DELETE CASCADE removes members/stops/legs/expenses too.
        await client.from("trips").delete().eq("id", tripId);
      }
      throw error;
    }

    return this.getTrip(tripId);
  }

  async listMembers(tripId: string): Promise<Member[]> {
    const { data, error } = await getClient()
      .from("trip_members")
      .select("*")
      .eq("trip_id", tripId)
      .order("joined_at", { ascending: true });
    if (error) throw error;
    return (data ?? []).map(mapMember);
  }

  async addMember(tripId: string, input: AddMemberInput): Promise<Member> {
    const { data, error } = await getClient()
      .from("trip_members")
      .insert({
        trip_id: tripId,
        name: input.name,
        role: input.role ?? "member",
        joined_at: input.joinedAt ?? new Date().toISOString(),
        ...(input.upiId !== undefined && { upi_id: input.upiId }),
        ...(input.email !== undefined && { email: input.email }),
      })
      .select()
      .single();
    if (error) throw error;
    return mapMember(data);
  }

  async updateMember(memberId: string, patch: UpdateMemberInput): Promise<Member | null> {
    const { data, error } = await getClient()
      .from("trip_members")
      .update({
        ...(patch.name !== undefined && { name: patch.name }),
        ...(patch.role !== undefined && { role: patch.role }),
        ...(patch.joinedAt !== undefined && { joined_at: patch.joinedAt }),
        ...(patch.leftAt !== undefined && { left_at: patch.leftAt }),
        ...(patch.upiId !== undefined && { upi_id: patch.upiId }),
        ...(patch.email !== undefined && { email: patch.email }),
      })
      .eq("id", memberId)
      .select()
      .single();
    if (error) throw error;
    return mapMember(data);
  }

  async listStops(tripId: string): Promise<Stop[]> {
    const { data, error } = await getClient()
      .from("stops")
      .select("*")
      .eq("trip_id", tripId)
      .order("order", { ascending: true });
    if (error) throw error;
    return (data ?? []).map(mapStop);
  }

  async addStop(tripId: string, input: AddStopInput): Promise<Stop> {
    const { data, error } = await getClient().rpc("add_stop_atomic", {
      p_trip: tripId,
      p_name: input.name,
      p_position: input.position ?? null,
      p_arrival: input.arrivalAt ?? null,
      p_departure: input.departureAt ?? null,
      p_stay: input.stayHours ?? null,
      p_notes: input.notes ?? "",
    });
    if (error) {
      if (isMissingRpc(error)) return this.addStopLegacy(tripId, input);
      throw error;
    }
    const row = Array.isArray(data) ? data[0] : data;
    return mapStop(row as Record<string, unknown>);
  }

  private async addStopLegacy(
    tripId: string,
    input: AddStopInput
  ): Promise<Stop> {
    // Keep the route order dense (0..n-1) and support inserting mid-route, then
    // reconcile legs so the new consecutive pair gets a travel mode.
    const stops = await this.listStops(tripId);
    const position =
      input.position === undefined || input.position < 0 || input.position > stops.length
        ? stops.length
        : Math.floor(input.position);

    for (let i = stops.length - 1; i >= position; i--) {
      const { error: shiftError } = await getClient()
        .from("stops")
        .update({ order: i + 1 })
        .eq("id", stops[i].id);
      if (shiftError) throw shiftError;
    }

    const { data, error } = await getClient()
      .from("stops")
      .insert({
        trip_id: tripId,
        name: input.name,
        order: position,
        arrival_at: input.arrivalAt ?? null,
        departure_at: input.departureAt ?? null,
        stay_hours: input.stayHours ?? null,
        notes: input.notes ?? "",
      })
      .select()
      .single();
    if (error) throw error;
    await this.reconcileLegs(tripId);
    return mapStop(data);
  }

  async updateStop(stopId: string, patch: UpdateStopInput): Promise<Stop | null> {
    const { data, error } = await getClient()
      .from("stops")
      .update({
        ...(patch.name !== undefined && { name: patch.name }),
        ...(patch.arrivalAt !== undefined && { arrival_at: patch.arrivalAt }),
        ...(patch.departureAt !== undefined && { departure_at: patch.departureAt }),
        ...(patch.stayHours !== undefined && { stay_hours: patch.stayHours }),
        ...(patch.notes !== undefined && { notes: patch.notes }),
      })
      .eq("id", stopId)
      .select()
      .single();
    if (error) throw error;
    return mapStop(data);
  }

  async deleteStop(stopId: string): Promise<void> {
    const { data: row, error: fetchError } = await getClient()
      .from("stops")
      .select("trip_id")
      .eq("id", stopId)
      .maybeSingle();
    if (fetchError) throw fetchError;

    const tripId = row?.trip_id as string | undefined;
    if (tripId) {
      const { error } = await getClient().rpc("delete_stop_atomic", {
        p_trip: tripId,
        p_stop: stopId,
      });
      if (!error) return;
      if (!isMissingRpc(error)) throw error;
    }
    return this.deleteStopLegacy(stopId);
  }

  private async deleteStopLegacy(stopId: string): Promise<void> {
    const { data: row, error: fetchError } = await getClient()
      .from("stops")
      .select("trip_id")
      .eq("id", stopId)
      .maybeSingle();
    if (fetchError) throw fetchError;

    const { error } = await getClient().from("stops").delete().eq("id", stopId);
    if (error) throw error;

    const tripId = row?.trip_id as string | undefined;
    if (tripId) {
      const remaining = await this.listStops(tripId);
      for (let i = 0; i < remaining.length; i++) {
        if (remaining[i].order !== i) {
          const { error: renumberError } = await getClient()
            .from("stops")
            .update({ order: i })
            .eq("id", remaining[i].id);
          if (renumberError) throw renumberError;
        }
      }
      await this.reconcileLegs(tripId);
    }
  }

  async reorderStops(tripId: string, orderedStopIds: string[]): Promise<void> {
    const { error } = await getClient().rpc("reorder_stops_atomic", {
      p_trip: tripId,
      p_ordered: orderedStopIds,
    });
    if (!error) return;
    if (!isMissingRpc(error)) throw error;
    return this.reorderStopsLegacy(tripId, orderedStopIds);
  }

  private async reorderStopsLegacy(
    tripId: string,
    orderedStopIds: string[]
  ): Promise<void> {
    const stops = await this.listStops(tripId);
    if (orderedStopIds.length !== stops.length) {
      throw new Error("Reorder must include every stop exactly once");
    }
    const idSet = new Set(stops.map((s) => s.id));
    for (const id of orderedStopIds) {
      if (!idSet.has(id)) throw new Error(`Unknown stop id: ${id}`);
    }
    for (let i = 0; i < orderedStopIds.length; i++) {
      const { error } = await getClient()
        .from("stops")
        .update({ order: i })
        .eq("id", orderedStopIds[i]);
      if (error) throw error;
    }
    await this.reconcileLegs(tripId);
  }

  async listLegs(tripId: string): Promise<Leg[]> {
    const { data, error } = await getClient()
      .from("legs")
      .select("*")
      .eq("trip_id", tripId);
    if (error) throw error;
    return (data ?? []).map(mapLeg);
  }

  async updateLeg(legId: string, patch: UpdateLegInput): Promise<Leg | null> {
    const { data, error } = await getClient()
      .from("legs")
      .update({
        ...(patch.mode !== undefined && { mode: patch.mode }),
        ...(patch.notes !== undefined && { notes: patch.notes }),
        ...(patch.distanceKm !== undefined && { distance_km: patch.distanceKm }),
        ...(patch.durationMinutes !== undefined && {
          duration_minutes: patch.durationMinutes,
        }),
      })
      .eq("id", legId)
      .select()
      .single();
    if (error) throw error;
    return mapLeg(data);
  }

  async listExpenses(tripId: string): Promise<Expense[]> {
    const { data, error } = await getClient()
      .from("expenses")
      .select("*")
      .eq("trip_id", tripId)
      .order("date", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []).map(mapExpense);
  }

  async addExpense(tripId: string, input: AddExpenseInput): Promise<Expense> {
    const { data, error } = await getClient()
      .from("expenses")
      .insert({
        trip_id: tripId,
        title: input.title,
        amount_cents: input.amountCents,
        category: input.category,
        date: input.date,
        paid_by_member_id: input.paidByMemberId,
        split_type: input.splitType,
        exact_amounts: input.exactAmounts ?? {},
        explicit_include_ids: input.explicitIncludeIds ?? [],
        explicit_exclude_ids: input.explicitExcludeIds ?? [],
        is_fixed_cost: input.isFixedCost ?? false,
      })
      .select()
      .single();
    if (error) throw error;
    return mapExpense(data);
  }

  async updateExpense(
    expenseId: string,
    patch: UpdateExpenseInput,
    guard?: ExpenseEditGuard
  ): Promise<Expense | null> {
    const row = expensePatchRow(patch);

    // Atomic compare-and-set: PATCH only while the guarded fields still hold the
    // values we merged against. PostgREST filter values are encoded for arrays
    // and jsonb, which supabase-js `.eq()` does not handle for object values.
    if (guard) {
      if (!isConfigured()) {
        throw new Error("Supabase backend is not configured");
      }
      const params = new URLSearchParams();
      params.set("id", `eq.${expenseId}`);
      for (const field of guard.fields) {
        params.set(
          EXPENSE_GUARD_COLUMNS[field],
          `eq.${encodeGuardValue(field, guard.expected[field])}`
        );
      }
      const baseUrl = process.env.SUPABASE_URL!.replace(/\/$/, "");
      const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
      const res = await fetch(
        `${baseUrl}/rest/v1/expenses?${params.toString()}`,
        {
          method: "PATCH",
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
            Prefer: "return=representation",
          },
          body: JSON.stringify(row),
          cache: "no-store",
        }
      );
      if (!res.ok) {
        throw new Error(
          `Guarded expense update failed (${res.status}): ${await res.text()}`
        );
      }
      const rows = (await res.json()) as Record<string, unknown>[];
      if (!Array.isArray(rows) || rows.length === 0) return null;
      return mapExpense(rows[0]);
    }

    const { data, error } = await getClient()
      .from("expenses")
      .update(row)
      .eq("id", expenseId)
      .select()
      .single();
    if (error) throw error;
    return mapExpense(data);
  }

  async deleteExpense(expenseId: string): Promise<void> {
    const { error } = await getClient().from("expenses").delete().eq("id", expenseId);
    if (error) throw error;
  }

  // ----------------------------------------------------------- helpers

  /** Generate a join code that does not collide with an existing trip. */
  private async uniqueJoinCode(): Promise<string> {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    for (let attempt = 0; attempt < 10; attempt++) {
      let code = "";
      for (let i = 0; i < 6; i++) {
        code += alphabet[randomInt(alphabet.length)];
      }
      const { data, error } = await getClient()
        .from("trips")
        .select("id")
        .eq("join_code", code)
        .maybeSingle();
      if (error) throw error;
      if (!data) return code;
    }
    throw new Error("Could not generate a unique join code");
  }

  /**
   * Mirror the memory backend's leg reconciliation: after any route change,
   * insert legs for new consecutive stop pairs (default mode) and delete stale
   * ones, preserving surviving legs' mode/notes. Requires a real Supabase project
   * to exercise (the app runs on the memory backend by default).
   */
  private async reconcileLegs(tripId: string): Promise<void> {
    const stops = await this.listStops(tripId);
    const { data: rows, error } = await getClient()
      .from("legs")
      .select("*")
      .eq("trip_id", tripId);
    if (error) throw error;

    const existing = (rows ?? []).map(mapLeg);
    const desired = reconcileLegMeta(stops, existing);
    const desiredKeys = new Set(desired.map((d) => `${d.fromStopId}->${d.toStopId}`));
    const existingKeys = new Set(existing.map((l) => `${l.fromStopId}->${l.toStopId}`));

    for (const leg of existing) {
      if (!desiredKeys.has(`${leg.fromStopId}->${leg.toStopId}`)) {
        const { error: delError } = await getClient().from("legs").delete().eq("id", leg.id);
        if (delError) throw delError;
      }
    }
    for (const d of desired) {
      if (!existingKeys.has(`${d.fromStopId}->${d.toStopId}`)) {
        const { error: insError } = await getClient().from("legs").insert({
          trip_id: tripId,
          from_stop_id: d.fromStopId,
          to_stop_id: d.toStopId,
          mode: d.mode,
          notes: d.notes,
          distance_km: d.distanceKm,
          duration_minutes: d.durationMinutes,
        });
        if (insError) throw insError;
      }
    }
  }
}

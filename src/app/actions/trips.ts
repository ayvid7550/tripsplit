"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getBackend } from "@/lib/store";
import { MultiWindowLimiter } from "@/lib/aiRateLimit";
import {
  canManageTrip,
  getSessionMember,
  setSessionMember,
} from "@/lib/session";
import { computeNetBalances, minimizeTransactions } from "@/lib/settlement";
import {
  settlementKey,
  toggleSettlementKey,
} from "@/lib/settlementProgress";
import { isValidEmail } from "@/lib/email";
import { endOfDayIST, isValidDateInput, startOfDayIST } from "@/lib/dates";
import type { Currency, Role } from "@/lib/types";

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

// Join codes are the only public entry point, so cap guessing per IP. This is
// in-memory per server instance (Vercel may run several); it raises the cost of
// brute-force enumeration rather than replacing a durable WAF/rate limiter.
const joinAttemptLimiter = new MultiWindowLimiter([
  { max: 60, windowMs: 60_000 },
  { max: 200, windowMs: 60 * 60_000 },
]);

async function clientIp(): Promise<string> {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get("x-forwarded-for");
  return (
    forwarded?.split(",")[0]?.trim() ||
    requestHeaders.get("x-real-ip") ||
    "unknown"
  );
}

function err(url: string, message: string): never {
  redirect(`${url}?error=${encodeURIComponent(message)}`);
}

async function assertOpenTrip(tripId: string): Promise<void> {
  const trip = await getBackend().getTrip(tripId);
  if (!trip) {
    err(`/trips/${tripId}`, "Trip not found.");
  }
  if (trip.status === "closed") {
    err(
      `/trips/${tripId}`,
      "This trip is closed. Reopen it to make changes."
    );
  }
}

export async function createTripAction(formData: FormData): Promise<void> {
  const name = text(formData, "name");
  const origin = text(formData, "origin");
  const destination = text(formData, "destination");
  const startDate = text(formData, "startDate");
  const endDate = text(formData, "endDate");
  const currency = (text(formData, "currency") || "INR") as Currency;
  const adminName = text(formData, "adminName");

  if (!name || !origin || !destination || !startDate || !endDate || !adminName) {
    err("/trips/new", "All fields are required.");
  }
  if (endDate < startDate) {
    err("/trips/new", "End date must be on or after the start date.");
  }

  const backend = getBackend();
  const trip = await backend.createTrip({
    name,
    origin,
    destination,
    startDate,
    endDate,
    currency,
    adminName,
  });

  const members = await backend.listMembers(trip.id);
  const admin = members.find((m) => m.role === "admin");
  if (admin) await setSessionMember(trip.id, admin.id);

  revalidatePath("/trips");
  redirect(`/trips/${trip.id}`);
}

export async function joinTripAction(formData: FormData): Promise<void> {
  const code = text(formData, "code");
  const name = text(formData, "name");
  const email = text(formData, "email");

  if (!code || !name) {
    err("/", "Enter both a join code and your name.");
  }
  if (email && !isValidEmail(email)) {
    err("/", "That doesn't look like a valid email address.");
  }

  const limit = joinAttemptLimiter.check(await clientIp());
  if (!limit.allowed) {
    err("/", "Too many join attempts. Please wait a minute and try again.");
  }

  const backend = getBackend();
  const trip = await backend.getTripByJoinCode(code);
  if (!trip) {
    err("/", `No trip found with join code “${code}”.`);
  }

  const member = await backend.addMember(trip.id, {
    name,
    role: "member",
    // Only send the field when provided, so an un-migrated database still works
    // for people who skip the optional email.
    ...(email ? { email } : {}),
  });
  await setSessionMember(trip.id, member.id);
  revalidatePath(`/trips/${trip.id}`);
  redirect(`/trips/${trip.id}`);
}

export async function addMemberAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const name = text(formData, "name");
  const role = (text(formData, "role") || "member") as Role;
  const joinedOn = text(formData, "joinedOn");

  if (!tripId || !name) {
    err(`/trips/${tripId}`, "Member name is required.");
  }
  if (role !== "admin" && role !== "member") {
    err(`/trips/${tripId}`, "Invalid role.");
  }
  if (joinedOn && !isValidDateInput(joinedOn)) {
    err(`/trips/${tripId}`, "Enter a valid join date.");
  }
  if (!(await canManageTrip(tripId))) {
    err(`/trips/${tripId}`, "Only the trip admin can add members.");
  }
  await assertOpenTrip(tripId);

  await getBackend().addMember(tripId, {
    name,
    role,
    ...(joinedOn ? { joinedAt: startOfDayIST(joinedOn) } : {}),
  });
  revalidatePath(`/trips/${tripId}`);
}

export async function markLeftAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const memberId = text(formData, "memberId");
  const left = text(formData, "left") === "true";
  const leftOn = text(formData, "leftOn");

  if (!(await canManageTrip(tripId))) {
    err(`/trips/${tripId}`, "Only the trip admin can change members.");
  }
  await assertOpenTrip(tripId);
  if (leftOn && !isValidDateInput(leftOn)) {
    err(`/trips/${tripId}`, "Enter a valid leave date.");
  }

  const members = await getBackend().listMembers(tripId);
  const member = members.find((m) => m.id === memberId);
  if (!member) {
    err(`/trips/${tripId}`, "Member not found.");
  }

  const leftAt = left
    ? leftOn
      ? endOfDayIST(leftOn)
      : new Date().toISOString()
    : null;

  if (leftAt && leftAt < member.joinedAt) {
    err(`/trips/${tripId}`, "Leave date cannot be before the join date.");
  }

  await getBackend().updateMember(memberId, { leftAt });
  revalidatePath(`/trips/${tripId}`);
}

export async function setMemberDatesAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const memberId = text(formData, "memberId");
  const joinedOn = text(formData, "joinedOn");
  const leftOn = text(formData, "leftOn");

  if (!(await canManageTrip(tripId))) {
    err(`/trips/${tripId}`, "Only the trip admin can change member dates.");
  }
  await assertOpenTrip(tripId);
  if (joinedOn && !isValidDateInput(joinedOn)) {
    err(`/trips/${tripId}`, "Enter a valid join date.");
  }
  if (leftOn && !isValidDateInput(leftOn)) {
    err(`/trips/${tripId}`, "Enter a valid leave date.");
  }

  const members = await getBackend().listMembers(tripId);
  const member = members.find((m) => m.id === memberId);
  if (!member) {
    err(`/trips/${tripId}`, "Member not found.");
  }

  const joinedAt = joinedOn ? startOfDayIST(joinedOn) : member.joinedAt;
  const leftAt = leftOn ? endOfDayIST(leftOn) : null;
  if (leftAt && leftAt < joinedAt) {
    err(`/trips/${tripId}`, "Leave date cannot be before the join date.");
  }

  await getBackend().updateMember(memberId, { joinedAt, leftAt });
  revalidatePath(`/trips/${tripId}`);
}

export async function setRoleAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const memberId = text(formData, "memberId");
  const role = text(formData, "role") as Role;

  if (!(await canManageTrip(tripId))) {
    err(`/trips/${tripId}`, "Only the trip admin can change roles.");
  }
  await assertOpenTrip(tripId);
  if (role !== "admin" && role !== "member") {
    err(`/trips/${tripId}`, "Invalid role.");
  }

  const members = await getBackend().listMembers(tripId);
  if (!members.some((m) => m.id === memberId)) {
    err(`/trips/${tripId}`, "Member not found.");
  }

  await getBackend().updateMember(memberId, { role });
  revalidatePath(`/trips/${tripId}`);
}

export async function setMemberUpiAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const memberId = text(formData, "memberId");
  const upiId = text(formData, "upiId");
  const route = `/trips/${tripId}`;

  if (!tripId || !memberId) {
    err(route, "Missing member.");
  }
  if (!upiId) {
    err(route, "Enter a UPI ID like name@bank.");
  }
  if (/\s/.test(upiId) || !upiId.includes("@")) {
    err(route, "That doesn't look like a UPI ID. Use a format like name@bank.");
  }

  const me = await getSessionMember(tripId);
  if (!me) {
    err(route, "Join this trip first.");
  }
  const canManage = me.role === "admin";
  if (!canManage && me.id !== memberId) {
    err(route, "You can only edit your own UPI ID.");
  }

  const backend = getBackend();
  const members = await backend.listMembers(tripId);
  if (!members.some((m) => m.id === memberId)) {
    err(route, "Member not found.");
  }

  try {
    await backend.updateMember(memberId, { upiId });
  } catch {
    err(
      route,
      "Could not save the UPI ID. The database may need the latest migration."
    );
  }

  revalidatePath(route);
  revalidatePath(`${route}/analysis`);
}

export async function setMemberEmailAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const memberId = text(formData, "memberId");
  const email = text(formData, "email");
  const route = `/trips/${tripId}`;

  if (!tripId || !memberId) {
    err(route, "Missing member.");
  }
  if (email && !isValidEmail(email)) {
    err(route, "That doesn't look like a valid email address.");
  }

  const me = await getSessionMember(tripId);
  if (!me) {
    err(route, "Join this trip first.");
  }
  const canManage = me.role === "admin";
  if (!canManage && me.id !== memberId) {
    err(route, "You can only edit your own email.");
  }

  const backend = getBackend();
  const members = await backend.listMembers(tripId);
  if (!members.some((m) => m.id === memberId)) {
    err(route, "Member not found.");
  }

  try {
    await backend.updateMember(memberId, { email });
  } catch {
    err(
      route,
      "Could not save the email. The database may need the latest migration."
    );
  }

  revalidatePath(route);
}

export async function toggleSettlementPaidAction(
  formData: FormData
): Promise<void> {
  const tripId = text(formData, "tripId");
  const fromMemberId = text(formData, "fromMemberId");
  const toMemberId = text(formData, "toMemberId");
  const amountRaw = text(formData, "amountCents");
  const route = `/trips/${tripId}/analysis`;

  if (!tripId || !fromMemberId || !toMemberId) {
    err(route, "Invalid settlement payment.");
  }

  const amountCents = Number(amountRaw);
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    err(route, "Invalid settlement amount.");
  }

  const backend = getBackend();
  const trip = await backend.getTrip(tripId);
  if (!trip) {
    err(route, "Trip not found.");
  }

  const me = await getSessionMember(tripId);
  if (!me) {
    err(route, "Join this trip first.");
  }
  // A payment can be acknowledged by the person paying it, or by an admin on
  // their behalf. Other members cannot toggle someone else's transfer.
  if (me.role !== "admin" && me.id !== fromMemberId) {
    err(route, "Only the payer or trip admin can update this payment.");
  }

  const members = await backend.listMembers(tripId);
  if (
    !members.some((m) => m.id === fromMemberId) ||
    !members.some((m) => m.id === toMemberId)
  ) {
    err(route, "Invalid settlement payment.");
  }

  const expenses = await backend.listExpenses(tripId);
  const transactions = minimizeTransactions(
    computeNetBalances(members, expenses)
  );
  if (
    !transactions.some(
      (tx) =>
        tx.fromMemberId === fromMemberId &&
        tx.toMemberId === toMemberId &&
        tx.amountCents === amountCents
    )
  ) {
    err(route, "That settlement payment is no longer part of the plan.");
  }

  // Drop stale marks whose payment no longer exists, then toggle this one.
  const currentKeys = new Set(transactions.map(settlementKey));
  const validKeys = (trip.settledKeys ?? []).filter((key) =>
    currentKeys.has(key)
  );
  const nextKeys = toggleSettlementKey(validKeys, {
    fromMemberId,
    toMemberId,
    amountCents,
  });

  try {
    await backend.updateTrip(tripId, { settledKeys: nextKeys });
  } catch {
    err(
      route,
      "Could not update settlement progress. The database may need the latest migration."
    );
  }

  revalidatePath(route);
  revalidatePath(`/trips/${tripId}`);
}

export async function closeTripAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const status = text(formData, "status") === "closed" ? "closed" : "active";

  if (!(await canManageTrip(tripId))) {
    err(`/trips/${tripId}`, "Only the trip admin can change trip settings.");
  }

  await getBackend().updateTrip(tripId, {
    status: status as "active" | "closed",
  });
  revalidatePath(`/trips/${tripId}`);
}

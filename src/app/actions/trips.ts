"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getBackend } from "@/lib/store";
import {
  canManageTrip,
  getSessionMember,
  setSessionMember,
} from "@/lib/session";
import { toggleSettlementKey } from "@/lib/settlementProgress";
import { isValidEmail } from "@/lib/email";
import type { Currency, Role } from "@/lib/types";

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function err(url: string, message: string): never {
  redirect(`${url}?error=${encodeURIComponent(message)}`);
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

  if (!tripId || !name) {
    err(`/trips/${tripId}`, "Member name is required.");
  }
  if (!(await canManageTrip(tripId))) {
    err(`/trips/${tripId}`, "Only the trip admin can add members.");
  }

  await getBackend().addMember(tripId, { name, role });
  revalidatePath(`/trips/${tripId}`);
  redirect(`/trips/${tripId}`);
}

export async function markLeftAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const memberId = text(formData, "memberId");
  const left = text(formData, "left") === "true";

  if (!(await canManageTrip(tripId))) {
    err(`/trips/${tripId}`, "Only the trip admin can change members.");
  }

  await getBackend().updateMember(memberId, {
    leftAt: left ? new Date().toISOString() : null,
  });
  revalidatePath(`/trips/${tripId}`);
  redirect(`/trips/${tripId}`);
}

export async function setRoleAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const memberId = text(formData, "memberId");
  const role = text(formData, "role") as Role;

  if (!(await canManageTrip(tripId))) {
    err(`/trips/${tripId}`, "Only the trip admin can change roles.");
  }

  await getBackend().updateMember(memberId, { role });
  revalidatePath(`/trips/${tripId}`);
  redirect(`/trips/${tripId}`);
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
  const canManage = me === null || me.role === "admin";
  if (!canManage && me?.id !== memberId) {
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
  redirect(route);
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
  const canManage = me === null || me.role === "admin";
  if (!canManage && me?.id !== memberId) {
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
  redirect(route);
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

  const nextKeys = toggleSettlementKey(trip.settledKeys ?? [], {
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
  redirect(route);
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
  redirect(`/trips/${tripId}`);
}

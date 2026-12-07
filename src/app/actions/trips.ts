"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getBackend } from "@/lib/store";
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

  revalidatePath("/trips");
  redirect(`/trips/${trip.id}`);
}

export async function joinTripAction(formData: FormData): Promise<void> {
  const code = text(formData, "code");
  const name = text(formData, "name");

  if (!code || !name) {
    err("/", "Enter both a join code and your name.");
  }

  const backend = getBackend();
  const trip = await backend.getTripByJoinCode(code);
  if (!trip) {
    err("/", `No trip found with join code “${code}”.`);
  }

  await backend.addMember(trip.id, { name, role: "member" });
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

  await getBackend().addMember(tripId, { name, role });
  revalidatePath(`/trips/${tripId}`);
  redirect(`/trips/${tripId}`);
}

export async function markLeftAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const memberId = text(formData, "memberId");
  const left = text(formData, "left") === "true";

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

  await getBackend().updateMember(memberId, { role });
  revalidatePath(`/trips/${tripId}`);
  redirect(`/trips/${tripId}`);
}

export async function closeTripAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const status = text(formData, "status") === "closed" ? "closed" : "active";

  await getBackend().updateTrip(tripId, {
    status: status as "active" | "closed",
  });
  revalidatePath(`/trips/${tripId}`);
  redirect(`/trips/${tripId}`);
}

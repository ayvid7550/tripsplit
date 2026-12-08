"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getBackend } from "@/lib/store";
import { getSessionMember } from "@/lib/session";
import type { TravelMode } from "@/lib/types";

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(formData: FormData, key: string): string | null {
  const value = text(formData, key);
  return value === "" ? null : value;
}

function route(tripId: string): string {
  return `/trips/${tripId}/route`;
}

function deny(tripId: string, message: string): never {
  redirect(`${route(tripId)}?error=${encodeURIComponent(message)}`);
}

async function requireMember(tripId: string): Promise<void> {
  if (!tripId || !(await getSessionMember(tripId))) {
    deny(tripId, "Join this trip first.");
  }
}

async function requireEditableTrip(tripId: string): Promise<void> {
  await requireMember(tripId);
  const trip = await getBackend().getTrip(tripId);
  if (!trip) {
    deny(tripId, "Trip not found.");
  }
  if (trip.status === "closed") {
    deny(tripId, "This trip is closed. Reopen it to make changes.");
  }
}

export async function addStopAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const name = text(formData, "name");
  const afterStopId = optionalText(formData, "afterStopId");

  if (!tripId || !name) {
    redirect(`${route(tripId)}?error=${encodeURIComponent("Stop name is required.")}`);
  }

  await requireEditableTrip(tripId);

  const backend = getBackend();
  let position: number | undefined;
  if (afterStopId) {
    const stops = await backend.listStops(tripId);
    const idx = stops.findIndex((s) => s.id === afterStopId);
    if (idx >= 0) position = idx + 1;
  }

  await backend.addStop(tripId, {
    name,
    position,
    arrivalAt: optionalText(formData, "arrivalAt"),
    departureAt: optionalText(formData, "departureAt"),
    stayHours: optionalText(formData, "stayHours")
      ? Number(text(formData, "stayHours"))
      : null,
    notes: text(formData, "notes"),
  });

  revalidatePath(route(tripId));
}

export async function updateStopAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const stopId = text(formData, "stopId");
  const name = text(formData, "name");

  if (!tripId || !stopId || !name) {
    redirect(`${route(tripId)}?error=${encodeURIComponent("Stop name is required.")}`);
  }

  await requireEditableTrip(tripId);
  const stops = await getBackend().listStops(tripId);
  if (!stops.some((stop) => stop.id === stopId)) {
    deny(tripId, "Stop not found.");
  }

  await getBackend().updateStop(stopId, {
    name,
    arrivalAt: optionalText(formData, "arrivalAt"),
    departureAt: optionalText(formData, "departureAt"),
    stayHours: optionalText(formData, "stayHours")
      ? Number(text(formData, "stayHours"))
      : null,
    notes: text(formData, "notes"),
  });

  revalidatePath(route(tripId));
  redirect(route(tripId));
}

export async function deleteStopAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const stopId = text(formData, "stopId");
  await requireEditableTrip(tripId);
  const stops = await getBackend().listStops(tripId);
  if (!stops.some((stop) => stop.id === stopId)) {
    deny(tripId, "Stop not found.");
  }
  await getBackend().deleteStop(stopId);
  revalidatePath(route(tripId));
}

export async function moveStopAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const stopId = text(formData, "stopId");
  const direction = text(formData, "direction"); // "up" | "down"

  await requireEditableTrip(tripId);
  const backend = getBackend();
  const stops = await backend.listStops(tripId);
  const idx = stops.findIndex((s) => s.id === stopId);
  if (idx < 0) {
    redirect(route(tripId));
    return;
  }

  const target = direction === "up" ? idx - 1 : idx + 1;
  if (target < 0 || target >= stops.length) {
    redirect(route(tripId));
    return;
  }

  const ordered = stops.map((s) => s.id);
  [ordered[idx], ordered[target]] = [ordered[target], ordered[idx]];
  await backend.reorderStops(tripId, ordered);

  revalidatePath(route(tripId));
}

export async function setLegAction(formData: FormData): Promise<void> {
  const tripId = text(formData, "tripId");
  const legId = text(formData, "legId");
  const mode = text(formData, "mode") as TravelMode;
  const notes = text(formData, "notes");

  await requireEditableTrip(tripId);
  const legs = await getBackend().listLegs(tripId);
  if (!legs.some((leg) => leg.id === legId)) {
    deny(tripId, "Journey not found.");
  }

  await getBackend().updateLeg(legId, { mode, notes });
  revalidatePath(route(tripId));
}

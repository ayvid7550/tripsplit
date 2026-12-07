// Display labels for enum-like domain values. Used across the UI.

import type { ExpenseCategory, Role, TravelMode } from "./types";

export const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  stay: "Stay",
  food: "Food",
  transport: "Transport",
  activities: "Activities",
  shopping: "Shopping",
  other: "Other",
};

export const TRAVEL_MODE_LABELS: Record<TravelMode, string> = {
  car: "Car / Cab",
  bus: "Bus",
  train: "Train",
  flight: "Flight",
  bike: "Bike / Two-wheeler",
  walking: "Walking",
};

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  member: "Member",
};

export const TRAVEL_MODES: TravelMode[] = [
  "car",
  "bus",
  "train",
  "flight",
  "bike",
  "walking",
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "stay",
  "food",
  "transport",
  "activities",
  "shopping",
  "other",
];

export function formatDate(date: string): string {
  if (!date) return "—";
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Human-friendly "time ago" label for an ISO datetime. Falls back to
 * `formatDateTime` for future or unparseable values.
 */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return iso;

  const seconds = Math.round((now.getTime() - then) / 1000);
  if (seconds < 45) return "just now";

  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;

  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;

  return formatDateTime(iso);
}

/** Convert an ISO datetime to a value usable by <input type="datetime-local">. */
export function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

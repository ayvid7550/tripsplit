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

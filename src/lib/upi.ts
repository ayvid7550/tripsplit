// Pure helper for UPI payment deep links (`upi://pay?...`). No DB/UI imports.
//
// UPI is India-only (INR). The amount is formatted from integer cents with
// `fromCents` so the decimal rupees string is deterministic (no floats).

import type { Currency } from "./types";
import { fromCents } from "./money";

export interface UpiUriInput {
  /** Payee VPA / UPI ID, e.g. "name@bank". */
  upiId: string;
  /** Display name shown in the UPI app. */
  payeeName: string;
  /** Amount in integer cents. */
  amountCents: number;
  currency: Currency;
  /** Optional transaction note. */
  note?: string;
}

/**
 * Build a `upi://pay` URI, or null when it cannot be built (no UPI ID,
 * non-INR currency, or an invalid amount). Values are URL-encoded.
 */
export function buildUpiUri(input: UpiUriInput): string | null {
  const upiId = input.upiId.trim();
  if (!upiId) return null;
  if (input.currency !== "INR") return null;
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) return null;

  const payeeName = input.payeeName.trim();
  const note = input.note?.trim() ?? "";

  const parts = [
    `pa=${encodeURIComponent(upiId)}`,
    `pn=${encodeURIComponent(payeeName)}`,
    `am=${fromCents(input.amountCents)}`,
    "cu=INR",
  ];
  if (note) parts.push(`tn=${encodeURIComponent(note)}`);

  return `upi://pay?${parts.join("&")}`;
}

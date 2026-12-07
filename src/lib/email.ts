// Pure helpers for the optional "email the settlement to me" feature.
//
// The email body is built from an ALREADY-COMPUTED settlement: amounts arrive as
// integer cents and are formatted with `money.ts`. No external service ever
// calculates or reformats money — Resend only transports this exact text.

import type { Currency } from "./types";
import { formatMoney } from "./money";

export interface SettlementEmailPayment {
  fromName: string;
  toName: string;
  /** Integer cents, copied from the deterministic settlement plan. */
  amountCents: number;
}

export interface SettlementEmailInput {
  tripName: string;
  /** Total trip cost in integer cents. */
  totalCents: number;
  currency: Currency;
  payments: SettlementEmailPayment[];
}

export interface SettlementEmail {
  subject: string;
  body: string;
}

/** Simple, deliberately permissive email shape check. */
export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/**
 * Build a plain-text settlement summary. Deterministic: same input always gives
 * the same subject/body. Money is formatted from integer cents only.
 */
export function buildSettlementEmail(input: SettlementEmailInput): SettlementEmail {
  const tripName = input.tripName.trim() || "Trip";
  const lines: string[] = [
    `Settlement for ${tripName}`,
    "",
    `Total trip cost: ${formatMoney(input.totalCents, input.currency)}`,
    "",
  ];

  if (input.payments.length === 0) {
    lines.push("Everyone is settled — no payments needed.");
  } else {
    lines.push("Payments to settle:");
    for (const payment of input.payments) {
      lines.push(
        `${payment.fromName} pays ${payment.toName} ${formatMoney(
          payment.amountCents,
          input.currency
        )}`
      );
    }
  }

  lines.push(
    "",
    "Amounts are calculated by TripSplit's deterministic settlement logic.",
    "Sent by TripSplit."
  );

  return {
    subject: `${tripName} — settlement`,
    body: lines.join("\n"),
  };
}

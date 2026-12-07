// Integer-cents money helpers. Money is NEVER stored or computed as floats.
// Parsing and formatting both operate on strings/integers so that values like
// "1234.56" round-trip exactly.

import type { Currency } from "./types";

const SYMBOLS: Record<Currency, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
  JPY: "¥",
};

/**
 * Parse a currency string into integer cents. Accepts values like:
 *   "1234.56", "1,234.56", "₹1,234.56", "1234", "1234.5", "0"
 * Only up to two decimal places are allowed. Negative values are supported.
 * Throws on malformed input. Uses string math only (no floats).
 */
export function toCents(input: string | number): number {
  if (typeof input === "number") {
    if (!Number.isFinite(input)) {
      throw new Error(`Invalid amount: ${input}`);
    }
    return toCents(String(input));
  }

  let s = input.trim();
  if (s === "") throw new Error("Amount is required");

  const negative = s.startsWith("-");
  if (negative) s = s.slice(1);

  // Strip currency symbols, spaces and letters, keep digits, comma and dot.
  s = s.replace(/[^\d.,]/g, "");
  // Remove thousands separators.
  s = s.replace(/,/g, "");

  if (!/^\d+(\.\d{1,2})?$/.test(s)) {
    throw new Error(`Invalid amount: "${input}"`);
  }

  const [intPart, fracPart = ""] = s.split(".");
  const intCents = parseInt(intPart, 10) * 100;
  const fracCents = parseInt((fracPart + "00").slice(0, 2), 10);
  const total = intCents + fracCents;
  return negative ? -total : total;
}

/**
 * Format integer cents as a plain decimal string (e.g. 123456 -> "1234.56").
 * Deterministic and locale-independent.
 */
export function fromCents(cents: number): string {
  if (!Number.isInteger(cents)) {
    throw new Error(`Expected integer cents, got ${cents}`);
  }
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const intPart = Math.floor(abs / 100);
  const fracPart = abs % 100;
  return `${sign}${intPart}.${fracPart.toString().padStart(2, "0")}`;
}

/**
 * Format integer cents for display, including a currency symbol and thousands
 * separators (e.g. 900000 -> "₹9,000.00").
 */
export function formatMoney(cents: number, currency: Currency = "INR"): string {
  const symbol = SYMBOLS[currency] ?? `${currency} `;
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const intPart = Math.floor(abs / 100);
  const fracPart = abs % 100;
  const grouped = intPart
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}${symbol}${grouped}.${fracPart.toString().padStart(2, "0")}`;
}

/** Currency symbol only (for compact display next to raw numbers). */
export function currencySymbol(currency: Currency = "INR"): string {
  return SYMBOLS[currency] ?? `${currency} `;
}

"use server";

import { getBackend } from "@/lib/store";
import { getSessionMember } from "@/lib/session";
import { computeNetBalances, minimizeTransactions } from "@/lib/settlement";
import { buildSettlementEmail, isValidEmail } from "@/lib/email";

export type EmailSettlementResponse =
  | { ok: true; message: string }
  | { ok: false; message: string };

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const TIMEOUT_MS = 8000;
const CONFIG_MESSAGE = "Add RESEND_API_KEY and your email to enable this.";

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Email the trip's settlement summary to the current member (or a supplied
 * recipient). Env-gated: without RESEND_API_KEY (or a recipient) it returns a
 * friendly message and makes no network call.
 *
 * The settlement is computed here by the deterministic integer-cents helpers and
 * formatted into plain text. Resend only transports that exact text — no
 * external service computes or reformats money.
 */
export async function emailSettlementAction(
  formData: FormData
): Promise<EmailSettlementResponse> {
  const tripId = text(formData, "tripId");
  const recipientInput = text(formData, "recipient");

  if (!tripId) return { ok: false, message: "Trip not found." };

  const backend = getBackend();
  const trip = await backend.getTrip(tripId);
  if (!trip) return { ok: false, message: "Trip not found." };

  const me = await getSessionMember(tripId);
  const recipient = (me?.email?.trim() || recipientInput).trim();
  const apiKey = (process.env.RESEND_API_KEY ?? "").trim();

  if (!apiKey || !recipient) {
    return { ok: false, message: CONFIG_MESSAGE };
  }
  if (!isValidEmail(recipient)) {
    return { ok: false, message: "Enter a valid email address." };
  }

  const [members, expenses] = await Promise.all([
    backend.listMembers(tripId),
    backend.listExpenses(tripId),
  ]);

  const totalCents = expenses.reduce((sum, e) => sum + e.amountCents, 0);
  const transactions = minimizeTransactions(computeNetBalances(members, expenses));

  const nameOf = (memberId: string) =>
    members.find((m) => m.id === memberId)?.name ?? "Unknown";

  const { subject, body } = buildSettlementEmail({
    tripName: trip.name,
    totalCents,
    currency: trip.currency,
    payments: transactions.map((tx) => ({
      fromName: nameOf(tx.fromMemberId),
      toName: nameOf(tx.toMemberId),
      amountCents: tx.amountCents,
    })),
  });

  const from = (process.env.RESEND_FROM ?? "").trim() ||
    "TripSplit <onboarding@resend.dev>";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ from, to: [recipient], subject, text: body }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        ok: false,
        message: `Could not send the email (${response.status}). Check RESEND_API_KEY and RESEND_FROM.`,
      };
    }

    return { ok: true, message: `Settlement emailed to ${recipient}.` };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, message: "Email sending timed out. Please try again." };
    }
    return {
      ok: false,
      message: "Could not reach the email service. Please try again.",
    };
  } finally {
    clearTimeout(timer);
  }
}

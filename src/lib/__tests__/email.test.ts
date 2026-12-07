import { describe, expect, it } from "vitest";
import {
  buildSettlementEmail,
  isValidEmail,
  type SettlementEmailPayment,
} from "../email";

const payments: SettlementEmailPayment[] = [
  { fromName: "Riya", toName: "Aman", amountCents: 77500 },
  { fromName: "Karan", toName: "Aman", amountCents: 123456 },
];

describe("buildSettlementEmail", () => {
  it("includes the trip, total, and each payment with formatted money", () => {
    const email = buildSettlementEmail({
      tripName: "Rajasthan Trip",
      totalCents: 1470000,
      currency: "INR",
      payments,
    });

    expect(email.subject).toBe("Rajasthan Trip — settlement");
    expect(email.body).toContain("Settlement for Rajasthan Trip");
    expect(email.body).toContain("Total trip cost: ₹14,700.00");
    expect(email.body).toContain("Riya pays Aman ₹775.00");
    expect(email.body).toContain("Karan pays Aman ₹1,234.56");
  });

  it("formats non-INR currencies from integer cents", () => {
    const email = buildSettlementEmail({
      tripName: "Lisbon",
      totalCents: 100050,
      currency: "EUR",
      payments: [{ fromName: "Ana", toName: "Bo", amountCents: 50050 }],
    });

    expect(email.body).toContain("Total trip cost: €1,000.50");
    expect(email.body).toContain("Ana pays Bo €500.50");
  });

  it("says everyone is settled when there are no payments", () => {
    const email = buildSettlementEmail({
      tripName: "Goa",
      totalCents: 0,
      currency: "INR",
      payments: [],
    });

    expect(email.body).toContain("Everyone is settled");
    expect(email.body).not.toContain("Payments to settle:");
  });

  it("falls back to a generic subject for a blank trip name", () => {
    const email = buildSettlementEmail({
      tripName: "   ",
      totalCents: 100,
      currency: "USD",
      payments: [],
    });

    expect(email.subject).toBe("Trip — settlement");
  });

  it("is deterministic", () => {
    const input = {
      tripName: "Rajasthan Trip",
      totalCents: 1470000,
      currency: "INR" as const,
      payments,
    };
    expect(buildSettlementEmail(input)).toEqual(buildSettlementEmail(input));
  });
});

describe("isValidEmail", () => {
  it("accepts ordinary addresses", () => {
    expect(isValidEmail("riya@example.com")).toBe(true);
    expect(isValidEmail("  aman.sharma+trip@mail.co.in ")).toBe(true);
  });

  it("rejects malformed addresses", () => {
    for (const value of ["", "riya", "riya@", "@example.com", "riya@example", "a b@example.com"]) {
      expect(isValidEmail(value)).toBe(false);
    }
  });
});

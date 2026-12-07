import { describe, it, expect } from "vitest";
import { buildUpiUri } from "../upi";

describe("buildUpiUri", () => {
  it("builds a URL-encoded UPI pay URI from integer cents", () => {
    expect(
      buildUpiUri({
        upiId: "aman@okhdfcbank",
        payeeName: "Aman Sharma",
        amountCents: 287500,
        currency: "INR",
        note: "Rajasthan Trip settlement",
      })
    ).toBe(
      "upi://pay?pa=aman%40okhdfcbank&pn=Aman%20Sharma&am=2875.00&cu=INR&tn=Rajasthan%20Trip%20settlement"
    );
  });

  it("omits the note when blank", () => {
    expect(
      buildUpiUri({
        upiId: "riya@okicici",
        payeeName: "Riya",
        amountCents: 77550,
        currency: "INR",
        note: "   ",
      })
    ).toBe("upi://pay?pa=riya%40okicici&pn=Riya&am=775.50&cu=INR");
  });

  it("trims the UPI ID and payee name", () => {
    expect(
      buildUpiUri({
        upiId: "  karan@upi  ",
        payeeName: " Karan ",
        amountCents: 100,
        currency: "INR",
      })
    ).toBe("upi://pay?pa=karan%40upi&pn=Karan&am=1.00&cu=INR");
  });

  it("returns null for an empty UPI ID", () => {
    expect(
      buildUpiUri({
        upiId: "   ",
        payeeName: "Aman",
        amountCents: 100,
        currency: "INR",
      })
    ).toBeNull();
  });

  it("returns null for non-INR currencies", () => {
    expect(
      buildUpiUri({
        upiId: "aman@upi",
        payeeName: "Aman",
        amountCents: 100,
        currency: "USD",
      })
    ).toBeNull();
  });

  it("returns null for invalid amounts", () => {
    for (const amountCents of [0, -100, 12.5, Number.NaN]) {
      expect(
        buildUpiUri({
          upiId: "aman@upi",
          payeeName: "Aman",
          amountCents,
          currency: "INR",
        })
      ).toBeNull();
    }
  });
});

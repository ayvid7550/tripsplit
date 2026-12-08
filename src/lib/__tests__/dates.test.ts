import { describe, expect, it } from "vitest";
import {
  defaultExpenseDate,
  endOfDayIST,
  isoDateInTimeZone,
  isValidDateInput,
  startOfDayIST,
} from "../dates";

describe("date helpers (Asia/Kolkata)", () => {
  it("maps a 02:00 IST instant to the correct calendar day", () => {
    expect(isoDateInTimeZone("2026-12-08T02:00:00+05:30")).toBe("2026-12-08");
    expect(isoDateInTimeZone("2026-12-07T20:30:00Z")).toBe("2026-12-08");
  });

  it("does not shift late-evening IST timestamps", () => {
    expect(isoDateInTimeZone("2026-12-08T23:30:00+05:30")).toBe("2026-12-08");
  });

  it("converts date inputs to IST day boundaries", () => {
    expect(startOfDayIST("2026-12-08")).toBe("2026-12-07T18:30:00.000Z");
    expect(endOfDayIST("2026-12-08")).toBe("2026-12-08T18:29:59.000Z");
  });

  it("validates real YYYY-MM-DD inputs", () => {
    expect(isValidDateInput("2026-12-08")).toBe(true);
    expect(isValidDateInput("2026-02-30")).toBe(false);
    expect(isValidDateInput("08/12/2026")).toBe(false);
  });

  it("defaults a new expense to today when the trip has already started", () => {
    expect(
      defaultExpenseDate("2026-12-01", "2026-12-08T02:00:00+05:30")
    ).toBe("2026-12-08");
  });

  it("defaults a new expense to the trip start for a future trip", () => {
    expect(
      defaultExpenseDate("2026-12-20", "2026-12-08T02:00:00+05:30")
    ).toBe("2026-12-20");
  });
});

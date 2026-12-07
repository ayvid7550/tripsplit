import { describe, it, expect } from "vitest";
import {
  expenseFieldEquals,
  mergeExpenseEdit,
  type ExpenseEditSnapshot,
} from "../expenseMerge";

function snap(
  overrides: Partial<ExpenseEditSnapshot> = {}
): ExpenseEditSnapshot {
  return {
    title: "Dinner",
    amountCents: 10000,
    category: "food",
    date: "2026-12-01",
    paidByMemberId: "m1",
    splitType: "equal",
    exactAmounts: {},
    explicitIncludeIds: [],
    explicitExcludeIds: [],
    isFixedCost: false,
    ...overrides,
  };
}

describe("mergeExpenseEdit", () => {
  it("merges edits to different fields", () => {
    const base = snap();
    const titleEdit = snap({ title: "Dinner A" });
    const amountEdit = snap({ amountCents: 12000 });

    expect(mergeExpenseEdit(base, titleEdit, amountEdit)).toEqual({
      patch: { title: "Dinner A" },
      conflicts: [],
    });
    expect(mergeExpenseEdit(base, amountEdit, titleEdit)).toEqual({
      patch: { amountCents: 12000 },
      conflicts: [],
    });
  });

  it("reports a conflict when both changed the same field differently", () => {
    const base = snap();
    expect(
      mergeExpenseEdit(
        base,
        snap({ title: "Dinner A" }),
        snap({ title: "Dinner B" })
      )
    ).toEqual({ patch: {}, conflicts: ["title"] });
  });

  it("does not conflict when both made the same change", () => {
    const base = snap();
    expect(
      mergeExpenseEdit(
        base,
        snap({ title: "Dinner A" }),
        snap({ title: "Dinner A" })
      )
    ).toEqual({ patch: {}, conflicts: [] });
  });

  it("keeps a concurrent change to a field this editor did not touch", () => {
    const base = snap();
    const result = mergeExpenseEdit(
      base,
      snap({ title: "Dinner A" }), // user only edits the title
      snap({ category: "stay" }) // someone else changed the category
    );
    expect(result.patch).toEqual({ title: "Dinner A" });
    expect(result.conflicts).toEqual([]);
  });

  it("treats money/split fields as one atomic group", () => {
    const base = snap();
    const result = mergeExpenseEdit(
      base,
      snap({ amountCents: 12000 }), // user edits the total
      snap({ explicitExcludeIds: ["m3"] }) // someone else edits participants
    );
    expect(result.patch).toEqual({});
    expect(result.conflicts).toEqual(["split"]);
  });

  it("merges a split edit when the other editor changed a different area", () => {
    const base = snap({ amountCents: 10000 });
    const result = mergeExpenseEdit(
      base,
      snap({ amountCents: 12000 }),
      snap({ title: "Renamed" })
    );
    expect(result.patch).toEqual({ amountCents: 12000 });
    expect(result.conflicts).toEqual([]);
  });

  it("compares id lists and exact amounts order-insensitively", () => {
    expect(
      expenseFieldEquals("explicitExcludeIds", ["a", "b"], ["b", "a"])
    ).toBe(true);
    expect(
      expenseFieldEquals(
        "exactAmounts",
        { b: 200, a: 100 },
        { a: 100, b: 200 }
      )
    ).toBe(true);
  });
});

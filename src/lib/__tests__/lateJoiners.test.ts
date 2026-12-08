import { describe, it, expect } from "vitest";
import {
  disallowedIncludeIds,
  isActiveOnDate,
  resolveIncludedMemberIds,
} from "../lateJoiners";
import { makeMember } from "./factories";

describe("isActiveOnDate", () => {
  it("is active when joined before the date and never left", () => {
    expect(
      isActiveOnDate("2026-01-01T09:00:00.000Z", null, "2026-01-03")
    ).toBe(true);
  });

  it("is active on the join date itself", () => {
    expect(
      isActiveOnDate("2026-01-03T09:00:00.000Z", null, "2026-01-03")
    ).toBe(true);
  });

  it("is inactive before the join date", () => {
    expect(
      isActiveOnDate("2026-01-03T09:00:00.000Z", null, "2026-01-02")
    ).toBe(false);
  });

  it("is inactive after the leave date", () => {
    expect(
      isActiveOnDate(
        "2026-01-01T09:00:00.000Z",
        "2026-01-04T18:00:00.000Z",
        "2026-01-05"
      )
    ).toBe(false);
  });

  it("is active on the leave date itself", () => {
    expect(
      isActiveOnDate(
        "2026-01-01T09:00:00.000Z",
        "2026-01-04T18:00:00.000Z",
        "2026-01-04"
      )
    ).toBe(true);
  });
});

describe("resolveIncludedMemberIds", () => {
  const members = [
    makeMember("aman", { joinedAt: "2026-01-01T09:00:00.000Z" }),
    makeMember("riya", { joinedAt: "2026-01-01T09:00:00.000Z" }),
    makeMember("karan", { joinedAt: "2026-01-01T09:00:00.000Z" }),
    makeMember("neha", { joinedAt: "2026-01-04T10:00:00.000Z" }), // joins Day 4
    makeMember("sam", {
      joinedAt: "2026-01-01T09:00:00.000Z",
      leftAt: "2026-01-03T18:00:00.000Z", // leaves end of Day 3
    }),
  ];

  it("auto-includes only members active on the expense date", () => {
    expect(resolveIncludedMemberIds({ members, date: "2026-01-02" })).toEqual([
      "aman",
      "riya",
      "karan",
      "sam",
    ]);
    // Neha (Day 4 joiner) excluded from Day 2 expense
    expect(
      resolveIncludedMemberIds({ members, date: "2026-01-02" })
    ).not.toContain("neha");
  });

  it("includes a late joiner on and after their join date", () => {
    expect(resolveIncludedMemberIds({ members, date: "2026-01-04" })).toContain(
      "neha"
    );
  });

  it("excludes an early leaver after their leave date", () => {
    expect(
      resolveIncludedMemberIds({ members, date: "2026-01-05" })
    ).not.toContain("sam");
    // but includes them on their leave date
    expect(resolveIncludedMemberIds({ members, date: "2026-01-03" })).toContain(
      "sam"
    );
  });

  it("admin explicit include brings a late joiner into an earlier expense", () => {
    const result = resolveIncludedMemberIds({
      members,
      date: "2026-01-02",
      explicitIncludeIds: ["neha"],
    });
    expect(result).toContain("neha");
  });

  it("admin explicit exclude removes an otherwise-active member", () => {
    const result = resolveIncludedMemberIds({
      members,
      date: "2026-01-02",
      explicitExcludeIds: ["aman"],
    });
    expect(result).not.toContain("aman");
  });

  it("explicit exclude wins over explicit include", () => {
    const result = resolveIncludedMemberIds({
      members,
      date: "2026-01-02",
      explicitIncludeIds: ["neha"],
      explicitExcludeIds: ["neha"],
    });
    expect(result).not.toContain("neha");
  });

  it("excludes a member added after the expense was recorded (same day)", () => {
    const sameDay = [
      makeMember("aman", { joinedAt: "2026-01-02T08:00:00.000Z" }),
      makeMember("neha", { joinedAt: "2026-01-02T15:00:00.000Z" }),
    ];
    const result = resolveIncludedMemberIds({
      members: sameDay,
      date: "2026-01-02",
      expenseCreatedAt: "2026-01-02T10:00:00.000Z",
    });
    expect(result).toEqual(["aman"]);
  });

  it("includes a member who joined before the expense was recorded (same day)", () => {
    const sameDay = [
      makeMember("aman", { joinedAt: "2026-01-02T08:00:00.000Z" }),
      makeMember("neha", { joinedAt: "2026-01-02T11:00:00.000Z" }),
    ];
    const result = resolveIncludedMemberIds({
      members: sameDay,
      date: "2026-01-02",
      expenseCreatedAt: "2026-01-02T12:00:00.000Z",
    });
    expect(result).toEqual(["aman", "neha"]);
  });

  it("explicit include overrides the recorded-after rule", () => {
    const sameDay = [
      makeMember("aman", { joinedAt: "2026-01-02T08:00:00.000Z" }),
      makeMember("neha", { joinedAt: "2026-01-02T15:00:00.000Z" }),
    ];
    const result = resolveIncludedMemberIds({
      members: sameDay,
      date: "2026-01-02",
      expenseCreatedAt: "2026-01-02T10:00:00.000Z",
      explicitIncludeIds: ["neha"],
    });
    expect(result).toEqual(["aman", "neha"]);
  });

  it("still excludes a backdated expense dated before the member's join", () => {
    const backdated = [
      makeMember("aman", { joinedAt: "2026-01-01T08:00:00.000Z" }),
      makeMember("neha", { joinedAt: "2026-01-04T10:00:00.000Z" }),
    ];
    const result = resolveIncludedMemberIds({
      members: backdated,
      date: "2026-01-02",
      // Recorded long after Neha joined, but the expense date predates her join.
      expenseCreatedAt: "2026-01-06T10:00:00.000Z",
    });
    expect(result).toEqual(["aman"]);
  });

  it("uses the IST calendar date for a 02:00 IST join", () => {
    const members = [
      makeMember("aman", { joinedAt: "2026-01-01T08:00:00.000Z" }),
      // 2026-01-03 02:00 IST == 2026-01-02 20:30 UTC
      makeMember("neha", { joinedAt: "2026-01-02T20:30:00.000Z" }),
    ];
    expect(
      resolveIncludedMemberIds({ members, date: "2026-01-02" })
    ).toEqual(["aman"]);
    expect(
      resolveIncludedMemberIds({ members, date: "2026-01-03" })
    ).toEqual(["aman", "neha"]);
  });

  it("uses the IST calendar date for a 02:00 IST leave", () => {
    const members = [
      makeMember("aman", { joinedAt: "2026-01-01T08:00:00.000Z" }),
      makeMember("neha", {
        joinedAt: "2026-01-01T08:00:00.000Z",
        leftAt: "2026-01-02T20:30:00.000Z", // 2026-01-03 02:00 IST
      }),
    ];
    expect(
      resolveIncludedMemberIds({ members, date: "2026-01-03" })
    ).toEqual(["aman", "neha"]);
    expect(
      resolveIncludedMemberIds({ members, date: "2026-01-04" })
    ).toEqual(["aman"]);
    expect(
      resolveIncludedMemberIds({ members, date: "2026-01-02" })
    ).toEqual(["aman", "neha"]);
  });

  it("lets fixed costs include later-added members whose join date is on/before the expense date", () => {
    const members = [
      makeMember("aman", { joinedAt: "2026-01-01T08:00:00.000Z" }),
      makeMember("neha", { joinedAt: "2026-01-03T10:00:00.000Z" }),
    ];
    const options = {
      members,
      date: "2026-01-04",
      expenseCreatedAt: "2026-01-02T10:00:00.000Z",
    };
    // Neha joined on an earlier day than the expense, so she is included for a
    // future-dated expense even though the row was recorded before she joined.
    expect(resolveIncludedMemberIds(options)).toEqual(["aman", "neha"]);
    expect(resolveIncludedMemberIds({ ...options, isFixedCost: true })).toEqual([
      "aman",
      "neha",
    ]);
  });

  it("fixed costs still respect the expense date and explicit exclusions", () => {
    const members = [
      makeMember("aman", { joinedAt: "2026-01-01T08:00:00.000Z" }),
      makeMember("neha", { joinedAt: "2026-01-05T10:00:00.000Z" }),
    ];
    expect(
      resolveIncludedMemberIds({
        members,
        date: "2026-01-04",
        expenseCreatedAt: "2026-01-02T10:00:00.000Z",
        isFixedCost: true,
      })
    ).toEqual(["aman"]);
    expect(
      resolveIncludedMemberIds({
        members,
        date: "2026-01-04",
        expenseCreatedAt: "2026-01-02T10:00:00.000Z",
        isFixedCost: true,
        explicitExcludeIds: ["aman"],
      })
    ).toEqual([]);
  });

  it("excludes a same-day joiner who joined after a regular expense was recorded", () => {
    const members = [
      makeMember("aman", { joinedAt: "2026-01-01T08:00:00.000Z" }),
      makeMember("neha", { joinedAt: "2026-01-02T15:00:00.000Z" }),
    ];
    expect(
      resolveIncludedMemberIds({
        members,
        date: "2026-01-02",
        expenseCreatedAt: "2026-01-02T10:00:00.000Z",
      })
    ).toEqual(["aman"]);
  });

  it("includes a same-day joiner for a fixed cost recorded before they joined", () => {
    const members = [
      makeMember("aman", { joinedAt: "2026-01-01T08:00:00.000Z" }),
      makeMember("neha", { joinedAt: "2026-01-02T15:00:00.000Z" }),
    ];
    expect(
      resolveIncludedMemberIds({
        members,
        date: "2026-01-02",
        expenseCreatedAt: "2026-01-02T10:00:00.000Z",
        isFixedCost: true,
      })
    ).toEqual(["aman", "neha"]);
  });
});

describe("disallowedIncludeIds", () => {
  const members = [
    makeMember("aman", { joinedAt: "2026-01-01T09:00:00.000Z" }),
    makeMember("riya", { joinedAt: "2026-01-01T09:00:00.000Z" }),
    makeMember("neha", { joinedAt: "2026-01-04T10:00:00.000Z" }), // joins Day 4
    makeMember("sam", {
      joinedAt: "2026-01-01T09:00:00.000Z",
      leftAt: "2026-01-03T18:00:00.000Z", // leaves Day 3
    }),
  ];

  it("allows excluding active members (the common partial split)", () => {
    expect(
      disallowedIncludeIds({
        members,
        date: "2026-01-02",
        includeIds: [], // everyone else was explicitly excluded
      })
    ).toEqual([]);
  });

  it("does not flag including people the automatic rule already includes", () => {
    expect(
      disallowedIncludeIds({
        members,
        date: "2026-01-02",
        includeIds: ["aman", "riya"],
      })
    ).toEqual([]);
  });

  it("flags force-including a late joiner in an earlier expense", () => {
    expect(
      disallowedIncludeIds({
        members,
        date: "2026-01-02",
        includeIds: ["neha"],
      })
    ).toEqual(["neha"]);
  });

  it("flags force-including an early leaver after they left", () => {
    expect(
      disallowedIncludeIds({
        members,
        date: "2026-01-05",
        includeIds: ["sam"],
      })
    ).toEqual(["sam"]);
  });

  it("allows preserving an existing admin include while a member edits", () => {
    expect(
      disallowedIncludeIds({
        members,
        date: "2026-01-02",
        includeIds: ["neha"],
        allowedExistingIds: ["neha"],
      })
    ).toEqual([]);
  });

  it("still flags adding a different late joiner than the existing one", () => {
    expect(
      disallowedIncludeIds({
        members,
        date: "2026-01-02",
        includeIds: ["neha", "sam"],
        allowedExistingIds: ["sam"],
      })
    ).toEqual(["neha"]);
  });
});

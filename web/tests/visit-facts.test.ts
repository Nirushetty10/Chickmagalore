import { describe, expect, it } from "vitest";
import { visitFacts } from "@/lib/visit-facts";

describe("visit facts", () => {
  it("shows nothing for unknown values", () => {
    expect(visitFacts({ openingTime: null, closedDays: [], bestMonths: [], familyFriendly: null })).toEqual([]);
  });
  it("formats recorded values, including a recorded no", () => {
    expect(visitFacts({ openingTime: "06:00", closingTime: "18:00", bestMonths: [10, 11], familyFriendly: false })).toEqual([
      ["Hours", "06:00 to 18:00"], ["Best months", "Oct, Nov"], ["Family friendly", "No"],
    ]);
  });
});

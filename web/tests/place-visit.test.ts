import { describe, expect, it } from "vitest";
import { placeFormSchema, placePayload } from "@/schemas/admin";

const base = { destinationId: "3f1e1f0a-0000-4000-8000-000000000000", slug: "a-hill", name: "A Hill", overview: "", area: "", featured: false, imageUrl: "", imageAlt: "", visitMinutes: "", tags: [], accessNote: "", excludeFromPlanner: false, latitude: "", longitude: "", sourceNote: "", lastVerifiedAt: "", status: "DRAFT" as const };

describe("place visit details", () => {
  it("sends unknown values as null, never a guess", () => {
    const body = placePayload({ ...base, openingTime: "", effort: "", familyFriendly: "", bestMonths: [] });
    expect(body).toMatchObject({ openingTime: null, effort: null, familyFriendly: null, bestMonths: [] });
  });
  it("converts months and the family choice", () => {
    expect(placePayload({ ...base, bestMonths: ["10", "2"], familyFriendly: "NO" })).toMatchObject({ bestMonths: [2, 10], familyFriendly: false });
  });
  it("rejects a closing time before the opening time", () => {
    const r = placeFormSchema.safeParse({ ...base, openingTime: "17:00", closingTime: "09:00" });
    expect(r.success ? [] : r.error.issues.map((i) => i.path.join("."))).toContain("closingTime");
  });
});

describe("publishing a place", () => {
  it("needs coordinates", () => {
    const r = placeFormSchema.safeParse({ ...base, overview: "Text", status: "PUBLISHED" });
    expect(r.success ? [] : r.error.issues.map((i) => i.path.join("."))).toContain("latitude");
  });
});

import { describe, it, expect } from "vitest";
import { guideFormSchema, guidePayload, placeFormSchema, placePayload, type GuideFormValues, type PlaceFormValues } from "@/schemas/admin";

const UUID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const place: PlaceFormValues = { destinationId: UUID, slug: "mullayanagiri", name: "Mullayanagiri", overview: "", area: "", featured: false, imageUrl: "", imageAlt: "", visitMinutes: "", tags: [], accessNote: "", excludeFromPlanner: false, latitude: "", longitude: "", sourceNote: "", lastVerifiedAt: "", status: "DRAFT" };
const guide: GuideFormValues = { slug: "three-days", title: "T", summary: "S", body: "", heroImageUrl: "", heroImageAlt: "", authorId: UUID, seoTitle: "", seoDescription: "", status: "DRAFT" };
const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) => r.error?.issues.map((i) => i.message) ?? [];

describe("placeFormSchema", () => {
  it("accepts a minimal draft", () => {
    expect(placeFormSchema.safeParse(place).success).toBe(true);
  });
  it("rejects bad slugs", () => {
    for (const slug of ["Has Space", "UPPER", "double--hyphen", "-lead"]) expect(placeFormSchema.safeParse({ ...place, slug }).success).toBe(false);
  });
  it("requires an overview to publish", () => {
    expect(messages(placeFormSchema.safeParse({ ...place, status: "PUBLISHED" }))).toContain("Add an overview before publishing");
    expect(placeFormSchema.safeParse({ ...place, status: "PUBLISHED", overview: "Text", latitude: "13.4", longitude: "75.7" }).success).toBe(true);
  });
  it("requires coordinates as a valid pair", () => {
    expect(placeFormSchema.safeParse({ ...place, latitude: "13.4" }).success).toBe(false);
    expect(placeFormSchema.safeParse({ ...place, latitude: "95", longitude: "75" }).success).toBe(false);
    expect(placeFormSchema.safeParse({ ...place, latitude: "abc", longitude: "75" }).success).toBe(false);
    expect(placeFormSchema.safeParse({ ...place, latitude: "13.4", longitude: "75.7" }).success).toBe(true);
  });
});

describe("planner fields", () => {
  it("validates visit minutes and tags", () => {
    expect(placeFormSchema.safeParse({ ...place, visitMinutes: "10" }).success).toBe(false);
    expect(placeFormSchema.safeParse({ ...place, visitMinutes: "90" }).success).toBe(true);
    expect(placeFormSchema.safeParse({ ...place, tags: ["gambling"] as never }).success).toBe(false);
    expect(placeFormSchema.safeParse({ ...place, tags: ["nature", "waterfalls"] }).success).toBe(true);
  });
  it("sends numbers, tags and the exclusion flag", () => {
    expect(placePayload({ ...place, visitMinutes: "90", tags: ["nature"], accessNote: " Permit ", excludeFromPlanner: true })).toMatchObject({ visitMinutes: 90, tags: ["nature"], accessNote: "Permit", excludeFromPlanner: true });
    expect(placePayload(place)).toMatchObject({ visitMinutes: null, tags: [], accessNote: null, excludeFromPlanner: false });
  });
});

describe("image and featured fields", () => {
  it("needs an https image URL and alt text", () => {
    expect(placeFormSchema.safeParse({ ...place, imageUrl: "http://x.com/a.jpg", imageAlt: "A hill" }).success).toBe(false);
    expect(placeFormSchema.safeParse({ ...place, imageUrl: "https://x.com/a.jpg" }).success).toBe(false);
    expect(placeFormSchema.safeParse({ ...place, imageUrl: "https://x.com/a.jpg", imageAlt: "A hill" }).success).toBe(true);
  });
  it("sends the flag and nulls blanks", () => {
    expect(placePayload({ ...place, featured: true, imageUrl: "https://x.com/a.jpg", imageAlt: " Hill " })).toMatchObject({ featured: true, imageUrl: "https://x.com/a.jpg", imageAlt: "Hill" });
    expect(placePayload(place)).toMatchObject({ featured: false, imageUrl: null, imageAlt: null });
  });
});

describe("placePayload", () => {
  it("turns blanks into null and numbers into numbers", () => {
    const p = placePayload({ ...place, name: "  X ", latitude: "13.4", longitude: "75.7", lastVerifiedAt: "2026-10-01", overview: "  " });
    expect(p).toMatchObject({ name: "X", overview: null, area: null, latitude: 13.4, longitude: 75.7, lastVerifiedAt: "2026-10-01T00:00:00.000Z" });
  });
});

describe("guideFormSchema", () => {
  it("requires body to publish", () => {
    expect(guideFormSchema.safeParse({ ...guide, status: "PUBLISHED" }).success).toBe(false);
    expect(guideFormSchema.safeParse({ ...guide, status: "PUBLISHED", body: "Hi" }).success).toBe(true);
  });
  it("requires https URL and alt text for a hero image", () => {
    expect(guideFormSchema.safeParse({ ...guide, heroImageUrl: "ftp://x" }).success).toBe(false);
    expect(messages(guideFormSchema.safeParse({ ...guide, heroImageUrl: "https://x.com/a.jpg" }))).toContain("Alt text is required with an image");
    expect(guideFormSchema.safeParse({ ...guide, heroImageUrl: "https://x.com/a.jpg", heroImageAlt: "A hill" }).success).toBe(true);
  });
  it("enforces SEO length limits and nulls blanks in the payload", () => {
    expect(guideFormSchema.safeParse({ ...guide, seoTitle: "x".repeat(71) }).success).toBe(false);
    expect(guideFormSchema.safeParse({ ...guide, seoDescription: "x".repeat(161) }).success).toBe(false);
    expect(guidePayload(guide)).toMatchObject({ heroImageUrl: null, seoTitle: null, seoDescription: null });
  });
});

import { z } from "zod";

const slug = z.string().min(2, "Enter a slug").max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and single hyphens only");
const status = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const INTERESTS = ["nature", "waterfalls", "viewpoints", "coffee", "trekking", "relaxation", "photography", "family", "adventure", "temples"] as const;

export const placeFormSchema = z
  .object({
    destinationId: z.string().uuid("Choose a destination"),
    slug,
    name: z.string().trim().min(1, "Enter a name").max(120),
    overview: z.string().max(5000),
    area: z.string().max(120),
    featured: z.boolean(),
    imageUrl: z.string().trim(),
    gallery: z.array(z.string()).max(9).optional(),
    imageAlt: z.string().max(200),
    visitMinutes: z.string(),
    tags: z.array(z.enum(INTERESTS)),
    accessNote: z.string().max(500),
    excludeFromPlanner: z.boolean(),
    openingTime: z.string().optional(),
    closingTime: z.string().optional(),
    closedDays: z.array(z.string()).optional(),
    bestMonths: z.array(z.string()).optional(),
    effort: z.string().optional(),
    familyFriendly: z.string().optional(),
    visitNote: z.string().max(300, "Up to 300 characters").optional(),
    latitude: z.string(),
    longitude: z.string(),
    sourceNote: z.string().max(500),
    lastVerifiedAt: z.string(), // yyyy-mm-dd or ""
    status,
  })
  .superRefine((v, ctx) => {
    if (v.status === "PUBLISHED" && !v.latitude.trim()) ctx.addIssue({ code: "custom", path: ["latitude"], message: "Set the location on the map before publishing" });
    if (v.openingTime && v.closingTime && v.closingTime <= v.openingTime) ctx.addIssue({ code: "custom", path: ["closingTime"], message: "Closing time must be after opening time" });
    const lat = v.latitude.trim();
    const lng = v.longitude.trim();
    if ((lat === "") !== (lng === "")) ctx.addIssue({ code: "custom", path: ["latitude"], message: "Enter both latitude and longitude, or neither" });
    if (lat !== "" && !(Number.isFinite(Number(lat)) && Math.abs(Number(lat)) <= 90)) ctx.addIssue({ code: "custom", path: ["latitude"], message: "Latitude must be between -90 and 90" });
    if (lng !== "" && !(Number.isFinite(Number(lng)) && Math.abs(Number(lng)) <= 180)) ctx.addIssue({ code: "custom", path: ["longitude"], message: "Longitude must be between -180 and 180" });
    if (v.imageUrl && !/^(https:\/\/|\/images\/[\w\-/]+\.(jpe?g|png|webp)$)/i.test(v.imageUrl)) ctx.addIssue({ code: "custom", path: ["imageUrl"], message: "Enter an https:// URL or an /images/ path" });
    if (v.imageUrl && v.imageAlt.trim() === "") ctx.addIssue({ code: "custom", path: ["imageAlt"], message: "Alt text is required with an image" });
    const vm = v.visitMinutes.trim();
    if (vm !== "" && !(/^\d+$/.test(vm) && Number(vm) >= 15 && Number(vm) <= 720)) ctx.addIssue({ code: "custom", path: ["visitMinutes"], message: "Enter minutes from 15 to 720" });
    if (v.status === "PUBLISHED" && v.overview.trim() === "") ctx.addIssue({ code: "custom", path: ["overview"], message: "Add an overview before publishing" });
  });
export type PlaceFormValues = z.infer<typeof placeFormSchema>;

const nn = (s: string) => (s.trim() === "" ? null : s.trim());

export const placePayload = (v: PlaceFormValues) => ({
  destinationId: v.destinationId,
  slug: v.slug,
  name: v.name.trim(),
  overview: nn(v.overview),
  area: nn(v.area),
  featured: v.featured,
  imageUrl: nn(v.imageUrl),
  ...(v.gallery && { gallery: v.gallery }),
  imageAlt: nn(v.imageAlt),
  visitMinutes: nn(v.visitMinutes) === null ? null : Number(v.visitMinutes),
  tags: v.tags,
  accessNote: nn(v.accessNote),
  excludeFromPlanner: v.excludeFromPlanner,
  // Sent only when the form holds the field, so clearing it stores "unknown" (null).
  ...(v.openingTime !== undefined && { openingTime: v.openingTime || null }),
  ...(v.closingTime !== undefined && { closingTime: v.closingTime || null }),
  ...(v.closedDays && { closedDays: v.closedDays }),
  ...(v.bestMonths && { bestMonths: v.bestMonths.map(Number).sort((a, b) => a - b) }),
  ...(v.effort !== undefined && { effort: v.effort || null }),
  ...(v.familyFriendly !== undefined && { familyFriendly: v.familyFriendly ? v.familyFriendly === "YES" : null }),
  ...(v.visitNote !== undefined && { visitNote: v.visitNote.trim() || null }),
  latitude: nn(v.latitude) === null ? null : Number(v.latitude),
  longitude: nn(v.longitude) === null ? null : Number(v.longitude),
  sourceNote: nn(v.sourceNote),
  lastVerifiedAt: v.lastVerifiedAt ? `${v.lastVerifiedAt}T00:00:00.000Z` : null,
  status: v.status,
});

export const guideFormSchema = z
  .object({
    slug,
    title: z.string().trim().min(1, "Enter a title").max(150),
    summary: z.string().trim().min(1, "Enter a summary").max(500),
    body: z.string().max(100000),
    heroImageUrl: z.string().trim(),
    heroImageAlt: z.string().max(200),
    authorId: z.string().uuid("Choose an author"),
    seoTitle: z.string().max(70, "Keep it under 70 characters"),
    seoDescription: z.string().max(160, "Keep it under 160 characters"),
    status,
  })
  .superRefine((v, ctx) => {
    if (v.heroImageUrl && !/^https?:\/\//.test(v.heroImageUrl)) ctx.addIssue({ code: "custom", path: ["heroImageUrl"], message: "Enter a full https:// URL" });
    if (v.heroImageUrl && v.heroImageAlt.trim() === "") ctx.addIssue({ code: "custom", path: ["heroImageAlt"], message: "Alt text is required with an image" });
    if (v.status === "PUBLISHED" && v.body.trim() === "") ctx.addIssue({ code: "custom", path: ["body"], message: "Add body content before publishing" });
  });
export type GuideFormValues = z.infer<typeof guideFormSchema>;

export const guidePayload = (v: GuideFormValues) => ({
  slug: v.slug,
  title: v.title.trim(),
  summary: v.summary.trim(),
  body: v.body,
  heroImageUrl: nn(v.heroImageUrl),
  heroImageAlt: nn(v.heroImageAlt),
  authorId: v.authorId,
  seoTitle: nn(v.seoTitle),
  seoDescription: nn(v.seoDescription),
  status: v.status,
});

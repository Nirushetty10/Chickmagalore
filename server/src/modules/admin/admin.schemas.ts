import { z } from "zod";
import { AppError } from "../../utils/AppError.js";

export const slug = z
  .string()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens");

const status = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
const isoDate = z.string().datetime({ offset: true });

/** Controlled vocabulary shared with the trip planner. */
export const INTERESTS = ["nature", "waterfalls", "viewpoints", "coffee", "trekking", "relaxation", "photography", "family", "adventure", "temples"] as const;

/** An https URL, or a file under web/public/images. */
const imagePath = z.string().max(500).refine((v) => /^\/images\/[\w\-/]+\.(jpe?g|png|webp)$/i.test(v) || (v.startsWith("https://") && z.string().url().safeParse(v).success), "Use an https:// URL or an /images/ path");

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");

export const placeBase = z
  .object({
    destinationId: z.string().uuid(),
    slug,
    name: z.string().trim().min(1).max(120),
    overview: z.string().trim().max(5000).nullable().default(null),
    area: z.string().trim().max(120).nullable().default(null),
    featured: z.boolean().default(false),
    imageUrl: imagePath.nullable().default(null),
    gallery: z.array(imagePath).max(9).default([]),
    imageAlt: z.string().trim().max(200).nullable().default(null),
    visitMinutes: z.number().int().min(15).max(720).nullable().default(null),
    tags: z.array(z.enum(INTERESTS)).max(INTERESTS.length).default([]),
    accessNote: z.string().trim().max(500).nullable().default(null),
    openingTime: clock.nullable().default(null),
    closingTime: clock.nullable().default(null),
    closedDays: z.array(z.enum(["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"])).max(7).default([]),
    bestMonths: z.array(z.number().int().min(1).max(12)).max(12).default([]),
    effort: z.enum(["EASY", "MODERATE", "HARD"]).nullable().default(null),
    familyFriendly: z.boolean().nullable().default(null),
    visitNote: z.string().trim().max(300).nullable().default(null),
    excludeFromPlanner: z.boolean().default(false),
    latitude: z.number().min(-90).max(90).nullable().default(null),
    longitude: z.number().min(-180).max(180).nullable().default(null),
    sourceNote: z.string().trim().max(500).nullable().default(null),
    lastVerifiedAt: isoDate.nullable().default(null),
    status: status.default("DRAFT"),
  })
  .strict();
export const placeCreate = placeBase;
export const placePatch = placeBase.partial().strict();
export type PlaceInput = z.infer<typeof placeBase>;

export const guideBase = z
  .object({
    slug,
    title: z.string().trim().min(1).max(150),
    summary: z.string().trim().min(1).max(500),
    body: z.string().max(100_000).default(""),
    heroImageUrl: z.string().url().max(500).nullable().default(null),
    heroImageAlt: z.string().trim().max(200).nullable().default(null),
    authorId: z.string().uuid(),
    seoTitle: z.string().trim().max(70).nullable().default(null),
    seoDescription: z.string().trim().max(160).nullable().default(null),
    status: status.default("DRAFT"),
    publishedAt: isoDate.nullable().default(null),
  })
  .strict();
export const guideCreate = guideBase;
export const guidePatch = guideBase.partial().strict();
export type GuideInput = z.infer<typeof guideBase>;

export const authorCreate = z.object({ name: z.string().trim().min(1).max(100), bio: z.string().trim().max(1000).nullable().default(null) }).strict();

export const adminListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  status: status.optional(),
});

export const idParam = z.string().uuid();

const empty = (v: string | null | undefined) => !v || v.trim() === "";

/** Business rules applied to the full (merged) record, for both create and update. */
export function assertPlaceValid(p: Pick<PlaceInput, "status" | "overview" | "latitude" | "longitude" | "imageUrl" | "imageAlt"> & { openingTime?: string | null; closingTime?: string | null }) {
  if (p.openingTime && p.closingTime && p.closingTime <= p.openingTime) throw AppError.badRequest("Closing time must be after opening time");
  if (p.imageUrl && empty(p.imageAlt)) throw AppError.badRequest("Image alt text is required when an image is set");
  if ((p.latitude === null) !== (p.longitude === null)) {
    throw AppError.badRequest("Latitude and longitude must be provided together");
  }
  if (p.status === "PUBLISHED" && p.latitude === null) throw AppError.badRequest("A place needs map coordinates before it can be published");
  if (p.status === "PUBLISHED" && empty(p.overview)) {
    throw AppError.badRequest("A place needs an overview before it can be published");
  }
}

export function assertGuideValid(g: Pick<GuideInput, "status" | "body" | "heroImageUrl" | "heroImageAlt">) {
  if (g.heroImageUrl && empty(g.heroImageAlt)) {
    throw AppError.badRequest("Hero image alt text is required when a hero image is set");
  }
  if (g.status === "PUBLISHED" && empty(g.body)) {
    throw AppError.badRequest("A guide needs body content before it can be published");
  }
}

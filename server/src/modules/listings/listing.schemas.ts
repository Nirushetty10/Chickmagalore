import { z } from "zod";
import { AppError } from "../../utils/AppError.js";

const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s\-().]/g, ""))
  .refine((v) => /^\+?\d{8,15}$/.test(v), "Enter a valid phone number with country code");

export const businessCreate = z
  .object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(3000).nullable().default(null),
    phone: phone.nullable().default(null),
    whatsappPhone: phone.nullable().default(null),
  })
  .strict();
export const businessPatch = businessCreate.partial().strict();

/** An https URL, or an uploaded file under /images/. */
const imagePath = z.string().max(500).refine((v) => /^\/images\/[\w\-/]+\.(jpe?g|png|webp)$/i.test(v) || (v.startsWith("https://") && z.string().url().safeParse(v).success), "Use an https:// URL or an uploaded image");

export const listingBase = z
  .object({
    categoryId: z.string().uuid(),
    destinationId: z.string().uuid().nullable().default(null),
    servedDistricts: z.array(z.string().regex(/^[a-z-]{2,60}$/)).max(31).default([]),
    name: z.string().trim().min(2).max(120),
    subtype: z.string().trim().max(60).nullable().default(null),
    shortDescription: z.string().trim().max(200).nullable().default(null),
    description: z.string().trim().max(5000).nullable().default(null),
    address: z.string().trim().max(300).nullable().default(null),
    area: z.string().trim().max(100).nullable().default(null),
    imageUrl: imagePath.nullable().default(null),
    gallery: z.array(imagePath).max(9).default([]),
    imageAlt: z.string().trim().max(200).nullable().default(null),
    latitude: z.number().min(-90).max(90).nullable().default(null),
    longitude: z.number().min(-180).max(180).nullable().default(null),
    contactPhone: phone.nullable().default(null),
    whatsappPhone: phone.nullable().default(null),
    priceFrom: z.number().nonnegative().max(10_000_000).nullable().default(null),
    priceBasis: z.enum(["PER_NIGHT", "PER_DAY", "PER_KM", "PER_PERSON", "PER_TRIP"]).nullable().default(null),
    capacity: z.number().int().min(1).max(500).nullable().default(null),
  })
  .strict();
export const listingCreate = listingBase;
export const listingPatch = listingBase.partial().strict();
export type ListingInput = z.infer<typeof listingBase>;

export const moderationBody = z
  .object({ decision: z.enum(["APPROVE", "REJECT", "REQUEST_CHANGES", "SUSPEND", "REINSTATE"]), note: z.string().trim().max(1000).optional() })
  .strict();
export const verificationBody = z.object({ verified: z.boolean() }).strict();

export const publicListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  category: z.string().max(60).optional(),
  area: z.string().trim().max(100).optional(),
  district: z.string().max(60).optional(),
  subtype: z.string().trim().max(60).optional(),
  minGuests: z.coerce.number().int().min(1).max(100).optional(),
  maxPrice: z.coerce.number().positive().optional(),
  q: z.string().trim().max(100).optional(),
  verified: z.enum(["true"]).optional(),
  sort: z.enum(["recommended", "newest", "name", "price_asc"]).default("recommended"),
});

export const adminListingQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(["DRAFT", "PENDING_REVIEW", "APPROVED", "REJECTED", "NEEDS_CHANGES", "SUSPENDED", "ARCHIVED"]).optional(),
});

type Checkable = { latitude: unknown; longitude: unknown; priceFrom: unknown; priceBasis: unknown; imageUrl?: string | null; imageAlt?: string | null };
const isNull = (v: unknown) => v === null || v === undefined;

/** Cross-field rules on the full record (create and merged update). */
export function assertListingValid(l: Checkable) {
  if (l.imageUrl && !l.imageAlt?.trim()) throw AppError.badRequest("Image alt text is required when an image is set");
  if (isNull(l.latitude) !== isNull(l.longitude)) throw AppError.badRequest("Latitude and longitude must be provided together");
  if (isNull(l.priceFrom) !== isNull(l.priceBasis)) throw AppError.badRequest("Provide both an indicative price and its pricing basis, or neither");
}

/** What must exist before a listing can be sent for review. */
export function assertSubmittable(l: { shortDescription: string | null; description: string | null; area: string | null; contactPhone: string | null; whatsappPhone: string | null }) {
  const missing: string[] = [];
  if (!l.shortDescription?.trim()) missing.push("short description");
  if (!l.description?.trim()) missing.push("description");
  if (!l.area?.trim()) missing.push("area");
  if (!l.contactPhone && !l.whatsappPhone) missing.push("a contact or WhatsApp number");
  if (missing.length) throw AppError.badRequest(`Before submitting, add: ${missing.join(", ")}`, { missing });
}

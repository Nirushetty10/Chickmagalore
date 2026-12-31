import { z } from "zod";
import { INTERESTS } from "../admin/admin.schemas.js";

export const MAX_DAYS = 14;
export const MAX_STOPS_PER_DAY = 12;
export const MAX_TRIPS_PER_USER = 50;

const prefs = {
  days: z.number().int().min(1).max(MAX_DAYS),
  adults: z.number().int().min(1).max(20),
  children: z.number().int().min(0).max(20),
  budget: z.number().positive().max(100_000_000).nullable().default(null),
  travelStyle: z.enum(["BUDGET", "COMFORTABLE", "PREMIUM"]).default("COMFORTABLE"),
  pace: z.enum(["RELAXED", "BALANCED", "PACKED"]).default("BALANCED"),
  interests: z.array(z.enum(INTERESTS)).max(INTERESTS.length).default([]),
  accommodationType: z.string().trim().max(60).nullable().default(null),
  transportPreference: z.enum(["OWN_VEHICLE", "HIRED"]).nullable().default(null),
  startLocation: z.string().trim().max(100).nullable().default(null),
};

export const generateBody = z
  .object({
    ...prefs,
    start: z.object({ name: z.string().trim().min(1).max(100), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).strict().nullable().default(null),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date").nullable().default(null),
    districts: z.array(z.string().regex(/^[a-z-]{2,60}$/)).max(5).default([]),
    placeIds: z.array(z.string().uuid()).max(50).default([]),
  })
  .strict();
export type GenerateBody = z.infer<typeof generateBody>;

const stopShape = {
  kind: z.enum(["PLACE", "STAY", "TRANSPORT", "ACTIVITY"]),
  attractionId: z.string().uuid().optional(),
  listingId: z.string().uuid().optional(),
  note: z.string().trim().max(500).optional(),
};
type StopFields = { kind: "PLACE" | "STAY" | "TRANSPORT" | "ACTIVITY"; attractionId?: string; listingId?: string };
/** A place needs exactly an attractionId; a stay, transport or activity needs exactly a listingId. */
const stopRefOk = (s: StopFields) => (s.kind === "PLACE" ? !!s.attractionId && !s.listingId : !!s.listingId && !s.attractionId);
const STOP_REF_MESSAGE = "A place needs attractionId; a stay, transport or activity needs listingId";

const stop = z.object(stopShape).strict().refine(stopRefOk, STOP_REF_MESSAGE);
export type StopInput = z.infer<typeof stop>;

const point = { lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) };
/** A visitor's own day-by-day order, to be re-timed. Stores nothing. */
export const timelineBody = z
  .object({
    start: z.object(point).strict().nullable().default(null),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date").nullable().default(null),
    days: z.array(z.array(z.string().uuid()).max(MAX_STOPS_PER_DAY)).min(1).max(MAX_DAYS),
  })
  .strict();
export type TimelineBody = z.infer<typeof timelineBody>;

export const suggestBody = z
  .object({
    interests: prefs.interests,
    children: z.number().int().min(0).max(20).default(0),
    pace: prefs.pace,
    days: prefs.days,
    startDate: timelineBody.shape.startDate,
    start: timelineBody.shape.start,
    placeIds: z.array(z.string().uuid()).max(MAX_DAYS * MAX_STOPS_PER_DAY).default([]),
    /** The day being filled: its places in order, and where the previous day ended. */
    day: z.object({ number: z.number().int().min(1).max(MAX_DAYS), stops: z.array(z.string().uuid()).max(MAX_STOPS_PER_DAY), from: z.string().uuid().nullable().default(null) }).strict(),
    districts: z.array(z.string().regex(/^[a-z-]{2,60}$/)).max(5).default([]),
  })
  .strict();
export type SuggestBody = z.infer<typeof suggestBody>;

const startPoint = { startLat: point.lat.nullable().default(null), startLng: point.lng.nullable().default(null) };

export const tripCreate = z
  .object({
    title: z.string().trim().min(1).max(120),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
    ...prefs,
    ...startPoint,
    itinerary: z
      .array(z.object({ dayNumber: z.number().int().min(1).max(MAX_DAYS), stops: z.array(stop).max(MAX_STOPS_PER_DAY) }).strict())
      .max(MAX_DAYS),
  })
  .strict()
  .superRefine((v, ctx) => {
    const nums = v.itinerary.map((d) => d.dayNumber);
    if (new Set(nums).size !== nums.length) ctx.addIssue({ code: "custom", path: ["itinerary"], message: "Duplicate day numbers" });
    if (nums.some((n) => n > v.days)) ctx.addIssue({ code: "custom", path: ["itinerary"], message: "A day is outside the trip length" });
  });
export type TripCreate = z.infer<typeof tripCreate>;

export const tripPatch = z
  .object({
    title: z.string().trim().min(1).max(120),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    ...prefs,
    ...startPoint,
  })
  .partial()
  .strict();

export const stopAdd = z
  .object({ dayNumber: z.number().int().min(1).max(MAX_DAYS), position: z.number().int().min(0).max(MAX_STOPS_PER_DAY).optional(), ...stopShape })
  .strict()
  .refine(stopRefOk, STOP_REF_MESSAGE);
export const stopPatch = z
  .object({ dayNumber: z.number().int().min(1).max(MAX_DAYS).optional(), position: z.number().int().min(0).max(MAX_STOPS_PER_DAY).optional(), note: z.string().trim().max(500).nullable().optional() })
  .strict();

export const shareBody = z.object({ expiresInDays: z.number().int().min(1).max(365).default(90) }).strict();
export const favoriteBody = z.object({ attractionSlug: z.string().min(1).max(100).optional(), listingSlug: z.string().min(1).max(100).optional() }).strict().refine((b) => !!b.attractionSlug !== !!b.listingSlug, "Provide exactly one of attractionSlug or listingSlug");

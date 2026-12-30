import { z } from "zod";

const phone = z.string().trim().refine((v) => v === "" || /^\+?\d{8,15}$/.test(v.replace(/[\s\-().]/g, "")), "Enter a valid number with country code, e.g. +91 98765 43210");
const nn = (s: string) => (s.trim() === "" ? null : s.trim());

export const businessFormSchema = z.object({
  name: z.string().trim().min(2, "Enter your business name").max(120),
  description: z.string().max(3000),
  phone,
  whatsappPhone: phone,
});
export type BusinessFormValues = z.infer<typeof businessFormSchema>;
export const businessPayload = (v: BusinessFormValues) => ({ name: v.name.trim(), description: nn(v.description), phone: nn(v.phone), whatsappPhone: nn(v.whatsappPhone) });

export const PRICE_BASES = [
  ["PER_NIGHT", "per night"],
  ["PER_DAY", "per day"],
  ["PER_KM", "per km"],
  ["PER_PERSON", "per person"],
  ["PER_TRIP", "per trip"],
] as const;

export const listingFormSchema = z
  .object({
    categoryId: z.string().uuid("Choose a category"),
    destinationId: z.string().optional(),
    servedDistricts: z.array(z.string()).optional(),
    name: z.string().trim().min(2, "Enter a name").max(120),
    subtype: z.string().max(60),
    shortDescription: z.string().max(200, "Keep it under 200 characters"),
    description: z.string().max(5000),
    address: z.string().max(300),
    area: z.string().max(100),
    imageUrl: z.string().trim(),
    gallery: z.array(z.string()).max(9).optional(),
    imageAlt: z.string().max(200),
    latitude: z.string(),
    longitude: z.string(),
    contactPhone: phone,
    whatsappPhone: phone,
    priceFrom: z.string(),
    priceBasis: z.string(),
    capacity: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.imageUrl && !/^(https:\/\/|\/images\/)/.test(v.imageUrl)) ctx.addIssue({ code: "custom", path: ["imageUrl"], message: "Enter a full https:// image URL" });
    if (v.imageUrl && v.imageAlt.trim() === "") ctx.addIssue({ code: "custom", path: ["imageAlt"], message: "Describe the image for people using screen readers" });
    const num = (s: string) => (s.trim() === "" ? null : Number(s));
    const lat = num(v.latitude), lng = num(v.longitude), price = num(v.priceFrom), cap = num(v.capacity);
    if ((lat === null) !== (lng === null)) ctx.addIssue({ code: "custom", path: ["latitude"], message: "Enter both latitude and longitude, or neither" });
    if (lat !== null && !(Number.isFinite(lat) && Math.abs(lat) <= 90)) ctx.addIssue({ code: "custom", path: ["latitude"], message: "Latitude must be between -90 and 90" });
    if (lng !== null && !(Number.isFinite(lng) && Math.abs(lng) <= 180)) ctx.addIssue({ code: "custom", path: ["longitude"], message: "Longitude must be between -180 and 180" });
    if (price !== null && !(Number.isFinite(price) && price >= 0)) ctx.addIssue({ code: "custom", path: ["priceFrom"], message: "Enter a valid price" });
    if ((price === null) !== (v.priceBasis === "")) ctx.addIssue({ code: "custom", path: ["priceBasis"], message: "Choose a pricing basis together with a price" });
    if (cap !== null && !(Number.isInteger(cap) && cap >= 1 && cap <= 500)) ctx.addIssue({ code: "custom", path: ["capacity"], message: "Enter a whole number from 1 to 500" });
  });
export type ListingFormValues = z.infer<typeof listingFormSchema>;

export const listingPayload = (v: ListingFormValues) => ({
  categoryId: v.categoryId,
  ...(v.destinationId && { destinationId: v.destinationId }),
  ...(v.servedDistricts && { servedDistricts: v.servedDistricts }),
  name: v.name.trim(),
  subtype: nn(v.subtype),
  shortDescription: nn(v.shortDescription),
  description: nn(v.description),
  address: nn(v.address),
  area: nn(v.area),
  imageUrl: nn(v.imageUrl),
  ...(v.gallery && { gallery: v.gallery }),
  imageAlt: nn(v.imageAlt),
  latitude: nn(v.latitude) === null ? null : Number(v.latitude),
  longitude: nn(v.longitude) === null ? null : Number(v.longitude),
  contactPhone: nn(v.contactPhone),
  whatsappPhone: nn(v.whatsappPhone),
  priceFrom: nn(v.priceFrom) === null ? null : Number(v.priceFrom),
  priceBasis: v.priceBasis === "" ? null : v.priceBasis,
  capacity: nn(v.capacity) === null ? null : Number(v.capacity),
});

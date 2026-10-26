import { z } from "zod";

const phone = z.string().trim().transform((v) => v.replace(/[\s\-().]/g, "")).refine((v) => /^\+?\d{8,15}$/.test(v), "Enter a valid phone number");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date");
const today = () => new Date().toISOString().slice(0, 10);

export const enquiryCreate = z
  .object({
    listingSlug: z.string().min(1).max(100),
    /** Optional: attach this request to one of the signed-in traveler's trips. */
    tripId: z.string().uuid().optional(),
    travelerName: z.string().trim().min(1).max(100),
    travelerEmail: z.string().trim().email().max(254).optional(),
    travelerPhone: phone.optional(),
    startDate: day.optional(),
    endDate: day.optional(),
    travelerCount: z.number().int().min(1).max(100).default(1),
    budget: z.number().positive().max(10_000_000).optional(),
    message: z.string().trim().min(5, "Tell the provider what you need").max(2000),
    consent: z.literal(true, { errorMap: () => ({ message: "Please agree to share your details with the provider" }) }),
    /** Honeypot: real users never see or fill this. */
    website: z.string().max(200).optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (!v.travelerEmail && !v.travelerPhone) ctx.addIssue({ code: "custom", path: ["travelerEmail"], message: "Provide an email or a phone number" });
    if (v.startDate && v.startDate < today()) ctx.addIssue({ code: "custom", path: ["startDate"], message: "Start date cannot be in the past" });
    if (v.endDate && !v.startDate) ctx.addIssue({ code: "custom", path: ["startDate"], message: "Add a start date" });
    if (v.startDate && v.endDate && v.endDate < v.startDate) ctx.addIssue({ code: "custom", path: ["endDate"], message: "End date must be on or after the start date" });
  });
export type EnquiryCreate = z.infer<typeof enquiryCreate>;

export const messageBody = z.object({ body: z.string().trim().min(1).max(2000) }).strict();

export const travelerStatusBody = z.object({ status: z.enum(["ACCEPTED", "DECLINED", "CANCELLED"]) }).strict();
export const providerStatusBody = z.object({ status: z.enum(["CONTACTED", "DECLINED", "COMPLETED"]) }).strict();

export const quoteBody = z
  .object({
    amount: z.number().positive().max(10_000_000),
    basis: z.enum(["PER_NIGHT", "PER_DAY", "PER_KM", "PER_PERSON", "PER_TRIP"]).optional(),
    note: z.string().trim().max(1000).optional(),
    validUntil: z.string().datetime({ offset: true }).optional().refine((v) => !v || new Date(v) > new Date(), "Valid-until must be in the future"),
  })
  .strict();

export const providerEnquiryQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(["NEW", "ASSIGNED", "CONTACTED", "QUOTE_SENT", "ACCEPTED", "DECLINED", "CANCELLED", "COMPLETED"]).optional(),
});

export const listingEventBody = z.object({ type: z.enum(["VIEW", "WHATSAPP_CLICK", "CALL_CLICK"]) }).strict();
export const analyticsQuery = z.object({ days: z.coerce.number().int().min(1).max(365).default(30) });

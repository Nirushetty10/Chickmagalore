import { z } from "zod";

const today = () => new Date().toISOString().slice(0, 10);

export const enquiryFormSchema = z
  .object({
    travelerName: z.string().trim().min(1, "Enter your name").max(100),
    travelerEmail: z.string().trim().refine((v) => v === "" || z.string().email().safeParse(v).success, "Enter a valid email"),
    travelerPhone: z.string().trim().refine((v) => v === "" || /^\+?\d{8,15}$/.test(v.replace(/[\s\-().]/g, "")), "Enter a valid phone number"),
    startDate: z.string(),
    endDate: z.string(),
    travelerCount: z.string().refine((v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 100, "Enter 1 to 100"),
    budget: z.string().refine((v) => v === "" || (Number.isFinite(Number(v)) && Number(v) > 0), "Enter a valid amount"),
    message: z.string().trim().min(5, "Tell the provider what you need").max(2000),
    consent: z.boolean().refine((v) => v, "Please agree to share your details with the provider"),
    website: z.string(), // honeypot
  })
  .superRefine((v, ctx) => {
    if (!v.travelerEmail && !v.travelerPhone) ctx.addIssue({ code: "custom", path: ["travelerEmail"], message: "Provide an email or a phone number" });
    if (v.startDate && v.startDate < today()) ctx.addIssue({ code: "custom", path: ["startDate"], message: "Start date cannot be in the past" });
    if (v.endDate && !v.startDate) ctx.addIssue({ code: "custom", path: ["startDate"], message: "Add a start date" });
    if (v.startDate && v.endDate && v.endDate < v.startDate) ctx.addIssue({ code: "custom", path: ["endDate"], message: "End date must be on or after the start date" });
  });
export type EnquiryFormValues = z.infer<typeof enquiryFormSchema>;

const opt = (s: string) => (s.trim() === "" ? undefined : s.trim());
export const enquiryPayload = (listingSlug: string, v: EnquiryFormValues) => ({
  listingSlug,
  travelerName: v.travelerName.trim(),
  travelerEmail: opt(v.travelerEmail),
  travelerPhone: opt(v.travelerPhone),
  startDate: opt(v.startDate),
  endDate: opt(v.endDate),
  travelerCount: Number(v.travelerCount),
  budget: opt(v.budget) === undefined ? undefined : Number(v.budget),
  message: v.message.trim(),
  consent: true as const,
  website: v.website,
});

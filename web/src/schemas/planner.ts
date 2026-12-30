import { z } from "zod";
import { INTERESTS } from "@/schemas/admin";

export { INTERESTS };

export const plannerFormSchema = z.object({
  days: z.string().refine((v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 14, "Choose 1 to 14 days"),
  adults: z.string().refine((v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 20, "Enter 1 to 20"),
  children: z.string().refine((v) => /^\d+$/.test(v) && Number(v) <= 20, "Enter 0 to 20"),
  budget: z.string().refine((v) => v.trim() === "" || (Number.isFinite(Number(v)) && Number(v) > 0), "Enter a valid amount"),
  travelStyle: z.enum(["BUDGET", "COMFORTABLE", "PREMIUM"]),
  pace: z.enum(["RELAXED", "BALANCED", "PACKED"]),
  interests: z.array(z.enum(INTERESTS)),
  accommodationType: z.string().max(60),
  transportPreference: z.enum(["", "OWN_VEHICLE", "HIRED"]),
  startLocation: z.string().max(100),
  startLat: z.string().optional(),
  startLng: z.string().optional(),
  startDate: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Enter a valid date").optional(),
  districts: z.array(z.string()).max(5).optional(),
});
export type PlannerFormValues = z.infer<typeof plannerFormSchema>;

const nn = (s: string) => (s.trim() === "" ? null : s.trim());

export const plannerPayload = (v: PlannerFormValues) => ({
  days: Number(v.days),
  adults: Number(v.adults),
  children: Number(v.children),
  budget: nn(v.budget) === null ? null : Number(v.budget),
  travelStyle: v.travelStyle,
  pace: v.pace,
  interests: v.interests,
  accommodationType: nn(v.accommodationType),
  transportPreference: v.transportPreference === "" ? null : v.transportPreference,
  startLocation: nn(v.startLocation),
  ...(v.startLocation && v.startLat && v.startLng && { start: { name: v.startLocation, lat: Number(v.startLat), lng: Number(v.startLng) } }),
  ...(v.startDate && { startDate: v.startDate }),
  ...(v.districts?.length && { districts: v.districts }),
});
export type PlannerPayload = ReturnType<typeof plannerPayload>;

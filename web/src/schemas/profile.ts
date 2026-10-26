import { z } from "zod";

export const profileFormSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(100),
  phone: z.string().trim().refine((v) => v === "" || /^\+?\d{8,15}$/.test(v.replace(/[\s\-().]/g, "")), "Enter a valid number with country code, e.g. +91 98765 43210"),
});
export type ProfileFormValues = z.infer<typeof profileFormSchema>;
export const profilePayload = (v: ProfileFormValues) => ({ name: v.name.trim(), phone: v.phone.trim() === "" ? null : v.phone.trim() });

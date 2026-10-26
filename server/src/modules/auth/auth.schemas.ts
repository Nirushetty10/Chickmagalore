import { z } from "zod";

export const registerSchema = z
  .object({
    email: z.string().trim().email().max(254),
    password: z.string().min(10, "Use at least 10 characters").max(128),
    name: z.string().trim().min(1).max(100),
    // Only these two can be self-selected. ADMIN is never assignable via the API.
    accountType: z.enum(["TRAVELER", "PROVIDER"]).default("TRAVELER"),
  })
  .strict();

export const loginSchema = z
  .object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s\-().]/g, ""))
  .refine((v) => /^\+?\d{8,15}$/.test(v), "Enter a valid phone number with country code");

export const profilePatch = z.object({ name: z.string().trim().min(1).max(100), phone: phone.nullable() }).partial().strict();

export const forgotSchema = z.object({ email: z.string().trim().email().max(254) }).strict();
export const resetSchema = z.object({ token: z.string().min(20).max(200), password: z.string().min(10, "Use at least 10 characters").max(128) }).strict();
export const verifySchema = z.object({ token: z.string().min(20).max(200) }).strict();

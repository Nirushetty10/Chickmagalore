import type { ZodTypeAny, z } from "zod";
import { AppError } from "./AppError.js";

/** Parses with a Zod schema or throws a 400 with flattened details. */
export function parse<S extends ZodTypeAny>(schema: S, value: unknown): z.output<S> {
  const r = schema.safeParse(value);
  if (!r.success) throw AppError.badRequest("Validation failed", r.error.flatten());
  return r.data;
}

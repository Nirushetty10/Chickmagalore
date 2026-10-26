import type { RequestHandler } from "express";
import type { ZodSchema } from "zod";
import { AppError } from "../utils/AppError.js";

/** Validates req.body against a Zod schema and replaces it with the parsed value. */
export const validateBody =
  (schema: ZodSchema): RequestHandler =>
  (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) return next(AppError.badRequest("Validation failed", result.error.flatten()));
    req.body = result.data;
    next();
  };

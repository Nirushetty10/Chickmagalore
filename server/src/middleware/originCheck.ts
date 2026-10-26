import type { RequestHandler } from "express";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

const UNSAFE = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const allowedOrigin = new URL(env.FRONTEND_URL).origin;

/**
 * CSRF defence for cookie auth: SameSite=Lax cookies plus rejection of unsafe requests
 * whose Origin header is not the frontend. Browsers always send Origin on cross-origin POSTs.
 * NEEDS_CONFIRMATION: production needs frontend and API on the same site (e.g. app.x.com + api.x.com).
 */
export const originCheck: RequestHandler = (req, _res, next) => {
  if (!UNSAFE.has(req.method)) return next();
  const origin = req.header("origin");
  if (origin && origin !== allowedOrigin) return next(new AppError(403, "BAD_ORIGIN", "Cross-origin request blocked"));
  next();
};

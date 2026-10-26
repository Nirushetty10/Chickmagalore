import type { RequestHandler } from "express";
import type { Role } from "@prisma/client";
import { ACCESS_COOKIE } from "../modules/auth/auth.cookies.js";
import { verifyAccessToken } from "../modules/auth/tokens.js";
import { AppError } from "../utils/AppError.js";

/**
 * Populates req.user from the access cookie when valid. Never rejects on its own.
 * Roles come from the token, so a role change takes effect within the 15-minute access-token lifetime.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const token = req.cookies?.[ACCESS_COOKIE];
  if (typeof token === "string") {
    const claims = await verifyAccessToken(token);
    if (claims) req.user = { id: claims.userId, roles: claims.roles };
  }
  next();
};

export const requireAuth: RequestHandler = (req, _res, next) => next(req.user ? undefined : AppError.unauthorized());

/** Allows the request if the user holds at least one of the given roles. */
export const requireRole =
  (...allowed: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(AppError.unauthorized());
    if (!req.user.roles.some((r) => allowed.includes(r))) return next(AppError.forbidden());
    next();
  };

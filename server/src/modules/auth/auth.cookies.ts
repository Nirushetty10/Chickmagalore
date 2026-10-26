import type { Response } from "express";
import { env } from "../../config/env.js";
import { ACCESS_TTL_SECONDS, REFRESH_TTL_MS } from "./tokens.js";
import type { Session } from "./auth.service.js";

export const ACCESS_COOKIE = "access_token";
export const REFRESH_COOKIE = "refresh_token";
const REFRESH_PATH = "/api/v1/auth";

const base = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.NODE_ENV === "production" || env.NODE_ENV === "staging",
};

export function setSessionCookies(res: Response, s: Session) {
  res.cookie(ACCESS_COOKIE, s.accessToken, { ...base, path: "/", maxAge: ACCESS_TTL_SECONDS * 1000 });
  // The refresh cookie is only ever sent to the auth endpoints.
  res.cookie(REFRESH_COOKIE, s.refreshToken, { ...base, path: REFRESH_PATH, maxAge: REFRESH_TTL_MS });
}

export function clearSessionCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE, { ...base, path: "/" });
  res.clearCookie(REFRESH_COOKIE, { ...base, path: REFRESH_PATH });
}

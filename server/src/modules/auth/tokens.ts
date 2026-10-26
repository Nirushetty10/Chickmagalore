import { createHash, randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import type { Role } from "@prisma/client";
import { env } from "../../config/env.js";

const key = new TextEncoder().encode(env.SESSION_SECRET);

export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** Only hashes of opaque tokens are stored in the database. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const newOpaqueToken = () => randomBytes(32).toString("base64url");

export function signAccessToken(userId: string, roles: Role[]) {
  return new SignJWT({ roles })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
    .sign(key);
}

/** Returns null for any invalid/expired token; never throws. */
export async function verifyAccessToken(token: string): Promise<{ userId: string; roles: Role[] } | null> {
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (!payload.sub || !Array.isArray(payload.roles)) return null;
    return { userId: payload.sub, roles: payload.roles as Role[] };
  } catch {
    return null;
  }
}

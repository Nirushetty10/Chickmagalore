import { randomUUID } from "node:crypto";
import argon2 from "argon2";
import { Prisma, Role } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import { notify } from "../notifications/notifier.js";
import { REFRESH_TTL_MS, hashToken, newOpaqueToken, signAccessToken } from "./tokens.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";

const userSelect = { id: true, email: true, name: true, roles: { select: { role: true } } } as const;
type UserRow = { id: string; email: string; name: string; roles: { role: Role }[] };

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  roles: Role[];
}
export interface Session {
  accessToken: string;
  refreshToken: string;
}

const toPublicUser = (u: UserRow): PublicUser => ({ id: u.id, email: u.email, name: u.name, roles: u.roles.map((r) => r.role) });

let dummyHash: Promise<string> | undefined;
/** Verified against when the email is unknown, so timing does not reveal which emails exist. */
const getDummyHash = () => (dummyHash ??= argon2.hash("not-a-real-password", { type: argon2.argon2id }));

type Db = Pick<typeof prisma, "refreshToken">;

async function issueSession(user: PublicUser, db: Db = prisma, familyId: string = randomUUID()): Promise<Session> {
  const refreshToken = newOpaqueToken();
  await db.refreshToken.create({
    data: { userId: user.id, tokenHash: hashToken(refreshToken), familyId, expiresAt: new Date(Date.now() + REFRESH_TTL_MS) },
  });
  return { accessToken: await signAccessToken(user.id, user.roles), refreshToken };
}

/**
 * NEEDS_CONFIRMATION: PROVIDER accounts also receive TRAVELER so they can save favourites.
 * NEEDS_CONFIRMATION: duplicate email returns 409 (reveals registered emails); alternative is a generic response + email.
 */
export async function register(input: RegisterInput) {
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
  const roles: Role[] = input.accountType === "PROVIDER" ? [Role.TRAVELER, Role.PROVIDER] : [Role.TRAVELER];
  try {
    const row = await prisma.user.create({
      data: { email: input.email.toLowerCase(), name: input.name, passwordHash, roles: { create: roles.map((role) => ({ role })) } },
      select: userSelect,
    });
    const user = toPublicUser(row);
    const session = await issueSession(user);
    // Best effort: a failure to send never fails registration.
    await sendVerification(user.id, user.email).catch((e) => logger.error({ err: e }, "Could not send verification email"));
    return { user, session };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError(409, "EMAIL_TAKEN", "An account with this email already exists");
    }
    throw err;
  }
}

export async function login(input: LoginInput) {
  const row = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() }, select: { ...userSelect, passwordHash: true } });
  const ok = await argon2.verify(row?.passwordHash ?? (await getDummyHash()), input.password);
  if (!row || !ok) throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  const user = toPublicUser(row);
  return { user, session: await issueSession(user) };
}

/** Rotates the refresh token. Presenting an already-used token revokes the whole family. */
export async function refresh(presented: string): Promise<{ user: PublicUser; session: Session }> {
  const outcome = await prisma.$transaction(async (tx) => {
    const row = await tx.refreshToken.findUnique({ where: { tokenHash: hashToken(presented) }, include: { user: { select: userSelect } } });
    if (!row) return { status: "invalid" as const };
    if (row.revokedAt) return { status: "reuse" as const, familyId: row.familyId };
    if (row.expiresAt <= new Date()) return { status: "invalid" as const };
    const claimed = await tx.refreshToken.updateMany({ where: { id: row.id, revokedAt: null }, data: { revokedAt: new Date() } });
    if (claimed.count === 0) return { status: "reuse" as const, familyId: row.familyId };
    const user = toPublicUser(row.user);
    return { status: "ok" as const, user, session: await issueSession(user, tx, row.familyId) };
  });

  if (outcome.status === "reuse") {
    // Done outside the transaction so the revocation is committed.
    await prisma.refreshToken.updateMany({ where: { familyId: outcome.familyId, revokedAt: null }, data: { revokedAt: new Date() } });
  }
  if (outcome.status !== "ok") throw AppError.unauthorized("Session expired. Please sign in again.");
  return { user: outcome.user, session: outcome.session };
}

/** Revokes the whole session family. Safe to call with no/unknown token. */
export async function logout(presented: string | undefined) {
  if (!presented) return;
  const row = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(presented) } });
  if (row) await prisma.refreshToken.updateMany({ where: { familyId: row.familyId, revokedAt: null }, data: { revokedAt: new Date() } });
}

const profileSelect = { ...userSelect, phone: true, createdAt: true, emailVerifiedAt: true } as const;
type ProfileRow = UserRow & { phone: string | null; createdAt: Date; emailVerifiedAt: Date | null };
const toProfile = (u: ProfileRow) => ({ ...toPublicUser(u), phone: u.phone, createdAt: u.createdAt, emailVerifiedAt: u.emailVerifiedAt });

export async function getMe(userId: string) {
  const row = await prisma.user.findUnique({ where: { id: userId }, select: profileSelect });
  if (!row) throw AppError.unauthorized();
  return toProfile(row);
}

/** Only name and phone are editable here; email and roles are never changed through this route. */
export async function updateProfile(userId: string, patch: { name?: string; phone?: string | null }) {
  const row = await prisma.user.update({ where: { id: userId }, data: patch, select: profileSelect });
  return toProfile(row);
}

// ---------- email verification & password reset ----------

const HOUR = 60 * 60 * 1000;
const link = (path: string, token: string) => `${env.FRONTEND_URL}${path}?token=${encodeURIComponent(token)}`;
const INVALID_LINK = () => new AppError(400, "INVALID_TOKEN", "This link is invalid or has expired. Please request a new one.");

/** Replaces any earlier unused link, so only the newest works. */
export async function sendVerification(userId: string, email: string) {
  const token = newOpaqueToken();
  await prisma.$transaction(async (tx) => {
    await tx.verificationToken.updateMany({ where: { userId, consumedAt: null }, data: { consumedAt: new Date() } });
    await tx.verificationToken.create({ data: { userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 24 * HOUR) } });
  });
  await notify({ email, kind: "auth.verify", title: "Verify your email address", body: `Confirm your email to finish setting up your account:\n${link("/verify-email", token)}\nThis link works for 24 hours. If you did not create an account, ignore this message.` });
}

export async function verifyEmail(token: string) {
  await prisma.$transaction(async (tx) => {
    const row = await tx.verificationToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!row || row.consumedAt || row.expiresAt <= new Date()) throw INVALID_LINK();
    const claimed = await tx.verificationToken.updateMany({ where: { id: row.id, consumedAt: null }, data: { consumedAt: new Date() } });
    if (claimed.count === 0) throw INVALID_LINK();
    await tx.user.updateMany({ where: { id: row.userId, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } });
  });
}

export async function resendVerification(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, emailVerifiedAt: true } });
  if (!user) throw AppError.unauthorized();
  if (user.emailVerifiedAt) return { alreadyVerified: true as const };
  await sendVerification(userId, user.email);
  return { alreadyVerified: false as const };
}

/**
 * Always completes the same way whether or not the email belongs to an account, so it cannot be used
 * to discover registered emails. A new request invalidates the previous link.
 */
export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() }, select: { id: true, email: true } });
  if (!user) return;
  const token = newOpaqueToken();
  await prisma.$transaction(async (tx) => {
    await tx.passwordResetToken.updateMany({ where: { userId: user.id, consumedAt: null }, data: { consumedAt: new Date() } });
    await tx.passwordResetToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + HOUR) } });
  });
  await notify({ email: user.email, kind: "auth.reset", title: "Reset your password", body: `Use this link to choose a new password:\n${link("/reset-password", token)}\nIt works once and expires in 1 hour. If you did not ask for this, you can ignore this message; your password has not changed.` });
}

/** One-time use. Signs the account out everywhere by revoking every refresh token. */
export async function resetPassword(token: string, newPassword: string) {
  const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id });
  const userId = await prisma.$transaction(async (tx) => {
    const row = await tx.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!row || row.consumedAt || row.expiresAt <= new Date()) throw INVALID_LINK();
    const claimed = await tx.passwordResetToken.updateMany({ where: { id: row.id, consumedAt: null }, data: { consumedAt: new Date() } });
    if (claimed.count === 0) throw INVALID_LINK();
    await tx.user.update({ where: { id: row.userId }, data: { passwordHash } });
    // Using an emailed link also proves the address is theirs.
    await tx.user.updateMany({ where: { id: row.userId, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } });
    await tx.refreshToken.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    return row.userId;
  });
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (user) await notify({ userId, email: user.email, kind: "auth.password_changed", title: "Your password was changed", body: "Your password was just changed and you were signed out everywhere. If this wasn't you, reset your password again and contact us." });
}

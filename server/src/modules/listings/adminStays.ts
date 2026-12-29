import { randomUUID } from "node:crypto";
import argon2 from "argon2";
import { Role } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { AppError } from "../../utils/AppError.js";
import { parse } from "../../utils/parse.js";
import { notify } from "../notifications/notifier.js";
import { hashToken, newOpaqueToken } from "../auth/tokens.js";
import { assertListingValid, assertSubmittable, listingBase } from "./listing.schemas.js";

/** Stands in until the owner's email is known. `.invalid` can never receive mail. */
const PLACEHOLDER = "@owner.invalid";
const email = z.string().trim().toLowerCase().email().max(200);
const body = listingBase.omit({ categoryId: true }).extend({ roomsAvailable: z.number().int().min(0).max(500).nullable().default(null), ownerEmail: email.nullable().default(null) }).strict();
const slugOf = (name: string) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "stay"}-${randomUUID().slice(0, 6)}`;

/**
 * Links an admin-added stay to its owner and emails a set-password link. Using that link proves the
 * mailbox is theirs, so the link is never returned to the admin.
 */
async function linkOwner(listingId: string, address: string) {
  const listing = await prisma.listing.findUnique({ where: { id: listingId }, select: { name: true, business: { select: { id: true, addedByAdmin: true, owner: { select: { id: true, email: true, emailVerifiedAt: true } } } } } });
  if (!listing?.business.addedByAdmin) throw AppError.notFound("Admin-added stay not found");
  const { business } = listing;
  if (business.owner.emailVerifiedAt) throw new AppError(409, "ALREADY_CLAIMED", "The owner already has access to this stay");

  let user = await prisma.user.findUnique({ where: { email: address }, select: { id: true, emailVerifiedAt: true } });
  if (!user) {
    // No account with this email yet: the holding account takes it over.
    user = await prisma.user.update({ where: { id: business.owner.id }, data: { email: address }, select: { id: true, emailVerifiedAt: true } });
  } else if (user.id !== business.owner.id) {
    const own = await prisma.business.findUnique({ where: { ownerId: user.id }, select: { id: true } });
    if (own) await prisma.listing.update({ where: { id: listingId }, data: { businessId: own.id } });
    else await prisma.business.update({ where: { id: business.id }, data: { ownerId: user.id } });
    for (const role of [Role.TRAVELER, Role.PROVIDER]) {
      if (!(await prisma.userRole.findFirst({ where: { userId: user.id, role } }))) await prisma.userRole.create({ data: { userId: user.id, role } });
    }
  }

  let message = `${listing.name} has been added to your business dashboard. Sign in to manage rooms and price.\n${env.FRONTEND_URL}/login`;
  if (!user.emailVerifiedAt) {
    const token = newOpaqueToken();
    await prisma.passwordResetToken.updateMany({ where: { userId: user.id, consumedAt: null }, data: { consumedAt: new Date() } });
    await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 72 * 3600_000) } });
    message = `${listing.name} is listed on our site. Set a password to manage its rooms and price:\n${env.FRONTEND_URL}/reset-password?token=${encodeURIComponent(token)}\nThe link works once, for 72 hours.`;
  }
  await notify({ email: address, kind: "auth.reset", title: "Manage your stay", body: message });
}

/** Mounted inside the admin router, so only admins reach it. */
export const adminStaysRouter = Router();

adminStaysRouter.get("/stays", asyncHandler(async (_req, res) => {
  const rows = await prisma.listing.findMany({ where: { business: { addedByAdmin: true } }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, name: true, area: true, business: { select: { owner: { select: { email: true, emailVerifiedAt: true } } } } } });
  res.json({ items: rows.map((r) => ({ id: r.id, name: r.name, area: r.area, ownerEmail: r.business.owner.email.endsWith(PLACEHOLDER) ? null : r.business.owner.email, claimed: !!r.business.owner.emailVerifiedAt })) });
}));

/** Admin-added stays are listed at once: the admin is the reviewer. */
adminStaysRouter.post("/stays", asyncHandler(async (req, res) => {
  const { ownerEmail, ...input } = parse(body, req.body);
  assertListingValid(input);
  assertSubmittable(input);
  const category = await prisma.listingCategory.findUniqueOrThrow({ where: { slug: "stays" } });
  const passwordHash = await argon2.hash(newOpaqueToken(), { type: argon2.argon2id });
  const id = await prisma.$transaction(async (tx) => {
    const owner = await tx.user.create({ data: { email: `unclaimed-${randomUUID()}${PLACEHOLDER}`, name: input.name, passwordHash, roles: { create: [{ role: Role.TRAVELER }, { role: Role.PROVIDER }] } } });
    const business = await tx.business.create({ data: { ownerId: owner.id, name: input.name, slug: slugOf(input.name), phone: input.contactPhone, whatsappPhone: input.whatsappPhone, addedByAdmin: true } });
    const listing = await tx.listing.create({ data: { ...input, destinationId: input.destinationId ?? (await tx.destination.findUnique({ where: { slug: "chikmagalur" } }))?.id, categoryId: category.id, businessId: business.id, slug: slugOf(input.name), status: "APPROVED" } });
    return listing.id;
  });
  if (ownerEmail) await linkOwner(id, ownerEmail);
  res.status(201).json({ id });
}));

adminStaysRouter.post("/stays/:id/owner", asyncHandler(async (req, res) => {
  await linkOwner(parse(z.string().uuid(), req.params.id), parse(z.object({ email }).strict(), req.body).email);
  res.json({ sent: true });
}));

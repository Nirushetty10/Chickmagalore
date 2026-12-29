import { Prisma, type ListingStatus } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { createWithUniqueSlug } from "../../utils/slug.js";
import { EDITABLE, nextStatus, providerRules } from "./listing.transitions.js";
import { assertListingValid, assertSubmittable, type ListingInput } from "./listing.schemas.js";

type Tx = Prisma.TransactionClient;
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

/** Resource-level authorization: a listing is only ever looked up through its owner. A foreign id is a 404. */
async function getOwned(tx: Tx, userId: string, id: string) {
  const listing = await tx.listing.findFirst({ where: { id, business: { ownerId: userId } } });
  if (!listing) throw AppError.notFound("Listing not found");
  return listing;
}

const event = (tx: Tx, listingId: string, actorId: string, from: ListingStatus | null, to: ListingStatus, note?: string) =>
  tx.listingModerationEvent.create({ data: { listingId, actorId, fromStatus: from, toStatus: to, note } });

// ---- business ----

export const getBusiness = async (userId: string) => {
  const b = await prisma.business.findUnique({ where: { ownerId: userId } });
  if (!b) throw AppError.notFound("No business profile yet");
  return b;
};

export async function createBusiness(userId: string, input: { name: string; description: string | null; phone: string | null; whatsappPhone: string | null }) {
  try {
    return await createWithUniqueSlug(input.name, (slug) => prisma.business.create({ data: { ...input, slug, ownerId: userId } }));
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError(409, "BUSINESS_EXISTS", "You already have a business profile");
    }
    throw err;
  }
}

export async function updateBusiness(userId: string, patch: Partial<{ name: string; description: string | null; phone: string | null; whatsappPhone: string | null }>) {
  const existing = await getBusiness(userId);
  // The slug is deliberately never changed so shared links keep working.
  return prisma.business.update({ where: { id: existing.id }, data: patch });
}

// ---- listings ----

export async function createListing(userId: string, input: ListingInput) {
  assertListingValid(input);
  const business = await prisma.business.findUnique({ where: { ownerId: userId } });
  if (!business) throw new AppError(409, "BUSINESS_REQUIRED", "Create your business profile before adding a listing");
  try {
    return await createWithUniqueSlug(input.name, (slug) =>
      prisma.$transaction(async (tx) => {
        const listing = await tx.listing.create({ data: { ...input, destinationId: input.destinationId ?? (await tx.destination.findUnique({ where: { slug: "chikmagalur" } }))?.id, slug, businessId: business.id } });
        await event(tx, listing.id, userId, null, "DRAFT", "Created");
        return listing;
      }),
    );
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") throw AppError.badRequest("Unknown category");
    throw err;
  }
}

export async function listMyListings(userId: string) {
  return prisma.listing.findMany({
    where: { business: { ownerId: userId } },
    orderBy: { updatedAt: "desc" },
    select: { id: true, slug: true, name: true, status: true, pausedAt: true, verifiedAt: true, updatedAt: true, priceFrom: true, roomsAvailable: true, category: { select: { slug: true, name: true } } },
  });
}

export async function getMyListing(userId: string, id: string) {
  const listing = await prisma.listing.findFirst({
    where: { id, business: { ownerId: userId } },
    include: { moderationEvents: { orderBy: { createdAt: "desc" }, take: 20 } },
  });
  if (!listing) throw AppError.notFound("Listing not found");
  return listing;
}

/**
 * Editing an APPROVED listing sends it back to review (it leaves the public site until re-approved).
 * NEEDS_CONFIRMATION: alternative is to let small edits (e.g. price) go live immediately.
 */
export async function updateMyListing(userId: string, id: string, patch: Partial<ListingInput>) {
  try {
    return await prisma.$transaction(async (tx) => {
      const current = await getOwned(tx, userId, id);
      if (!EDITABLE.includes(current.status)) throw new AppError(409, "NOT_EDITABLE", `A ${current.status.toLowerCase()} listing cannot be edited`);
      assertListingValid({
        latitude: num(current.latitude), longitude: num(current.longitude), priceFrom: num(current.priceFrom), priceBasis: current.priceBasis, imageUrl: current.imageUrl, imageAlt: current.imageAlt, ...patch,
      });
      // Price changes are the owner's call; only other edits send an approved listing back to review.
      const reopen = current.status === "APPROVED" && Object.entries(patch).some(([k, v]) => k !== "priceFrom" && k !== "priceBasis" && String(current[k as keyof typeof current] ?? "") !== String(v ?? ""));
      const updated = await tx.listing.update({ where: { id }, data: { ...patch, ...(reopen ? { status: "PENDING_REVIEW" as const, pausedAt: null } : {}) } });
      if (reopen) await event(tx, id, userId, "APPROVED", "PENDING_REVIEW", "Edited after approval; re-review required");
      return updated;
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") throw AppError.badRequest("Unknown category");
    throw err;
  }
}

/** Rooms and price apply immediately and never change the review status. */
export function updateAvailability(userId: string, id: string, input: { priceFrom: number | null; roomsAvailable: number | null }) {
  return prisma.$transaction(async (tx) => {
    const current = await getOwned(tx, userId, id);
    if (!EDITABLE.includes(current.status)) throw new AppError(409, "NOT_EDITABLE", `A ${current.status.toLowerCase()} listing cannot be edited`);
    const priceBasis = input.priceFrom === null ? null : (current.priceBasis ?? "PER_NIGHT");
    return tx.listing.update({ where: { id }, data: { ...input, priceBasis } });
  });
}

export function submitListing(userId: string, id: string) {
  return prisma.$transaction(async (tx) => {
    const current = await getOwned(tx, userId, id);
    const to = nextStatus(providerRules.SUBMIT, current.status);
    assertSubmittable(current);
    const updated = await tx.listing.update({ where: { id }, data: { status: to } });
    await event(tx, id, userId, current.status, to, "Submitted for review");
    return updated;
  });
}

export function restoreListing(userId: string, id: string) {
  return prisma.$transaction(async (tx) => {
    const current = await getOwned(tx, userId, id);
    const to = nextStatus(providerRules.RESTORE, current.status);
    const updated = await tx.listing.update({ where: { id }, data: { status: to } });
    await event(tx, id, userId, current.status, to, "Restored from archive");
    return updated;
  });
}

export function archiveListing(userId: string, id: string) {
  return prisma.$transaction(async (tx) => {
    const current = await getOwned(tx, userId, id);
    const to = nextStatus(providerRules.ARCHIVE, current.status);
    const updated = await tx.listing.update({ where: { id }, data: { status: to, pausedAt: null } });
    await event(tx, id, userId, current.status, to, "Archived by provider");
    return updated;
  });
}

/** Pause hides an approved listing without another review; resume shows it again. */
export function setPaused(userId: string, id: string, paused: boolean) {
  return prisma.$transaction(async (tx) => {
    const current = await getOwned(tx, userId, id);
    if (current.status !== "APPROVED") throw new AppError(409, "INVALID_TRANSITION", "Only approved listings can be paused or resumed");
    return tx.listing.update({ where: { id }, data: { pausedAt: paused ? new Date() : null } });
  });
}

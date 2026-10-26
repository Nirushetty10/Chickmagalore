import { prisma } from "../../database/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { paginated } from "../../utils/pagination.js";
import { audit } from "../admin/admin.helpers.js";
import { adminRules, nextStatus, type AdminDecision } from "./listing.transitions.js";
import type { ListingStatus } from "@prisma/client";

export async function listForModeration(q: { page: number; pageSize: number; status?: ListingStatus }) {
  // Default queue: what needs a decision.
  const where = { status: q.status ?? ("PENDING_REVIEW" as const) };
  const [items, total] = await prisma.$transaction([
    prisma.listing.findMany({
      where,
      orderBy: { updatedAt: "asc" },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      select: { id: true, slug: true, name: true, status: true, verifiedAt: true, updatedAt: true, category: { select: { name: true } }, business: { select: { name: true } } },
    }),
    prisma.listing.count({ where }),
  ]);
  return paginated(items, total, q);
}

export async function getForModeration(id: string) {
  const listing = await prisma.listing.findUnique({
    where: { id },
    include: { business: true, category: true, moderationEvents: { orderBy: { createdAt: "desc" } } },
  });
  if (!listing) throw AppError.notFound("Listing not found");
  return listing;
}

export function decide(adminId: string, id: string, body: { decision: AdminDecision; note?: string }) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.listing.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("Listing not found");
    const to = nextStatus(adminRules[body.decision], current.status, body.note);
    const updated = await tx.listing.update({ where: { id }, data: { status: to, ...(to === "SUSPENDED" ? { pausedAt: null } : {}) } });
    await tx.listingModerationEvent.create({ data: { listingId: id, actorId: adminId, fromStatus: current.status, toStatus: to, note: body.note?.trim() || null } });
    await audit(tx, adminId, `listing.${body.decision.toLowerCase()}`, "Listing", id, { from: current.status, to });
    return updated;
  });
}

/** Verification is an explicit admin judgement, separate from approval. */
export function setVerified(adminId: string, id: string, verified: boolean) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.listing.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("Listing not found");
    const updated = await tx.listing.update({ where: { id }, data: { verifiedAt: verified ? new Date() : null } });
    await audit(tx, adminId, verified ? "listing.verify" : "listing.unverify", "Listing", id);
    return updated;
  });
}

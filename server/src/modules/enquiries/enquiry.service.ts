import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { Prisma, type ActorType, type EnquiryStatus } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { paginated } from "../../utils/pagination.js";
import { env } from "../../config/env.js";
import { hashToken, newOpaqueToken } from "../auth/tokens.js";
import { notify } from "../notifications/notifier.js";
import { assertTransition, TERMINAL } from "./enquiry.transitions.js";
import type { EnquiryCreate } from "./enquiry.schemas.js";

type Tx = Prisma.TransactionClient;
type Actor = { type: Exclude<ActorType, "SYSTEM">; userId?: string };

const REF_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L
const newReference = () => "CHK-" + Array.from({ length: 8 }, () => REF_ALPHABET[randomInt(REF_ALPHABET.length)]).join("");
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

const safeEqualHex = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const dedupeKey = (listingId: string, e: Pick<EnquiryCreate, "travelerEmail" | "travelerPhone" | "message">) =>
  createHash("sha256").update([listingId, (e.travelerEmail ?? e.travelerPhone ?? "").toLowerCase(), e.message.trim().toLowerCase().replace(/\s+/g, " ")].join("|")).digest("hex");

const isReferenceCollision = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002" && String(err.meta?.target ?? "").includes("reference");

// ---------- shared core ----------

/** Validates the move, applies it and writes the history row, all inside the caller's transaction. */
export async function applyStatus(tx: Tx, enquiry: { id: string; status: EnquiryStatus }, to: EnquiryStatus, actor: Actor, note?: string) {
  assertTransition(actor.type, enquiry.status, to);
  const updated = await tx.enquiry.update({ where: { id: enquiry.id }, data: { status: to } });
  await tx.enquiryStatusHistory.create({ data: { enquiryId: enquiry.id, fromStatus: enquiry.status, toStatus: to, actorType: actor.type, actorUserId: actor.userId, note } });
  return updated;
}

const assertOpen = (status: EnquiryStatus) => {
  if (TERMINAL.includes(status)) throw new AppError(409, "ENQUIRY_CLOSED", "This enquiry is closed");
};

const travelerView = {
  reference: true, status: true, travelerName: true, startDate: true, endDate: true, travelerCount: true, budget: true, message: true, createdAt: true,
  listing: { select: { slug: true, name: true, business: { select: { name: true } } } },
  messages: { orderBy: { createdAt: "asc" as const }, select: { id: true, authorType: true, body: true, createdAt: true } },
  quotes: { orderBy: { createdAt: "desc" as const }, select: { id: true, amount: true, currency: true, basis: true, note: true, validUntil: true, createdAt: true } },
  history: { orderBy: { createdAt: "asc" as const }, select: { id: true, fromStatus: true, toStatus: true, actorType: true, createdAt: true } },
} as const;

export interface TravelerAccess {
  token?: string;
  userId?: string;
}

/**
 * A traveler may open an enquiry with its private token or as the signed-in owner.
 * Anything else is a 404 so references cannot be probed.
 */
async function loadForTraveler(reference: string, access: TravelerAccess) {
  const row = await prisma.enquiry.findUnique({
    where: { reference },
    select: { id: true, status: true, travelerId: true, accessTokenHash: true, listing: { select: { name: true, business: { select: { ownerId: true } } } } },
  });
  const byToken = !!row && !!access.token && safeEqualHex(hashToken(access.token), row.accessTokenHash);
  const byOwner = !!row && !!access.userId && row.travelerId === access.userId;
  if (!row || !(byToken || byOwner)) throw AppError.notFound("Enquiry not found");
  return row;
}

// ---------- traveler ----------

export async function createEnquiry(input: EnquiryCreate, userId?: string) {
  if (input.website) {
    // Honeypot tripped: look successful to the bot, store nothing.
    return { reference: newReference(), accessToken: newOpaqueToken(), duplicate: false as const };
  }
  const listing = await prisma.listing.findFirst({
    where: { slug: input.listingSlug, status: "APPROVED", pausedAt: null },
    select: { id: true, name: true, business: { select: { ownerId: true, owner: { select: { email: true } } } } },
  });
  if (!listing) throw AppError.notFound("Listing not found");

  // A trip can only be linked by its owner; never trust the id.
  if (input.tripId) {
    if (!userId) throw AppError.badRequest("Sign in to add this enquiry to a trip");
    const trip = await prisma.trip.findFirst({ where: { id: input.tripId, userId }, select: { id: true } });
    if (!trip) throw AppError.notFound("Trip not found");
  }

  const key = dedupeKey(listing.id, input);
  const dup = await prisma.enquiry.findFirst({ where: { dedupeKey: key, createdAt: { gte: new Date(Date.now() - DUPLICATE_WINDOW_MS) } }, select: { reference: true } });
  if (dup) return { reference: dup.reference, duplicate: true as const };

  const accessToken = newOpaqueToken();
  let enquiry: { id: string; reference: string } | undefined;
  for (let attempt = 0; attempt < 5 && !enquiry; attempt++) {
    try {
      enquiry = await prisma.$transaction(async (tx) => {
        const e = await tx.enquiry.create({
          data: {
            reference: newReference(), listingId: listing.id, travelerId: userId, tripId: input.tripId, travelerName: input.travelerName, travelerEmail: input.travelerEmail, travelerPhone: input.travelerPhone,
            startDate: input.startDate ? new Date(input.startDate) : undefined, endDate: input.endDate ? new Date(input.endDate) : undefined,
            travelerCount: input.travelerCount, budget: input.budget, message: input.message, accessTokenHash: hashToken(accessToken), dedupeKey: key, consentAt: new Date(),
          },
        });
        await tx.enquiryStatusHistory.create({ data: { enquiryId: e.id, fromStatus: null, toStatus: "NEW", actorType: userId ? "TRAVELER" : "SYSTEM", actorUserId: userId } });
        return e;
      });
    } catch (err) {
      if (!isReferenceCollision(err) || attempt === 4) throw err;
    }
  }
  const created = enquiry!;

  // After commit: tell the provider (no traveler contact details in the email), confirm to the traveler.
  await notify({
    userId: listing.business.ownerId, email: listing.business.owner.email, kind: "enquiry.new", enquiryId: created.id,
    title: `New enquiry ${created.reference} for ${listing.name}`, body: `You have a new enquiry for "${listing.name}". Open your provider dashboard to read it and reply.`,
  });
  if (input.travelerEmail) {
    await notify({
      userId, email: input.travelerEmail, kind: "enquiry.received", enquiryId: created.id,
      title: `Your enquiry ${created.reference}`,
      body: `We recorded your enquiry for "${listing.name}" and made it available to the provider. This is a request, not a booking.\nCheck its status any time: ${env.FRONTEND_URL}/enquiries/${created.reference}?token=${accessToken}\nKeep this link private.`,
    });
  }
  return { reference: created.reference, accessToken, duplicate: false as const };
}

export async function getEnquiryForTraveler(reference: string, access: TravelerAccess) {
  const row = await loadForTraveler(reference, access);
  return prisma.enquiry.findUniqueOrThrow({ where: { id: row.id }, select: travelerView });
}

export async function listMyEnquiries(userId: string, q: { page: number; pageSize: number }) {
  const where = { travelerId: userId };
  const [items, total] = await prisma.$transaction([
    prisma.enquiry.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, select: { reference: true, status: true, createdAt: true, updatedAt: true, startDate: true, endDate: true, travelerCount: true, listing: { select: { slug: true, name: true, area: true, imageUrl: true, imageAlt: true, category: { select: { slug: true, name: true } } } } } }),
    prisma.enquiry.count({ where }),
  ]);
  return paginated(items, total, q);
}

export async function travelerMessage(reference: string, access: TravelerAccess, body: string) {
  const row = await loadForTraveler(reference, access);
  assertOpen(row.status);
  const msg = await prisma.enquiryMessage.create({ data: { enquiryId: row.id, authorType: "TRAVELER", authorUserId: access.userId, body } });
  await notify({ userId: row.listing.business.ownerId, kind: "enquiry.message", enquiryId: row.id, title: `New message on ${reference}`, body: `The traveler sent a message about "${row.listing.name}".` });
  return msg;
}

export async function travelerSetStatus(reference: string, access: TravelerAccess, to: EnquiryStatus) {
  const row = await loadForTraveler(reference, access);
  const updated = await prisma.$transaction((tx) => applyStatus(tx, row, to, { type: "TRAVELER", userId: access.userId }));
  await notify({ userId: row.listing.business.ownerId, kind: "enquiry.status", enquiryId: row.id, title: `Enquiry ${reference} is now ${to}`, body: `The traveler updated the enquiry for "${row.listing.name}" to ${to}.` });
  return { reference, status: updated.status };
}

// ---------- provider ----------

/** Resource-level authorization: an enquiry is only reachable through the provider's own listings. */
async function loadForProvider(tx: Tx | typeof prisma, userId: string, id: string) {
  const row = await tx.enquiry.findFirst({
    where: { id, listing: { business: { ownerId: userId } } },
    select: { id: true, reference: true, status: true, travelerId: true, travelerEmail: true, listing: { select: { name: true } } },
  });
  if (!row) throw AppError.notFound("Enquiry not found");
  return row;
}

export async function listProviderEnquiries(userId: string, q: { page: number; pageSize: number; status?: EnquiryStatus }) {
  const where: Prisma.EnquiryWhereInput = { listing: { business: { ownerId: userId } }, ...(q.status ? { status: q.status } : {}) };
  const [items, total] = await prisma.$transaction([
    prisma.enquiry.findMany({ where, orderBy: { createdAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, select: { id: true, reference: true, status: true, travelerName: true, startDate: true, endDate: true, travelerCount: true, createdAt: true, listing: { select: { name: true } } } }),
    prisma.enquiry.count({ where }),
  ]);
  return paginated(items, total, q);
}

export async function getProviderEnquiry(userId: string, id: string) {
  await loadForProvider(prisma, userId, id);
  // Contact details are visible to the provider the traveler wrote to, never in public views.
  return prisma.enquiry.findUniqueOrThrow({
    where: { id },
    select: { ...travelerView, id: true, travelerEmail: true, travelerPhone: true, quotes: travelerView.quotes },
  });
}

async function notifyTraveler(row: { id: string; reference: string; travelerId: string | null; travelerEmail: string | null; listing: { name: string } }, title: string, body: string, kind: string) {
  await notify({ userId: row.travelerId, email: row.travelerEmail, kind, enquiryId: row.id, title, body });
}

export async function providerMessage(userId: string, id: string, body: string) {
  const result = await prisma.$transaction(async (tx) => {
    const row = await loadForProvider(tx, userId, id);
    assertOpen(row.status);
    const msg = await tx.enquiryMessage.create({ data: { enquiryId: id, authorType: "PROVIDER", authorUserId: userId, body } });
    // A first reply counts as making contact.
    if (row.status === "NEW" || row.status === "ASSIGNED") await applyStatus(tx, row, "CONTACTED", { type: "PROVIDER", userId });
    return { row, msg };
  });
  await notifyTraveler(result.row, `New reply on enquiry ${result.row.reference}`, `The provider replied about "${result.row.listing.name}". Open your enquiry link to read it.`, "enquiry.message");
  return result.msg;
}

export async function providerQuote(userId: string, id: string, q: { amount: number; basis?: string; note?: string; validUntil?: string }) {
  const result = await prisma.$transaction(async (tx) => {
    const row = await loadForProvider(tx, userId, id);
    assertOpen(row.status);
    if (row.status === "ACCEPTED") throw new AppError(409, "INVALID_TRANSITION", "This enquiry was already accepted");
    const quote = await tx.quote.create({ data: { enquiryId: id, amount: q.amount, basis: q.basis as never, note: q.note, validUntil: q.validUntil ? new Date(q.validUntil) : undefined } });
    // A revised quote keeps the enquiry in QUOTE_SENT without a duplicate history row.
    if (row.status !== "QUOTE_SENT") await applyStatus(tx, row, "QUOTE_SENT", { type: "PROVIDER", userId });
    return { row, quote };
  });
  await notifyTraveler(result.row, `Quote received for enquiry ${result.row.reference}`, `The provider sent a quote for "${result.row.listing.name}". It is an offer, not a confirmed booking. Open your enquiry link to review it.`, "enquiry.quote");
  return result.quote;
}

export async function providerSetStatus(userId: string, id: string, to: EnquiryStatus) {
  const result = await prisma.$transaction(async (tx) => {
    const row = await loadForProvider(tx, userId, id);
    return { row, updated: await applyStatus(tx, row, to, { type: "PROVIDER", userId }) };
  });
  await notifyTraveler(result.row, `Enquiry ${result.row.reference} is now ${to}`, `The provider updated your enquiry for "${result.row.listing.name}" to ${to}.`, "enquiry.status");
  return { id, status: result.updated.status };
}

// ---------- events & analytics ----------

export async function recordListingEvent(slug: string, type: "VIEW" | "WHATSAPP_CLICK" | "CALL_CLICK") {
  const listing = await prisma.listing.findFirst({ where: { slug, status: "APPROVED", pausedAt: null }, select: { id: true } });
  if (!listing) throw AppError.notFound("Listing not found");
  await prisma.listingEvent.create({ data: { listingId: listing.id, type } });
}

/** Counts only; each number is defined by its query below. */
export async function providerAnalytics(userId: string, days: number) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const ownListing = { business: { ownerId: userId } };
  const [events, enquiries, quotesSent] = await Promise.all([
    prisma.listingEvent.groupBy({ by: ["type"], where: { listing: ownListing, createdAt: { gte: since } }, _count: { _all: true }, orderBy: { type: "asc" } }),
    prisma.enquiry.groupBy({ by: ["status"], where: { listing: ownListing, createdAt: { gte: since } }, _count: { _all: true }, orderBy: { status: "asc" } }),
    prisma.quote.count({ where: { enquiry: { listing: ownListing }, createdAt: { gte: since } } }),
  ]);
  const ev = (t: string) => events.find((e) => e.type === t)?._count._all ?? 0;
  const byStatus = Object.fromEntries(enquiries.map((e) => [e.status, e._count._all]));
  return {
    days,
    pageViews: ev("VIEW"),
    whatsappClicks: ev("WHATSAPP_CLICK"),
    callClicks: ev("CALL_CLICK"),
    enquiriesReceived: Object.values(byStatus).reduce((a, b) => a + b, 0),
    enquiriesByStatus: byStatus,
    quotesSent,
  };
}

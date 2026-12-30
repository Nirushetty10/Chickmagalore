import { Prisma, type StopKind } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { hashToken, newOpaqueToken } from "../auth/tokens.js";
import { MAX_STOPS_PER_DAY, MAX_TRIPS_PER_USER, type StopInput, type TripCreate } from "./trips.schemas.js";

type Tx = Prisma.TransactionClient;
const KIND_CATEGORY: Record<Exclude<StopKind, "PLACE">, string> = { STAY: "stays", TRANSPORT: "transport", ACTIVITY: "activities" };

/** Never trust ids from the client: every referenced item must be public and the right kind. */
async function assertRefsValid(tx: Tx | typeof prisma, stops: StopInput[]) {
  const placeIds = [...new Set(stops.filter((s) => s.kind === "PLACE").map((s) => s.attractionId!))];
  if (placeIds.length > 0) {
    const found = await tx.attraction.count({ where: { id: { in: placeIds }, status: "PUBLISHED" } });
    if (found !== placeIds.length) throw AppError.badRequest("One or more places are not available");
  }
  for (const kind of ["STAY", "TRANSPORT", "ACTIVITY"] as const) {
    const ids = [...new Set(stops.filter((s) => s.kind === kind).map((s) => s.listingId!))];
    if (ids.length === 0) continue;
    const found = await tx.listing.count({ where: { id: { in: ids }, status: "APPROVED", pausedAt: null, category: { slug: KIND_CATEGORY[kind] } } });
    if (found !== ids.length) throw AppError.badRequest(`One or more ${kind.toLowerCase()} listings are not available`);
  }
}

const stopData = (s: StopInput, position: number) => ({ position, kind: s.kind, attractionId: s.attractionId, listingId: s.listingId, note: s.note });

const stopSelect = {
  id: true, position: true, kind: true, note: true,
  attraction: { select: { id: true, slug: true, name: true, area: true, visitMinutes: true, accessNote: true, status: true } },
  listing: { select: { slug: true, name: true, area: true, priceFrom: true, priceBasis: true, currency: true, status: true, pausedAt: true, category: { select: { slug: true } } } },
} as const;

const tripInclude = { itinerary: { orderBy: { dayNumber: "asc" as const }, select: { id: true, dayNumber: true, stops: { orderBy: { position: "asc" as const }, select: stopSelect } } } } as const;

type RawStop = { attraction: { status: string } | null; listing: { status: string; pausedAt: Date | null } | null } & Record<string, unknown>;
/** A saved stop whose target was later unpublished is still shown, but flagged. */
const withAvailability = <T extends RawStop>(s: T) => ({ ...s, available: s.attraction ? s.attraction.status === "PUBLISHED" : s.listing ? s.listing.status === "APPROVED" && s.listing.pausedAt === null : false });
const shape = <T extends { itinerary: { stops: RawStop[] }[] }>(trip: T) => ({ ...trip, itinerary: trip.itinerary.map((d) => ({ ...d, stops: d.stops.map(withAvailability) })) });

/** Ownership is part of every query: someone else's trip is a 404, never a 403. */
async function getOwnedTrip(tx: Tx | typeof prisma, userId: string, id: string) {
  const trip = await tx.trip.findFirst({ where: { id, userId }, select: { id: true, days: true, title: true } });
  if (!trip) throw AppError.notFound("Trip not found");
  return trip;
}

async function normalize(tx: Tx, dayId: string) {
  const stops = await tx.itineraryStop.findMany({ where: { dayId }, orderBy: { position: "asc" }, select: { id: true } });
  for (const [i, s] of stops.entries()) await tx.itineraryStop.update({ where: { id: s.id }, data: { position: i } });
}

// ---------- trips ----------

export async function createTrip(userId: string, input: TripCreate) {
  if ((await prisma.trip.count({ where: { userId } })) >= MAX_TRIPS_PER_USER) throw new AppError(409, "TRIP_LIMIT", `You can keep up to ${MAX_TRIPS_PER_USER} trips`);
  await assertRefsValid(prisma, input.itinerary.flatMap((d) => d.stops));
  const byDay = new Map(input.itinerary.map((d) => [d.dayNumber, d.stops]));
  const { itinerary: _omit, startDate, ...rest } = input;
  void _omit;
  return prisma.trip.create({
    data: {
      ...rest, userId, startDate: startDate ? new Date(startDate) : null,
      itinerary: { create: Array.from({ length: input.days }, (_, i) => ({ dayNumber: i + 1, stops: { create: (byDay.get(i + 1) ?? []).map((s, p) => stopData(s, p)) } })) },
    },
    select: { id: true },
  });
}

export async function listTrips(userId: string) {
  const rows = await prisma.trip.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, days: true, adults: true, children: true, startDate: true, updatedAt: true, _count: { select: { enquiries: true } }, itinerary: { select: { stops: { select: { kind: true } } } } },
  });
  return rows.map(({ itinerary, ...trip }) => {
    const kinds = itinerary.flatMap((d) => d.stops.map((s) => s.kind));
    const count = (k: StopKind) => kinds.filter((x) => x === k).length;
    return { ...trip, counts: { places: count("PLACE"), stays: count("STAY"), transport: count("TRANSPORT"), activities: count("ACTIVITY") } };
  });
}

export async function getTrip(userId: string, id: string) {
  const trip = await prisma.trip.findFirst({
    where: { id, userId },
    include: {
      ...tripInclude,
      enquiries: { orderBy: { createdAt: "desc" }, select: { reference: true, status: true, createdAt: true, listing: { select: { slug: true, name: true } }, quotes: { orderBy: { createdAt: "desc" }, take: 1, select: { amount: true, currency: true } } } },
    },
  });
  if (!trip) throw AppError.notFound("Trip not found");
  return shape(trip);
}

export async function updateTrip(userId: string, id: string, patch: Record<string, unknown> & { days?: number; startDate?: string | null }) {
  return prisma.$transaction(async (tx) => {
    const trip = await getOwnedTrip(tx, userId, id);
    const { days, startDate, ...rest } = patch;
    if (days !== undefined && days !== trip.days) {
      const outside = await tx.itineraryStop.count({ where: { day: { tripId: id, dayNumber: { gt: days } } } });
      if (outside > 0) throw new AppError(409, "DAYS_IN_USE", "Move or remove the stops on the days you are cutting first");
      await tx.itineraryDay.deleteMany({ where: { tripId: id, dayNumber: { gt: days } } });
      for (let n = trip.days + 1; n <= days; n++) await tx.itineraryDay.create({ data: { tripId: id, dayNumber: n } });
    }
    return tx.trip.update({
      where: { id },
      data: { ...rest, ...(days !== undefined ? { days } : {}), ...(startDate !== undefined ? { startDate: startDate ? new Date(startDate) : null } : {}) },
      select: { id: true },
    });
  });
}

export async function deleteTrip(userId: string, id: string) {
  const res = await prisma.trip.deleteMany({ where: { id, userId } });
  if (res.count === 0) throw AppError.notFound("Trip not found");
}

export async function duplicateTrip(userId: string, id: string) {
  if ((await prisma.trip.count({ where: { userId } })) >= MAX_TRIPS_PER_USER) throw new AppError(409, "TRIP_LIMIT", `You can keep up to ${MAX_TRIPS_PER_USER} trips`);
  const src = await prisma.trip.findFirst({ where: { id, userId }, include: { itinerary: { orderBy: { dayNumber: "asc" }, include: { stops: { orderBy: { position: "asc" } } } } } });
  if (!src) throw AppError.notFound("Trip not found");
  // Enquiries are not copied: they belong to the original trip.
  return prisma.trip.create({
    data: {
      userId, title: `Copy of ${src.title}`.slice(0, 120), startDate: src.startDate, days: src.days, adults: src.adults, children: src.children, startLocation: src.startLocation, startLat: src.startLat, startLng: src.startLng, budget: src.budget,
      travelStyle: src.travelStyle, pace: src.pace, interests: src.interests, accommodationType: src.accommodationType, transportPreference: src.transportPreference,
      itinerary: { create: src.itinerary.map((d) => ({ dayNumber: d.dayNumber, stops: { create: d.stops.map((s) => ({ position: s.position, kind: s.kind, attractionId: s.attractionId, listingId: s.listingId, note: s.note })) } })) },
    },
    select: { id: true },
  });
}

// ---------- stops ----------

export async function addStop(userId: string, tripId: string, body: StopInput & { dayNumber: number; position?: number }) {
  return prisma.$transaction(async (tx) => {
    await getOwnedTrip(tx, userId, tripId);
    const day = await tx.itineraryDay.findFirst({ where: { tripId, dayNumber: body.dayNumber }, select: { id: true } });
    if (!day) throw AppError.badRequest("That day is not part of this trip");
    await assertRefsValid(tx, [body]);
    const existing = await tx.itineraryStop.findMany({ where: { dayId: day.id }, orderBy: { position: "asc" }, select: { id: true } });
    if (existing.length >= MAX_STOPS_PER_DAY) throw new AppError(409, "DAY_FULL", `A day can hold up to ${MAX_STOPS_PER_DAY} items`);
    const index = Math.min(body.position ?? existing.length, existing.length);
    const created = await tx.itineraryStop.create({ data: { dayId: day.id, ...stopData(body, existing.length) }, select: { id: true } });
    const order = [...existing.slice(0, index).map((e) => e.id), created.id, ...existing.slice(index).map((e) => e.id)];
    for (const [i, id] of order.entries()) await tx.itineraryStop.update({ where: { id }, data: { position: i } });
    return created;
  });
}

async function getOwnedStop(tx: Tx, userId: string, tripId: string, stopId: string) {
  const stop = await tx.itineraryStop.findFirst({ where: { id: stopId, day: { tripId, trip: { userId } } }, select: { id: true, dayId: true } });
  if (!stop) throw AppError.notFound("Stop not found");
  return stop;
}

export async function updateStop(userId: string, tripId: string, stopId: string, patch: { dayNumber?: number; position?: number; note?: string | null }) {
  return prisma.$transaction(async (tx) => {
    const stop = await getOwnedStop(tx, userId, tripId, stopId);
    if (patch.note !== undefined) await tx.itineraryStop.update({ where: { id: stopId }, data: { note: patch.note } });
    if (patch.dayNumber !== undefined || patch.position !== undefined) {
      const target = patch.dayNumber !== undefined
        ? await tx.itineraryDay.findFirst({ where: { tripId, dayNumber: patch.dayNumber }, select: { id: true } })
        : { id: stop.dayId };
      if (!target) throw AppError.badRequest("That day is not part of this trip");
      const others = await tx.itineraryStop.findMany({ where: { dayId: target.id, id: { not: stopId } }, orderBy: { position: "asc" }, select: { id: true } });
      if (others.length >= MAX_STOPS_PER_DAY) throw new AppError(409, "DAY_FULL", `A day can hold up to ${MAX_STOPS_PER_DAY} items`);
      const index = Math.min(Math.max(patch.position ?? others.length, 0), others.length);
      const order = [...others.slice(0, index).map((o) => o.id), stopId, ...others.slice(index).map((o) => o.id)];
      for (const [i, id] of order.entries()) await tx.itineraryStop.update({ where: { id }, data: { position: i, ...(id === stopId ? { dayId: target.id } : {}) } });
      if (target.id !== stop.dayId) await normalize(tx, stop.dayId);
    }
    return { id: stopId };
  });
}

export async function deleteStop(userId: string, tripId: string, stopId: string) {
  await prisma.$transaction(async (tx) => {
    const stop = await getOwnedStop(tx, userId, tripId, stopId);
    await tx.itineraryStop.delete({ where: { id: stopId } });
    await normalize(tx, stop.dayId);
  });
}

// ---------- sharing ----------

/** The raw token is returned once; only its hash is stored. Links expire and can be revoked. */
export async function createShare(userId: string, tripId: string, expiresInDays: number) {
  await getOwnedTrip(prisma, userId, tripId);
  const token = newOpaqueToken();
  const expiresAt = new Date(Date.now() + expiresInDays * 86_400_000);
  await prisma.tripShare.create({ data: { tripId, tokenHash: hashToken(token), expiresAt } });
  return { token, expiresAt };
}

export async function revokeShares(userId: string, tripId: string) {
  await getOwnedTrip(prisma, userId, tripId);
  await prisma.tripShare.updateMany({ where: { tripId, revokedAt: null }, data: { revokedAt: new Date() } });
}

/** Read-only public view: no owner details, no enquiries, no contact data. */
export async function getSharedTrip(token: string) {
  const share = await prisma.tripShare.findUnique({ where: { tokenHash: hashToken(token) }, select: { tripId: true, revokedAt: true, expiresAt: true } });
  if (!share || share.revokedAt || (share.expiresAt && share.expiresAt <= new Date())) throw AppError.notFound("This shared trip is not available");
  const trip = await prisma.trip.findUnique({
    where: { id: share.tripId },
    select: { title: true, startDate: true, days: true, adults: true, children: true, travelStyle: true, pace: true, interests: true, ...tripInclude },
  });
  if (!trip) throw AppError.notFound("This shared trip is not available");
  return shape(trip);
}

// ---------- favorites ----------

async function resolveFavoriteTarget(b: { attractionSlug?: string; listingSlug?: string }) {
  if (b.attractionSlug) {
    const a = await prisma.attraction.findFirst({ where: { slug: b.attractionSlug, status: "PUBLISHED" }, select: { id: true } });
    if (!a) throw AppError.notFound("Place not found");
    return { attractionId: a.id };
  }
  const l = await prisma.listing.findFirst({ where: { slug: b.listingSlug!, status: "APPROVED", pausedAt: null }, select: { id: true } });
  if (!l) throw AppError.notFound("Listing not found");
  return { listingId: l.id };
}

/** Idempotent: saving twice is fine. */
export async function addFavorite(userId: string, b: { attractionSlug?: string; listingSlug?: string }) {
  const target = await resolveFavoriteTarget(b);
  const existing = await prisma.favorite.findFirst({ where: { userId, ...target }, select: { id: true } });
  if (existing) return;
  try {
    await prisma.favorite.create({ data: { userId, ...target } });
  } catch (err) {
    if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002")) throw err;
  }
}

export async function removeFavorite(userId: string, b: { attractionSlug?: string; listingSlug?: string }) {
  await prisma.favorite.deleteMany({
    where: { userId, ...(b.attractionSlug ? { attraction: { slug: b.attractionSlug } } : { listing: { slug: b.listingSlug } }) },
  });
}

export async function listFavorites(userId: string) {
  const rows = await prisma.favorite.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { id: true, attraction: { select: { slug: true, name: true, area: true, status: true, imageUrl: true, imageAlt: true, tags: true, visitMinutes: true } }, listing: { select: { slug: true, name: true, area: true, status: true, pausedAt: true, imageUrl: true, imageAlt: true, subtype: true, priceFrom: true, priceBasis: true, currency: true, category: { select: { slug: true, name: true } } } } },
  });
  // Items that are no longer public are not shown.
  return rows.filter((r) => (r.attraction ? r.attraction.status === "PUBLISHED" : r.listing ? r.listing.status === "APPROVED" && r.listing.pausedAt === null : false));
}

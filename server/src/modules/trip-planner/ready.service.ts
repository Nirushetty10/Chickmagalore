import { prisma } from "../../database/prisma.js";
import { AppError } from "../../utils/AppError.js";

/** Ready-made plans are an admin's own saved trips, so no traveler's trip is ever published. */
const byAdmin = { user: { roles: { some: { role: "ADMIN" as const } } } };
const MAX_SHOWN = 6;

/** Public: titles and published places only. No owner, notes, start point or budget. */
export async function listReadyPlans() {
  const trips = await prisma.trip.findMany({
    where: { featuredAt: { not: null }, ...byAdmin },
    orderBy: { featuredAt: "desc" },
    take: MAX_SHOWN,
    select: {
      id: true, title: true, days: true,
      itinerary: { orderBy: { dayNumber: "asc" }, select: { dayNumber: true, stops: { where: { kind: "PLACE", attraction: { status: "PUBLISHED" } }, orderBy: { position: "asc" }, select: { attraction: { select: { id: true, slug: true, name: true, area: true, visitMinutes: true, accessNote: true } } } } } },
    },
  });
  return trips
    .map((t) => ({ id: t.id, title: t.title, days: t.days, itinerary: t.itinerary.map((d) => ({ dayNumber: d.dayNumber, places: d.stops.flatMap((s) => (s.attraction ? [s.attraction] : [])) })) }))
    .filter((t) => t.itinerary.some((d) => d.places.length > 0));
}

export async function listOwnForReady(adminId: string) {
  return prisma.trip.findMany({ where: { userId: adminId }, orderBy: { updatedAt: "desc" }, select: { id: true, title: true, days: true, featuredAt: true } });
}

export async function setReady(adminId: string, tripId: string, featured: boolean) {
  await prisma.$transaction(async (tx) => {
    const res = await tx.trip.updateMany({ where: { id: tripId, userId: adminId }, data: { featuredAt: featured ? new Date() : null } });
    if (res.count === 0) throw AppError.notFound("Trip not found");
    await tx.auditLog.create({ data: { actorId: adminId, action: featured ? "READY_PLAN_ADDED" : "READY_PLAN_REMOVED", entityType: "Trip", entityId: tripId } });
  });
}

import { roadDistances } from "../distance/index.js";
import { haversineKm } from "../trip-planner/planner.js";
import { PublicationStatus, ContentKind, type Prisma } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { haversineKm } from "../trip-planner/planner.js";
import { listingCardSelect } from "../listings/public.service.js";
import { AppError } from "../../utils/AppError.js";
import { paginated, type Pagination } from "../../utils/pagination.js";

const publicSelect = {
  id: true,
  slug: true,
  name: true,
  overview: true,
  area: true,
  featured: true,
  imageUrl: true,
  imageAlt: true,
  gallery: true,
  visitMinutes: true,
  tags: true,
  accessNote: true,
  openingTime: true,
  closingTime: true,
  closedDays: true,
  bestMonths: true,
  effort: true,
  familyFriendly: true,
  visitNote: true,
  latitude: true,
  longitude: true,
  sourceNote: true,
  lastVerifiedAt: true,
  updatedAt: true,
  destination: { select: { slug: true, name: true } },
} as const;

/** Only PUBLISHED attractions are ever returned publicly. */
export interface PlaceFilters {
  featured?: boolean;
  tag?: string;
  q?: string;
  district?: string;
}

export async function listPlaces(pagination: Pagination, filters: PlaceFilters = {}) {
  const where: Prisma.AttractionWhereInput = {
    status: PublicationStatus.PUBLISHED,
    ...(filters.district ? { destination: { slug: filters.district } } : {}),
    ...(filters.featured ? { featured: true } : {}),
    ...(filters.tag ? { tags: { has: filters.tag } } : {}),
    ...(filters.q ? { OR: [{ name: { contains: filters.q, mode: "insensitive" } }, { overview: { contains: filters.q, mode: "insensitive" } }, { area: { contains: filters.q, mode: "insensitive" } }] } : {}),
  };
  const [items, total] = await prisma.$transaction([
    prisma.attraction.findMany({
      where,
      select: publicSelect,
      orderBy: [{ featured: "desc" }, { name: "asc" }],
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
    }),
    prisma.attraction.count({ where }),
  ]);
  return paginated(items, total, pagination);
}

export type PlaceLookup =
  | { kind: "found"; place: NonNullable<Awaited<ReturnType<typeof findPublished>>> }
  | { kind: "redirect"; newSlug: string }
  | { kind: "missing" };

function findPublished(slug: string) {
  return prisma.attraction.findFirst({ where: { slug, status: PublicationStatus.PUBLISHED }, select: publicSelect });
}

export async function getPlaceBySlug(slug: string): Promise<PlaceLookup> {
  const place = await findPublished(slug);
  if (place) return { kind: "found", place };
  const redirect = await prisma.slugRedirect.findUnique({ where: { kind_oldSlug: { kind: ContentKind.PLACE, oldSlug: slug } } });
  return redirect ? { kind: "redirect", newSlug: redirect.newSlug } : { kind: "missing" };
}

/** Slugs + update times for the sitemap. */
export function listPlaceSlugs() {
  return prisma.attraction.findMany({ where: { status: PublicationStatus.PUBLISHED }, select: { slug: true, updatedAt: true } });
}

/** Nearest published places by straight-line distance. Only places with stored coordinates take part. */
export async function nearestPlaces(origin: { lat: number; lng: number }, excludeId: string | null, limit = 4) {
  const candidates = await prisma.attraction.findMany({
    where: { status: PublicationStatus.PUBLISHED, latitude: { not: null }, longitude: { not: null }, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: publicSelect,
    take: 300,
  });
  return candidates
    .map((c) => ({ ...c, distanceKm: Math.round(haversineKm(origin, { lat: Number(c.latitude), lng: Number(c.longitude) }) * 10) / 10 }))
    .sort((a, b) => a.distanceKm - b.distanceKm || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/** Nearby places (by coordinates) and providers in the same area. Distances are straight-line, not road distances. */
type Located = { latitude: unknown; longitude: unknown };
const RADIUS_KM = 30;

/** The closest few within 30 km (or the closest anywhere if none are), then measured by road. */
async function closest<T extends Located>(origin: { lat: number; lng: number }, items: T[], count: number) {
  const ranked = items
    .filter((x) => x.latitude !== null && x.longitude !== null)
    .map((x) => ({ x, at: { lat: Number(x.latitude), lng: Number(x.longitude) } }))
    .map((r) => ({ ...r, straight: haversineKm(origin, r.at) }))
    .sort((a, b) => a.straight - b.straight);
  const near = ranked.filter((r) => r.straight <= RADIUS_KM);
  const chosen = (near.length ? near : ranked).slice(0, count);
  if (!chosen.length) return [];
  const distances = await roadDistances(origin, chosen.map((r) => r.at));
  return chosen
    .map((r, i) => ({ ...r.x, distanceKm: distances[i]!.km, driveMinutes: distances[i]!.minutes, straightLine: distances[i]!.straightLine }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

export async function getPlaceNearby(slug: string) {
  const place = await prisma.attraction.findFirst({ where: { slug, status: PublicationStatus.PUBLISHED }, select: { id: true, latitude: true, longitude: true, destination: { select: { slug: true } } } });
  if (!place) throw AppError.notFound("Place not found");
  const origin = place.latitude !== null && place.longitude !== null ? { lat: Number(place.latitude), lng: Number(place.longitude) } : null;
  const live = { status: "APPROVED" as const, pausedAt: null };
  const district = place.destination?.slug;

  const [others, stayPool, transport] = await Promise.all([
    origin ? prisma.attraction.findMany({ where: { status: PublicationStatus.PUBLISHED, id: { not: place.id }, latitude: { not: null }, longitude: { not: null } }, select: publicSelect, take: 500 }) : [],
    origin ? prisma.listing.findMany({ where: { ...live, category: { slug: "stays" } }, select: listingCardSelect, take: 500 }) : [],
    // Transport moves to the visitor, so it is matched by district served, not distance.
    district ? prisma.listing.findMany({ where: { ...live, category: { slug: "transport" }, OR: [{ servedDistricts: { has: district } }, { destination: { slug: district } }] }, select: listingCardSelect, orderBy: { name: "asc" }, take: 3 }) : [],
  ]);
  return {
    places: origin ? await closest(origin, others, 5) : [],
    stays: origin ? await closest(origin, stayPool, 3) : [],
    transport,
  };
}

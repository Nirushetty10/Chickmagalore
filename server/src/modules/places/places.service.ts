import { roadDistances } from "../distance/index.js";
import { byScore, placeQuality, similarPlaceScore, stayNearScore, stayQuality, NEAR_KM } from "./ranking.js";
import { haversineKm } from "../trip-planner/planner.js";
import { PublicationStatus, ContentKind, type Prisma } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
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
  // Ranked in memory because the score is computed. The catalogue is small; revisit past a few hundred places.
  const all = await prisma.attraction.findMany({ where, select: publicSelect, orderBy: { name: "asc" }, take: 500 });
  const start = (pagination.page - 1) * pagination.pageSize;
  return paginated(byScore(all, (p) => placeQuality(p)).slice(start, start + pagination.pageSize), all.length, pagination);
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

/** The best scoring few among those within 30 km (or anywhere if none are), then measured by road. */
async function recommend<T extends Located & { name: string }>(origin: { lat: number; lng: number }, items: T[], count: number, score: (x: T, km: number) => number) {
  const ranked = items
    .filter((x) => x.latitude !== null && x.longitude !== null)
    .map((x) => ({ x, at: { lat: Number(x.latitude), lng: Number(x.longitude) } }))
    .map((r) => ({ ...r, name: r.x.name, straight: haversineKm(origin, r.at) }));
  const near = ranked.filter((r) => r.straight <= NEAR_KM);
  const chosen = byScore(near.length ? near : ranked, (r) => score(r.x, r.straight)).slice(0, count);
  if (!chosen.length) return [];
  const distances = await roadDistances(origin, chosen.map((r) => r.at));
  return chosen.map((r, i) => ({ ...r.x, distanceKm: distances[i]!.km, driveMinutes: distances[i]!.minutes, straightLine: distances[i]!.straightLine }));
}

export async function getPlaceNearby(slug: string) {
  const place = await prisma.attraction.findFirst({ where: { slug, status: PublicationStatus.PUBLISHED }, select: { id: true, tags: true, latitude: true, longitude: true, destination: { select: { slug: true } } } });
  if (!place) throw AppError.notFound("Place not found");
  const origin = place.latitude !== null && place.longitude !== null ? { lat: Number(place.latitude), lng: Number(place.longitude) } : null;
  const live = { status: "APPROVED" as const, pausedAt: null };
  const district = place.destination?.slug;

  const [others, stayPool, transport] = await Promise.all([
    origin ? prisma.attraction.findMany({ where: { status: PublicationStatus.PUBLISHED, id: { not: place.id }, latitude: { not: null }, longitude: { not: null } }, select: publicSelect, take: 500 }) : [],
    origin ? prisma.listing.findMany({ where: { ...live, category: { slug: "stays" } }, select: listingCardSelect, take: 500 }) : [],
    // Transport moves to the visitor, so it is matched by district served, not distance.
    district ? prisma.listing.findMany({ where: { ...live, category: { slug: "transport" }, OR: [{ servedDistricts: { has: district } }, { destination: { slug: district } }] }, select: listingCardSelect, orderBy: { name: "asc" }, take: 100 }) : [],
  ]);
  return {
    places: origin ? await recommend(origin, others, 5, (p, km) => similarPlaceScore(place, p, km)) : [],
    stays: origin ? await recommend(origin, stayPool, 3, stayNearScore) : [],
    transport: byScore(transport, stayQuality).slice(0, 3),
  };
}

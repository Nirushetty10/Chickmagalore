import { byScore, stayQuality } from "../places/ranking.js";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { nearestPlaces } from "../places/places.service.js";
import { paginated } from "../../utils/pagination.js";

/** The only definition of "publicly visible": approved and not paused by the provider. */
const publicWhere: Prisma.ListingWhereInput = { status: "APPROVED", pausedAt: null };

export const listingCardSelect = {
  id: true, imageUrl: true, imageAlt: true, gallery: true, destination: { select: { slug: true, name: true } }, slug: true, name: true, subtype: true, shortDescription: true, description: true, address: true, area: true,
  latitude: true, longitude: true, contactPhone: true, whatsappPhone: true, priceFrom: true, priceBasis: true,
  currency: true, capacity: true, roomsAvailable: true, verifiedAt: true, updatedAt: true,
  category: { select: { slug: true, name: true } },
  business: { select: { slug: true, name: true } },
} as const;

export interface PublicListQuery {
  page: number;
  pageSize: number;
  category?: string;
  area?: string;
  q?: string;
  verified?: "true";
  district?: string;
  subtype?: string;
  minGuests?: number;
  maxPrice?: number;
  sort: "recommended" | "newest" | "name" | "price_asc";
}

export async function listPublic(q: PublicListQuery) {
  const where: Prisma.ListingWhereInput = {
    ...publicWhere,
    ...(q.category ? { category: { slug: q.category } } : {}),
    ...(q.area ? { area: { contains: q.area, mode: "insensitive" } } : {}),
    // Transport also matches by the districts it serves. AND keeps this apart from the keyword OR.
    ...(q.district ? { AND: [{ OR: [{ destination: { slug: q.district } }, { servedDistricts: { has: q.district } }] }] } : {}),
    ...(q.subtype ? { subtype: { contains: q.subtype, mode: "insensitive" } } : {}),
    ...(q.minGuests ? { capacity: { gte: q.minGuests } } : {}),
    ...(q.maxPrice ? { priceFrom: { lte: q.maxPrice } } : {}),
    ...(q.verified ? { verifiedAt: { not: null } } : {}),
    ...(q.q ? { OR: [{ name: { contains: q.q, mode: "insensitive" } }, { shortDescription: { contains: q.q, mode: "insensitive" } }, { area: { contains: q.q, mode: "insensitive" } }] } : {}),
  };
  const orderBy: Prisma.ListingOrderByWithRelationInput[] =
    q.sort === "name" ? [{ name: "asc" }] : q.sort === "price_asc" ? [{ priceFrom: { sort: "asc", nulls: "last" } }, { name: "asc" }] : [{ createdAt: "desc" }];
  if (q.sort === "recommended") {
    const all = await prisma.listing.findMany({ where, select: listingCardSelect, orderBy: { name: "asc" }, take: 500 });
    const start = (q.page - 1) * q.pageSize;
    return paginated(byScore(all, stayQuality).slice(start, start + q.pageSize), all.length, q);
  }
  const [items, total] = await prisma.$transaction([
    prisma.listing.findMany({ where, select: listingCardSelect, orderBy, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    prisma.listing.count({ where }),
  ]);
  return paginated(items, total, q);
}

export async function getPublicBySlug(slug: string) {
  const listing = await prisma.listing.findFirst({ where: { slug, ...publicWhere }, select: listingCardSelect });
  if (!listing) throw AppError.notFound("Listing not found");
  return listing;
}

export const listPublicSlugs = () => prisma.listing.findMany({ where: publicWhere, select: { slug: true, updatedAt: true } });

export const listCategories = () => prisma.listingCategory.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, slug: true, name: true } });

/** Places near a listing, when the provider stored its coordinates (straight-line distance). */
export async function getListingNearby(slug: string) {
  const l = await prisma.listing.findFirst({ where: { slug, ...publicWhere }, select: { latitude: true, longitude: true } });
  if (!l) throw AppError.notFound("Listing not found");
  const places = l.latitude !== null && l.longitude !== null ? await nearestPlaces({ lat: Number(l.latitude), lng: Number(l.longitude) }, null) : [];
  return { places, distanceNote: "Straight-line distance between stored coordinates, not road distance." };
}

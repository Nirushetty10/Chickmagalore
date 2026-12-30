import { clearDistances } from "../distance/index.js";
import { ContentKind, PublicationStatus } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { paginated } from "../../utils/pagination.js";
import { assertPlaceValid, type PlaceInput } from "./admin.schemas.js";
import { audit, mapUniqueViolation, recordSlugChange, toDate } from "./admin.helpers.js";

type Patch = Partial<PlaceInput>;

const toData = (i: Patch) => ({ ...i, lastVerifiedAt: toDate(i.lastVerifiedAt) });

export async function listPlaces(q: { page: number; pageSize: number; status?: PublicationStatus }) {
  const where = q.status ? { status: q.status } : {};
  const [items, total] = await prisma.$transaction([
    prisma.attraction.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    prisma.attraction.count({ where }),
  ]);
  return paginated(items, total, q);
}

export async function getPlace(id: string) {
  const place = await prisma.attraction.findUnique({ where: { id } });
  if (!place) throw AppError.notFound("Place not found");
  return place;
}

export async function createPlace(actorId: string, input: PlaceInput) {
  assertPlaceValid(input);
  try {
    return await prisma.$transaction(async (tx) => {
      const place = await tx.attraction.create({ data: toData(input) as Required<ReturnType<typeof toData>> & PlaceInput });
      await audit(tx, actorId, "place.create", "Attraction", place.id, { slug: place.slug, status: place.status });
      return place;
    });
  } catch (err) {
    mapUniqueViolation(err, "A place");
  }
}

export async function updatePlace(actorId: string, id: string, patch: Patch) {
  let movedFrom: { lat: number; lng: number } | null = null;
  try {
    const saved = await prisma.$transaction(async (tx) => {
      const existing = await tx.attraction.findUnique({ where: { id } });
      if (!existing) throw AppError.notFound("Place not found");
      assertPlaceValid({ ...existing, latitude: existing.latitude === null ? null : Number(existing.latitude), longitude: existing.longitude === null ? null : Number(existing.longitude), ...patch });
      const place = await tx.attraction.update({ where: { id }, data: toData(patch) });
      const [lat, lng] = [existing.latitude, existing.longitude].map((v) => (v === null || v === undefined ? null : Number(v))) as [number | null, number | null];
      const changed = (patch.latitude !== undefined && patch.latitude !== lat) || (patch.longitude !== undefined && patch.longitude !== lng);
      if (changed && lat !== null && lng !== null) movedFrom = { lat, lng };
      if (patch.slug) await recordSlugChange(tx, ContentKind.PLACE, existing.slug, patch.slug);
      await audit(tx, actorId, "place.update", "Attraction", id, {
        fields: Object.keys(patch),
        ...(patch.status && patch.status !== existing.status ? { statusFrom: existing.status, statusTo: patch.status } : {}),
        ...(patch.slug && patch.slug !== existing.slug ? { slugFrom: existing.slug, slugTo: patch.slug } : {}),
      });
      return place;
    });
    // After the save, so a cache problem can never undo the edit.
    if (movedFrom) await clearDistances(movedFrom).catch(() => {});
    return saved;
  } catch (err) {
    mapUniqueViolation(err, "A place");
  }
}

const num = (d: { toNumber(): number } | null) => (d === null ? null : d.toNumber());

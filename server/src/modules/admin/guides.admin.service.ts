import { ContentKind, PublicationStatus } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { paginated } from "../../utils/pagination.js";
import { assertGuideValid, type GuideInput } from "./admin.schemas.js";
import { audit, mapUniqueViolation, recordSlugChange, toDate } from "./admin.helpers.js";

type Patch = Partial<GuideInput>;

const toData = (i: Patch) => ({ ...i, publishedAt: toDate(i.publishedAt) });

export async function listGuides(q: { page: number; pageSize: number; status?: PublicationStatus }) {
  const where = q.status ? { status: q.status } : {};
  const [items, total] = await prisma.$transaction([
    prisma.travelGuide.findMany({ where, select: { id: true, slug: true, title: true, status: true, publishedAt: true, updatedAt: true }, orderBy: { updatedAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    prisma.travelGuide.count({ where }),
  ]);
  return paginated(items, total, q);
}

export async function getGuide(id: string) {
  const guide = await prisma.travelGuide.findUnique({ where: { id } });
  if (!guide) throw AppError.notFound("Guide not found");
  return guide;
}

/** Publishing without an explicit date publishes now. */
const withPublishDate = (status: string, publishedAt: Date | null | undefined, data: Record<string, unknown>) =>
  status === "PUBLISHED" && !publishedAt ? { ...data, publishedAt: new Date() } : data;

export async function createGuide(actorId: string, input: GuideInput) {
  assertGuideValid(input);
  try {
    return await prisma.$transaction(async (tx) => {
      const data = withPublishDate(input.status, input.publishedAt ? new Date(input.publishedAt) : null, toData(input));
      const guide = await tx.travelGuide.create({ data: data as never });
      await audit(tx, actorId, "guide.create", "TravelGuide", guide.id, { slug: guide.slug, status: guide.status });
      return guide;
    });
  } catch (err) {
    mapUniqueViolation(err, "A guide");
  }
}

export async function updateGuide(actorId: string, id: string, patch: Patch) {
  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.travelGuide.findUnique({ where: { id } });
      if (!existing) throw AppError.notFound("Guide not found");
      const merged = { ...existing, ...patch };
      assertGuideValid(merged);
      const data = withPublishDate(merged.status, existing.publishedAt ?? toDate(patch.publishedAt), toData(patch));
      const guide = await tx.travelGuide.update({ where: { id }, data: data as never });
      if (patch.slug) await recordSlugChange(tx, ContentKind.GUIDE, existing.slug, patch.slug);
      await audit(tx, actorId, "guide.update", "TravelGuide", id, {
        fields: Object.keys(patch),
        ...(patch.status && patch.status !== existing.status ? { statusFrom: existing.status, statusTo: patch.status } : {}),
        ...(patch.slug && patch.slug !== existing.slug ? { slugFrom: existing.slug, slugTo: patch.slug } : {}),
      });
      return guide;
    });
  } catch (err) {
    mapUniqueViolation(err, "A guide");
  }
}

export const listAuthors = () => prisma.editorialAuthor.findMany({ orderBy: { name: "asc" } });

export async function createAuthor(actorId: string, input: { name: string; bio: string | null }) {
  return prisma.$transaction(async (tx) => {
    const author = await tx.editorialAuthor.create({ data: input });
    await audit(tx, actorId, "author.create", "EditorialAuthor", author.id, { name: author.name });
    return author;
  });
}

import { PublicationStatus, ContentKind } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { paginated, type Pagination } from "../../utils/pagination.js";

/** A guide is public only when PUBLISHED and its publish date has passed. */
const publicWhere = () => ({ status: PublicationStatus.PUBLISHED, publishedAt: { lte: new Date() } });

const listSelect = {
  slug: true,
  title: true,
  summary: true,
  heroImageUrl: true,
  heroImageAlt: true,
  publishedAt: true,
  updatedAt: true,
  author: { select: { name: true } },
} as const;

const detailSelect = { ...listSelect, body: true, seoTitle: true, seoDescription: true } as const;

export async function listGuides(pagination: Pagination, q?: string) {
  const where = { ...publicWhere(), ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" as const } }, { summary: { contains: q, mode: "insensitive" as const } }] } : {}) };
  const [items, total] = await prisma.$transaction([
    prisma.travelGuide.findMany({
      where,
      select: listSelect,
      orderBy: { publishedAt: "desc" },
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
    }),
    prisma.travelGuide.count({ where }),
  ]);
  return paginated(items, total, pagination);
}

function findPublished(slug: string) {
  return prisma.travelGuide.findFirst({ where: { slug, ...publicWhere() }, select: detailSelect });
}

export type GuideLookup =
  | { kind: "found"; guide: NonNullable<Awaited<ReturnType<typeof findPublished>>> }
  | { kind: "redirect"; newSlug: string }
  | { kind: "missing" };

export async function getGuideBySlug(slug: string): Promise<GuideLookup> {
  const guide = await findPublished(slug);
  if (guide) return { kind: "found", guide };
  const redirect = await prisma.slugRedirect.findUnique({ where: { kind_oldSlug: { kind: ContentKind.GUIDE, oldSlug: slug } } });
  return redirect ? { kind: "redirect", newSlug: redirect.newSlug } : { kind: "missing" };
}

export function listGuideSlugs() {
  return prisma.travelGuide.findMany({ where: publicWhere(), select: { slug: true, updatedAt: true } });
}

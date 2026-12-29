import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { tryFetchContent } from "@/lib/content-api";

export const dynamic = "force-dynamic";

type Slugs = { items: { slug: string; updatedAt: string }[] };

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [places, listings] = await Promise.all([tryFetchContent<Slugs>("/places/slugs"), tryFetchContent<Slugs>("/listings/slugs")]);
  const entry = (path: string, updatedAt?: string) => ({ url: `${SITE_URL}${path}`, ...(updatedAt ? { lastModified: new Date(updatedAt) } : {}) });
  return [
    entry("/"),
    entry("/places"),
    entry("/explore"),
    entry("/stays"),
    entry("/transport"),
    entry("/list-your-business"),
    ...(places?.items ?? []).map((p) => entry(`/places/${p.slug}`, p.updatedAt)),
    ...(listings?.items ?? []).map((l) => entry(`/listings/${l.slug}`, l.updatedAt)),
  ];
}

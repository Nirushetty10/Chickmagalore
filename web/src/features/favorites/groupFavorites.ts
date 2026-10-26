export interface FavRow {
  id: string;
  attraction: { slug: string; name: string; area: string | null; imageUrl: string | null; imageAlt: string | null; tags: string[]; visitMinutes: number | null } | null;
  listing: { slug: string; name: string; area: string | null; imageUrl: string | null; imageAlt: string | null; subtype: string | null; priceFrom: string | null; priceBasis: string | null; currency: string; category: { slug: string; name: string } } | null;
}
export type FavGroup = "places" | "stays" | "transport" | "experiences";

export const GROUP_LABEL: Record<FavGroup, string> = { places: "Places", stays: "Stays", transport: "Transport", experiences: "Experiences" };

export function groupOf(r: FavRow): FavGroup {
  if (r.attraction) return "places";
  const slug = r.listing?.category.slug;
  return slug === "stays" ? "stays" : slug === "transport" ? "transport" : "experiences";
}

export const nameOf = (r: FavRow) => r.attraction?.name ?? r.listing?.name ?? "";

/** Filters by text and group, keeping the server's order (recently added first) unless sorted by name. */
export function arrangeFavorites(rows: FavRow[], opts: { search: string; group: FavGroup | "all"; sort: "recent" | "name" }) {
  const s = opts.search.trim().toLowerCase();
  const filtered = rows.filter((r) => (opts.group === "all" || groupOf(r) === opts.group) && nameOf(r).toLowerCase().includes(s));
  const sorted = opts.sort === "name" ? [...filtered].sort((a, b) => nameOf(a).localeCompare(nameOf(b))) : filtered;
  const groups: Record<FavGroup, FavRow[]> = { places: [], stays: [], transport: [], experiences: [] };
  for (const r of sorted) groups[groupOf(r)].push(r);
  return groups;
}

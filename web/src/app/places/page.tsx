import type { Metadata } from "next";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { EmptyState } from "@/components/EmptyState";
import { PlaceCard } from "@/components/PlaceCard";
import { GetSearchBar } from "@/components/ui/GetSearchBar";
import { CardGrid, IndexLayout } from "@/components/ui/IndexLayout";
import { PromoCard } from "@/components/ui/SidePanels";
import { TagIcon } from "@/components/ui/TagIcon";
import { fetchContent, type Paginated, type Place } from "@/lib/content-api";
import { HOME_CATEGORIES, tagLabel } from "@/lib/categories";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Places to Visit in Chikmagalur",
  description: "Tourist attractions in and around Chikmagalur (Chikkamagaluru), Karnataka.",
  alternates: { canonical: "/places" },
};

type SP = { page?: string; q?: string; tag?: string };

export default async function PlacesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const q = (sp.q ?? "").slice(0, 100);
  const tag = (HOME_CATEGORIES as readonly string[]).includes(sp.tag ?? "") ? sp.tag : undefined;
  const qs = new URLSearchParams({ page: String(page), pageSize: "12", ...(q ? { q } : {}), ...(tag ? { tag } : {}) });
  const data = await fetchContent<Paginated<Place>>(`/places?${qs}`);
  const href = (p: number) => `/places?${new URLSearchParams({ page: String(p), ...(q ? { q } : {}), ...(tag ? { tag } : {}) })}`;
  const tagHref = (t?: string) => `/places?${new URLSearchParams({ ...(q ? { q } : {}), ...(t ? { tag: t } : {}) })}`;

  return (
    <IndexLayout
      hero={{ eyebrow: "Places", title: "Places to Visit", accent: "in Chikmagalur", subtitle: "Hills, waterfalls, lakes, temples and viewpoints in and around Chikmagalur.", size: "md" }}
      search={<GetSearchBar action="/places" q={q} label="Search places" placeholder="e.g. waterfall, hill, lake" hidden={{ tag }} />}
      filters={
        <Stack direction="row" gap={1} flexWrap="wrap" component="nav" aria-label="Filter by interest">
          <Chip component={Link} href={tagHref()} clickable label="All" color={tag ? "default" : "primary"} />
          {HOME_CATEGORIES.map((t) => <Chip key={t} component={Link} href={tagHref(t)} clickable icon={<TagIcon tag={t} />} label={tagLabel(t)} color={tag === t ? "primary" : "default"} aria-current={tag === t ? "true" : undefined} />)}
        </Stack>
      }
      heading={<Typography color="text.secondary" sx={{ mb: 2 }} aria-live="polite">{data.total} {data.total === 1 ? "place" : "places"}{q ? ` for “${q}”` : ""}{tag ? ` · ${tagLabel(tag)}` : ""}</Typography>}
      sidebar={<PromoCard text="Add places to a free itinerary with stays, transport and experiences." />}
    >
      {data.items.length === 0 ? (
        <EmptyState title={q || tag ? "No matches" : "No places published yet"} hint={q || tag ? "Try a different search or clear the filter." : "Attractions appear here once they have been added and reviewed."} />
      ) : (
        <CardGrid>{data.items.map((p) => <PlaceCard key={p.slug} place={p} />)}</CardGrid>
      )}
      {data.totalPages > 1 && (
        <Box sx={{ display: "flex", gap: 2, justifyContent: "center", alignItems: "center", mt: 4 }} component="nav" aria-label="Pagination">
          <Button component={Link} href={href(page - 1)} disabled={page <= 1}>Previous</Button>
          <Typography variant="body2">Page {data.page} of {data.totalPages}</Typography>
          <Button component={Link} href={href(page + 1)} disabled={page >= data.totalPages}>Next</Button>
        </Box>
      )}
    </IndexLayout>
  );
}

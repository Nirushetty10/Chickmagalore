import type { Metadata } from "next";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import MenuBook from "@mui/icons-material/MenuBook";
import Person from "@mui/icons-material/Person";
import Schedule from "@mui/icons-material/Schedule";
import { EmptyState } from "@/components/EmptyState";
import { GetSearchBar } from "@/components/ui/GetSearchBar";
import { CardGrid, IndexLayout } from "@/components/ui/IndexLayout";
import { MediaCard } from "@/components/ui/MediaCard";
import { PromoCard } from "@/components/ui/SidePanels";
import { fetchContent, type Guide, type Paginated } from "@/lib/content-api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chikmagalur Travel Guides",
  description: "Trip-planning guides and itineraries for Chikmagalur (Chikkamagaluru), Karnataka.",
  alternates: { canonical: "/guides" },
};

export default async function GuidesPage({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const q = (sp.q ?? "").slice(0, 100);
  const data = await fetchContent<Paginated<Guide>>(`/guides?${new URLSearchParams({ page: String(page), ...(q ? { q } : {}) })}`);
  const href = (p: number) => `/guides?${new URLSearchParams({ page: String(p), ...(q ? { q } : {}) })}`;
  return (
    <IndexLayout
      hero={{ eyebrow: "Travel guides", title: "Plan Better with", accent: "Local Guides", subtitle: "Itineraries, seasonal tips and planning advice for Chikmagalur.", size: "md" }}
      search={<GetSearchBar action="/guides" q={q} label="Search guides" placeholder="e.g. 3-day itinerary" />}
      heading={<Typography color="text.secondary" sx={{ mb: 2 }} aria-live="polite">{data.total} {data.total === 1 ? "guide" : "guides"}{q ? ` for “${q}”` : ""}</Typography>}
      sidebar={<PromoCard text="Turn a guide into your own itinerary with the free trip planner." />}
    >
      {data.items.length === 0 ? (
        <EmptyState title={q ? "No matches" : "No guides published yet"} hint={q ? "Try a different word." : "Check back soon for itineraries and planning tips."} />
      ) : (
        <CardGrid>
          {data.items.map((g) => (
            <MediaCard key={g.slug} href={`/guides/${g.slug}`} title={g.title} imageUrl={g.heroImageUrl} imageAlt={g.heroImageAlt} fallbackIcon={<MenuBook />} description={g.summary} cta="Read Guide"
              chips={[{ icon: <Person />, label: g.author.name }, ...(g.publishedAt ? [{ icon: <Schedule />, label: new Date(g.publishedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) }] : [])]} />
          ))}
        </CardGrid>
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

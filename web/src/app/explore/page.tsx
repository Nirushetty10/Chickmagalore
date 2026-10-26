import type { Metadata } from "next";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ArrowForward from "@mui/icons-material/ArrowForward";
import { EmptyState } from "@/components/EmptyState";
import { ListingCard } from "@/components/ListingCard";
import { PlaceCard } from "@/components/PlaceCard";
import { GetSearchBar } from "@/components/ui/GetSearchBar";
import { PageHero } from "@/components/ui/PageHero";
import { PromoCard } from "@/components/ui/SidePanels";
import { tryFetchContent, type Guide, type Listing, type Paginated, type Place } from "@/lib/content-api";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Explore Chikmagalur", description: "Search places, stays, transport, guides and experiences in Chikmagalur.", alternates: { canonical: "/explore" } };

const SUGGESTIONS = ["waterfall", "trekking", "homestay", "coffee", "viewpoint", "jeep"];
const GROUPS = [["stays", "Stays", "/stays"], ["transport", "Transport", "/transport"], ["activities", "Experiences", "/activities"]] as const;

export default async function ExplorePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const enc = encodeURIComponent(q);
  const [places, listings, guides] = q
    ? await Promise.all([
        tryFetchContent<Paginated<Place>>(`/places?pageSize=4&q=${enc}`),
        tryFetchContent<Paginated<Listing>>(`/listings?pageSize=50&q=${enc}`),
        tryFetchContent<Paginated<Guide>>(`/guides?pageSize=4&q=${enc}`),
      ])
    : [null, null, null];
  const total = (places?.total ?? 0) + (listings?.total ?? 0) + (guides?.total ?? 0);

  return (
    <>
      <PageHero title="Explore" accent="Chikmagalur" subtitle="Find places, stays, transport, guides and experiences, all in one search." overlap />
      <Container maxWidth="lg" sx={{ mt: { xs: -7, md: -8 }, position: "relative", zIndex: 1 }}>
        <GetSearchBar action="/explore" q={q} label="Search everything" placeholder="e.g. coffee tour, waterfall, homestay" />
        <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap" sx={{ mt: 2 }}>
          <Typography variant="body2" color="text.secondary">Try:</Typography>
          {SUGGESTIONS.map((s) => <Chip key={s} component={Link} href={`/explore?q=${s}`} clickable size="small" label={s} />)}
        </Stack>

        {!q && <Box sx={{ mt: 4 }}><EmptyState title="What are you looking for?" hint="Search by name, area or interest. Results come from places, providers and guides published on this site." /></Box>}
        {q && (
          <Box sx={{ mt: 4 }} aria-live="polite">
            <Typography variant="h4" component="h2" sx={{ mb: 0.5 }}>Results for “{q}”</Typography>
            <Typography color="text.secondary" sx={{ mb: 3 }}>{places === null && listings === null && guides === null ? "Search is unavailable right now. Please try again." : `${total} result${total === 1 ? "" : "s"} across places, providers and guides`}</Typography>
            {total === 0 && places !== null && <EmptyState title="No matches" hint="Try a shorter or different word, or browse the sections from the menu." />}

            {places && places.items.length > 0 && (
              <Section title={`Places (${places.total})`} more={places.total > places.items.length ? `/places?q=${enc}` : undefined}>
                {places.items.map((p) => <PlaceCard key={p.slug} place={p} />)}
              </Section>
            )}
            {GROUPS.map(([slug, label, href]) => {
              const items = (listings?.items ?? []).filter((l) => l.category.slug === slug);
              return items.length > 0 ? <Section key={slug} title={`${label} (${items.length})`} more={`${href}?q=${enc}`}>{items.slice(0, 4).map((l) => <ListingCard key={l.slug} listing={l} />)}</Section> : null;
            })}
            {guides && guides.items.length > 0 && (
              <Section title={`Guides (${guides.total})`} more={guides.total > guides.items.length ? `/guides?q=${enc}` : undefined}>
                {guides.items.map((g) => (
                  <Box key={g.slug} component={Link} href={`/guides/${g.slug}`} sx={{ p: 2, bgcolor: "background.paper", borderRadius: 4, textDecoration: "none", color: "inherit", boxShadow: "0 2px 14px rgba(28,40,34,0.08)" }}>
                    <Typography variant="h6" component="h3" sx={{ fontSize: 18 }}>{g.title}</Typography>
                    <Typography variant="body2" color="text.secondary">{g.summary}</Typography>
                  </Box>
                ))}
              </Section>
            )}
          </Box>
        )}
        <Box sx={{ mt: 6, maxWidth: 560 }}><PromoCard text="Turn what you find into a suggested day-by-day itinerary." /></Box>
      </Container>
    </>
  );
}

function Section({ title, more, children }: { title: string; more?: string; children: React.ReactNode }) {
  return (
    <Box component="section" sx={{ mb: 4 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1.5 }}>
        <Typography variant="h5" component="h3">{title}</Typography>
        {more && <Button component={Link} href={more} endIcon={<ArrowForward />}>View all</Button>}
      </Box>
      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "repeat(4, 1fr)" } }}>{children}</Box>
    </Box>
  );
}

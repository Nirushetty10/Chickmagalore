import { districtName, districtPath } from "@/lib/districts";
import type { Metadata } from "next";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { EmptyState } from "@/components/EmptyState";
import { PageHero } from "@/components/ui/PageHero";
import { TagIcon } from "@/components/ui/TagIcon";
import { HeroPoints, PromoCard, WhyCard } from "@/components/ui/SidePanels";
import Alert from "@mui/material/Alert";
import Container from "@mui/material/Container";
import TextField from "@mui/material/TextField";
import Landscape from "@mui/icons-material/Landscape";
import LocalCafe from "@mui/icons-material/LocalCafe";
import TempleHindu from "@mui/icons-material/TempleHindu";
import Search from "@mui/icons-material/Search";
import { PlacesMap } from "@/components/ui/PlacesMap";
import { PlacesBrowser } from "@/features/plan/PlacesBrowser";
import { PlaceListCard } from "@/features/home/Destinations";
import { tryFetchContent, type Paginated, type Place } from "@/lib/content-api";
import { districtSlug, fetchDistricts } from "@/features/listings/districts";
import { HOME_CATEGORIES, tagLabel } from "@/lib/categories";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ district?: string }> }): Promise<Metadata> {
  const { district } = await searchParams;
  const name = districtName(district);
  return {
    title: `Places to visit in ${name ?? "Karnataka"}`,
    description: `Places to visit in ${name ? `${name}, Karnataka` : "Karnataka"}. Details are indicative; confirm before you travel.`,
    alternates: { canonical: districtPath(name ? district! : "", "places") },
  };
}

type SP = { page?: string; q?: string; tag?: string; district?: string };

export default async function PlacesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const q = (sp.q ?? "").slice(0, 100);
  const tag = (HOME_CATEGORIES as readonly string[]).includes(sp.tag ?? "") ? sp.tag : undefined;
  const district = districtSlug(sp.district);
  const districts = await fetchDistricts();
  const qs = new URLSearchParams({ page: String(page), pageSize: "12", ...(q ? { q } : {}), ...(tag ? { tag } : {}), ...(district ? { district } : {}) });
  // An API failure shows a notice instead of crashing the page. The cause is in the API server log.
  const res = await tryFetchContent<Paginated<Place>>(`/places?${qs}`);
  const data: Paginated<Place> = res ?? { items: [], page: 1, pageSize: 12, total: 0, totalPages: 1 };
  const href = (p: number) => `/places?${new URLSearchParams({ page: String(p), ...(q ? { q } : {}), ...(tag ? { tag } : {}), ...(district ? { district } : {}) })}`;
  const tagHref = (t?: string) => `/places?${new URLSearchParams({ ...(q ? { q } : {}), ...(t ? { tag: t } : {}), ...(district ? { district } : {}) })}`;

  const items = data.items;
  const total = data.total;

  return (
    <>
      <PageHero size="lg" overlap image={process.env.NEXT_PUBLIC_HERO_IMAGE_URL ?? "/design/hero.jpg"} title="Places in" accent={districtName(district) ?? "Karnataka"}
        subtitle="Hills, waterfalls, lakes, temples and viewpoints amidst coffee estates and misty slopes."
        aside={<HeroPoints items={[
          { icon: <Landscape />, title: "Nature", text: "Peaks and falls" },
          { icon: <LocalCafe />, title: "Coffee", text: "Estate country" },
          { icon: <TempleHindu />, title: "Heritage", text: "Temples and history" },
        ]} />} />
      <Container maxWidth={false} sx={{ px: { lg: "4.4%" }, mt: -8, position: "relative", zIndex: 1, mb: 6 }}>
        <Box component="form" method="get" action="/places" role="search" aria-label="Search places" sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1.4fr 1fr auto" }, alignItems: "center", p: 2, bgcolor: "background.paper", borderRadius: 4, boxShadow: "0 10px 40px rgba(20,40,30,0.18)" }}>
          <TextField key={`d-${district}`} select size="small" name="district" label="District" defaultValue={district} slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
            <option value="">All Karnataka</option>
            {districts.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
          </TextField>
          <TextField key={`q-${q}`} name="q" size="small" label="Search" placeholder="e.g. waterfall, hill, lake" defaultValue={q} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField key={`t-${tag}`} select size="small" name="tag" label="Interest" defaultValue={tag ?? ""} slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
            <option value="">All interests</option>
            {HOME_CATEGORIES.map((t) => <option key={t} value={t}>{tagLabel(t)}</option>)}
          </TextField>
          <Button type="submit" variant="contained" size="large" startIcon={<Search />} sx={{ height: 40, px: 5 }}>Search Places</Button>
        </Box>

        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2, my: 3 }}>
          <Stack direction="row" gap={1} flexWrap="wrap" component="nav" aria-label="Filter by interest">
            {[undefined, ...HOME_CATEGORIES].map((t) => <Chip key={t ?? "all"} component={Link} href={tagHref(t)} clickable variant={tag === t ? "filled" : "outlined"} color={tag === t ? "primary" : "default"} icon={t ? <TagIcon tag={t} /> : undefined} label={t ? tagLabel(t) : "All"} aria-current={tag === t ? "true" : undefined} />)}
          </Stack>
          <Typography variant="body2" color="text.secondary" aria-live="polite">{res ? `${total} ${total === 1 ? "place" : "places"} found` : ""}</Typography>
        </Box>

        <PlacesBrowser
          map={<PlacesMap places={items} />}
          list={
          <Box>
            {!res && <Alert severity="warning" sx={{ mb: 2 }}>We couldn’t load places right now. Please try again shortly.</Alert>}
            {!res ? null : items.length === 0 ? (
              <EmptyState title={q || tag ? "No matches" : "No places published yet"} hint={q || tag ? "Try a different search or clear the filter." : "Attractions appear here once they have been added and reviewed."} />
            ) : (
              <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
                {items.map((p) => <PlaceListCard key={p.slug} place={p} />)}
              </Box>
            )}
            {data.totalPages > 1 && (
              <Box sx={{ display: "flex", gap: 2, justifyContent: "center", alignItems: "center", mt: 4 }} component="nav" aria-label="Pagination">
                <Button component={Link} href={href(page - 1)} disabled={page <= 1}>Previous</Button>
                <Typography variant="body2">Page {data.page} of {data.totalPages}</Typography>
                <Button component={Link} href={href(page + 1)} disabled={page >= data.totalPages}>Next</Button>
              </Box>
            )}
          </Box>
          }
          aside={
          <Stack gap={2}>
            <WhyCard title="Before you go" items={[
              { title: "Check access", text: "Road and entry rules can change with the season." },
              { title: "Start early", text: "Hill views are often clearer in the morning." },
              { title: "Carry rain gear", text: "Monsoon months are wet and trails get slippery." },
            ]} />
            <PromoCard text="Combine places, stays and experiences into one itinerary." />
          </Stack>
          }
        />
      </Container>
    </>
  );
}

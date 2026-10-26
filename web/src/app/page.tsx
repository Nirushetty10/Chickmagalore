import type { Metadata } from "next";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import ArrowForward from "@mui/icons-material/ArrowForward";
import PlayArrow from "@mui/icons-material/PlayArrow";
import TravelExplore from "@mui/icons-material/TravelExplore";
import { EmptyState } from "@/components/EmptyState";
import { PlaceCard } from "@/components/PlaceCard";
import { PageHero } from "@/components/ui/PageHero";
import { PromoCard, WhyCard } from "@/components/ui/SidePanels";
import { CategoryRow } from "@/features/home/CategoryRow";
import { FeaturedCard } from "@/features/home/FeaturedCard";
import { SearchCard } from "@/features/home/SearchCard";
import { ServiceTiles } from "@/features/home/ServiceTiles";
import { tryFetchContent, type Paginated, type Place } from "@/lib/content-api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Chikmagalur: Beyond the Ordinary | Travel Guide, Stays & Free Trip Planner" },
  description: "Plan a trip to Chikmagalur (Chikkamagaluru), Karnataka: places to visit, stays, transport, local experiences and a free itinerary planner.",
  alternates: { canonical: "/" },
};

const video = process.env.NEXT_PUBLIC_HERO_VIDEO_URL;

export default async function HomePage() {
  const [featured, places] = await Promise.all([
    tryFetchContent<Paginated<Place>>("/places?featured=true&pageSize=4"),
    tryFetchContent<Paginated<Place>>("/places?pageSize=4"),
  ]);
  return (
    <>
      <PageHero
        size="lg"
        overlap
        eyebrow="Explore · Discover · Experience"
        title="Chikmagalur"
        accent="Beyond the Ordinary"
        subtitle="Mist-covered hills, coffee-scented trails, serene waterfalls and authentic local experiences in the heart of Karnataka."
        aside={<FeaturedCard items={featured?.items ?? []} />}
      >
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
          <Button component={Link} href="/plan-your-trip" variant="contained" color="secondary" size="large" startIcon={<TravelExplore />} endIcon={<ArrowForward />}>Plan Your Trip</Button>
          {video && <Button href={video} target="_blank" rel="noopener noreferrer" variant="outlined" size="large" startIcon={<PlayArrow />} sx={{ color: "#fff", borderColor: "rgba(255,255,255,.7)" }}>Watch Video</Button>}
        </Box>
      </PageHero>

      <Container maxWidth="lg" sx={{ mt: { xs: -8, md: -9 }, position: "relative", zIndex: 1 }}>
        <SearchCard />
        <CategoryRow />

        <Box component="section" aria-labelledby="places-heading" sx={{ mt: 2 }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", mb: 2, gap: 2, flexWrap: "wrap" }}>
            <Box>
              <Typography variant="overline" color="primary">Places</Typography>
              <Typography id="places-heading" variant="h3" component="h2" sx={{ fontSize: { xs: 28, md: 36 } }}>Places to Visit</Typography>
              <Typography color="text.secondary">Explore destinations in and around Chikmagalur.</Typography>
            </Box>
            <Button component={Link} href="/places" endIcon={<ArrowForward />}>View all places</Button>
          </Box>
          {places && places.items.length > 0 ? (
            <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
              {places.items.map((p) => <PlaceCard key={p.slug} place={p} />)}
            </Box>
          ) : (
            <EmptyState title="Places are on their way" hint="Destinations appear here as soon as they have been added and reviewed." />
          )}
        </Box>

        <Box component="section" aria-labelledby="services-heading" sx={{ mt: 6 }}>
          <Typography variant="overline" color="primary">Plan your journey</Typography>
          <Typography id="services-heading" variant="h3" component="h2" sx={{ fontSize: { xs: 28, md: 36 }, mb: 0.5 }}>Explore Services</Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>Everything you need for a Chikmagalur trip, in one place.</Typography>
          <ServiceTiles />
        </Box>

        <Box sx={{ mt: 6, display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
          <WhyCard title="Why plan with us?" items={[
            { title: "A free, no-account trip planner", text: "Build an itinerary in a minute and see exactly how it was made." },
            { title: "Contact providers directly", text: "Send an enquiry or message on WhatsApp. Nothing is booked and no payment is taken here." },
            { title: "Every listing is reviewed", text: "Listings go live after review. A Verified badge is a separate check by our team." },
          ]} />
          <PromoCard text="Combine places, stays, transport and experiences into one suggested itinerary." />
        </Box>
      </Container>
    </>
  );
}

import { StayCard } from "@/features/listings/StaysIndex";
import { EmptyState } from "@/components/EmptyState";
import type { Metadata } from "next";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import ArrowForward from "@mui/icons-material/ArrowForward";
import PlayArrow from "@mui/icons-material/PlayArrow";
import TravelExplore from "@mui/icons-material/TravelExplore";
import { PageHero } from "@/components/ui/PageHero";
import { Destinations, MapPanel } from "@/features/home/Destinations";
import { CategoryRow } from "@/features/home/CategoryRow";
import { FeaturedCard } from "@/features/home/FeaturedCard";
import { SearchCard } from "@/features/home/SearchCard";
import { ServiceTiles } from "@/features/home/ServiceTiles";
import { tryFetchContent, type Listing, type Paginated, type Place } from "@/lib/content-api";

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
  const list = places?.items ?? [];
  const stays = await tryFetchContent<Paginated<Listing>>("/listings?category=stays&pageSize=4");
  return (
    <>
      <PageHero
        size="lg"
        overlap
        image={process.env.NEXT_PUBLIC_HERO_IMAGE_URL ?? "/design/hero.jpg"}
        eyebrow="Explore · Discover · Experience"
        title="Chikmagalur"
        accent="Beyond the Ordinary"
        subtitle="Mist-covered hills, coffee-scented trails, serene waterfalls and authentic local experiences in the heart of Karnataka."
        aside={<FeaturedCard items={featured?.items ?? []} />}
      >
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
          <Button component={Link} href="/plan-your-trip" variant="contained" color="secondary" size="large" sx={{ borderRadius: 99 }} startIcon={<TravelExplore />} endIcon={<ArrowForward />}>Plan Your Trip</Button>
          {video && <Button href={video} target="_blank" rel="noopener noreferrer" variant="outlined" size="large" startIcon={<PlayArrow />} sx={{ borderRadius: 99, color: "#fff", borderColor: "rgba(255,255,255,.7)" }}>Watch Video</Button>}
        </Box>
      </PageHero>

      <Container maxWidth={false} sx={{ px: { lg: "4.4%" }, mt: -8, position: "relative", zIndex: 1 }}>
        <SearchCard />
        <CategoryRow />
        <Box sx={{ display: "grid", columnGap: 2, mt: { lg: -5 }, gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 260px" } }}>
          <Destinations places={list} />
          <MapPanel places={list} />
        </Box>

        <Box component="section" aria-labelledby="stays-heading" sx={{ mt: 3 }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 1, mb: 1.5 }}>
            <Box>
              <Typography variant="overline" color="primary">Where to stay</Typography>
              <Typography id="stays-heading" variant="h4" component="h2" sx={{ fontSize: 28 }}>Popular Stays</Typography>
              <Typography color="text.secondary">Homestays and resorts amidst coffee estates and misty hills</Typography>
            </Box>
            <Button component={Link} href="/stays" endIcon={<ArrowForward />}>View all stays</Button>
          </Box>
          {stays?.items.length ? (
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "repeat(4, 1fr)" }, mr: { lg: "276px" } }}>
              {stays.items.map((l) => <StayCard key={l.slug} stay={l} compact />)}
            </Box>
          ) : <EmptyState title="Stays are on their way" hint="Stays appear here once they are approved." />}
        </Box>

        <Box component="section" aria-labelledby="services-heading" sx={{ mt: 2, mb: 3 }}>
          <Typography variant="overline" color="primary">Plan your journey</Typography>
          <Typography id="services-heading" variant="h4" component="h2" sx={{ fontSize: 26 }}>Explore Services</Typography>
          <Typography color="text.secondary" sx={{ mb: 1.5 }}>Everything you need for a perfect Chikmagalur trip</Typography>
          <ServiceTiles />
        </Box>
      </Container>
    </>
  );
}

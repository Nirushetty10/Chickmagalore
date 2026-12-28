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
  const list = places?.items ?? [];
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

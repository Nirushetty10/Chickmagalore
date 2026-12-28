import type { Metadata } from "next";
import Link from "next/link";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import OpenInNew from "@mui/icons-material/OpenInNew";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import Schedule from "@mui/icons-material/Schedule";
import { ListingCard } from "@/components/ListingCard";
import { Crumbs } from "@/components/ui/Crumbs";
import { NearbyPlaces, type NearbyPlace } from "@/components/ui/NearbyPlaces";
import { ImageCarousel } from "@/components/ui/ImageCarousel";
import { placeImages } from "@/lib/place-images";
import { PageHero } from "@/components/ui/PageHero";
import { PromoCard } from "@/components/ui/SidePanels";
import { TagIcon } from "@/components/ui/TagIcon";
import { FavoriteButton } from "@/features/favorites/FavoriteButton";
import { fetchContent, tryFetchContent, type Listing, type Place } from "@/lib/content-api";
import { tagLabel } from "@/lib/categories";
import { formatVisit } from "@/lib/format";
import { mapsUrl } from "@/lib/maps";
import { SITE_URL, metaDescription, safeJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };
type Nearby = { places: NearbyPlace[]; listings: Listing[] };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const place = await fetchContent<Place>(`/places/${encodeURIComponent(slug)}`);
  return { title: place.name, description: metaDescription(place.overview), alternates: { canonical: `/places/${place.slug}` }, openGraph: place.imageUrl ? { images: [place.imageUrl] } : undefined };
}

export default async function PlacePage({ params }: Props) {
  const { slug } = await params;
  const place = await fetchContent<Place>(`/places/${encodeURIComponent(slug)}`);
  const nearby = await tryFetchContent<Nearby>(`/places/${encodeURIComponent(slug)}/nearby`);
  // Only fields we hold are emitted; nothing is invented.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TouristAttraction",
    name: place.name,
    url: `${SITE_URL}/places/${place.slug}`,
    ...(place.overview ? { description: place.overview } : {}),
    ...(place.latitude && place.longitude ? { geo: { "@type": "GeoCoordinates", latitude: place.latitude, longitude: place.longitude } } : {}),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <PageHero
        size="lg"
        image={place.imageUrl}
        top={<Crumbs light items={[{ label: "Home", href: "/" }, { label: "Places", href: "/places" }, { label: place.name }]} />}
        title={place.name}
        subtitle={place.area ?? undefined}
      >
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
          {place.tags.map((t) => <Chip key={t} icon={<TagIcon tag={t} />} label={tagLabel(t)} sx={{ bgcolor: "rgba(255,255,255,.92)" }} />)}
          <FavoriteButton attractionSlug={place.slug} label={place.name} redirectTo={`/places/${place.slug}`} />
        </Box>
      </PageHero>

      <Container maxWidth="lg" sx={{ py: 4 }}>
        {placeImages(place).length > 1 && (
          <Box sx={{ mb: 4, borderRadius: 4, overflow: "hidden" }}>
            <ImageCarousel images={placeImages(place)} alt={place.imageAlt ?? place.name} height={{ xs: 240, md: 460 }} dots />
          </Box>
        )}
        {(place.visitMinutes || place.area) && (
          <Box sx={{ display: "flex", gap: 4, flexWrap: "wrap", p: 2.5, mb: 4, bgcolor: "background.paper", borderRadius: 4, boxShadow: "0 2px 14px rgba(28,40,34,0.08)" }}>
            {place.visitMinutes && <Fact icon={<Schedule />} label="Visit duration" value={formatVisit(place.visitMinutes)} />}
            {place.area && <Fact icon={<PlaceOutlined />} label="Area" value={place.area} />}
          </Box>
        )}

        <Box sx={{ display: "grid", gap: 4, gridTemplateColumns: { xs: "1fr", md: "minmax(0,1fr) 320px" }, alignItems: "start" }}>
          <Box>
            <Typography variant="h4" component="h2" gutterBottom>Overview</Typography>
            {place.overview ? <Typography sx={{ whiteSpace: "pre-line" }}>{place.overview}</Typography> : <Typography color="text.secondary">An overview has not been added yet.</Typography>}
            {place.accessNote && <Alert severity="warning" sx={{ mt: 3 }}><strong>Good to know:</strong> {place.accessNote}</Alert>}
            {place.lastVerifiedAt && (
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 3 }}>
                Last verified {new Date(place.lastVerifiedAt).toLocaleDateString("en-IN")}{place.sourceNote ? ` · Source: ${place.sourceNote}` : ""}
              </Typography>
            )}
          </Box>
          <Box sx={{ display: "grid", gap: 3 }}>
            {place.latitude && place.longitude && (
              <Box sx={{ p: 3, bgcolor: "background.paper", borderRadius: 4, boxShadow: "0 2px 14px rgba(28,40,34,0.08)" }}>
                <Typography variant="h6" component="h2" gutterBottom>Location</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{[place.area, place.destination.name].filter(Boolean).join(", ")}</Typography>
                <Button href={mapsUrl(place.latitude, place.longitude)} target="_blank" rel="noopener noreferrer" variant="outlined" endIcon={<OpenInNew />}>Open in Google Maps</Button>
              </Box>
            )}
            <PromoCard title={`Add ${place.name} to your trip`} text="Include it in a free itinerary with stays, transport and experiences." cta="Open Trip Planner" />
          </Box>
        </Box>

        <NearbyPlaces places={nearby?.places ?? []} />
        {nearby && nearby.listings.length > 0 && (
          <Box component="section" sx={{ mt: 5 }}>
            <Typography variant="h5" component="h2" sx={{ mb: 2 }}>Stays and experiences in this area</Typography>
            <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "repeat(3, 1fr)" } }}>{nearby.listings.map((l) => <ListingCard key={l.slug} listing={l} />)}</Box>
            <Button component={Link} href="/stays" sx={{ mt: 2 }}>Browse all stays</Button>
          </Box>
        )}
      </Container>
    </>
  );
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <Box sx={{ display: "flex", gap: 1.5, alignItems: "center" }}>
      <Box aria-hidden sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: "secondary.light", color: "primary.dark", display: "grid", placeItems: "center" }}>{icon}</Box>
      <Box><Typography variant="caption" color="text.secondary">{label}</Typography><Typography fontWeight={600}>{value}</Typography></Box>
    </Box>
  );
}

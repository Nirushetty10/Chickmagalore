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
import { ListingCard } from "@/components/ListingCard";
import { Crumbs } from "@/components/ui/Crumbs";
import { NearbyPlaces, type NearbyPlace } from "@/components/ui/NearbyPlaces";
import { placeImages } from "@/lib/place-images";
import { AddToPlanButton } from "@/features/plan/PlanButtons";
import { PlacesMap } from "@/components/ui/PlacesMap";
import { PhotoMosaic } from "@/components/ui/PhotoMosaic";
import { SERIF } from "@/theme";
import { visitFacts } from "@/lib/visit-facts";
import { distanceLabel } from "@/lib/distance";
import { TagIcon } from "@/components/ui/TagIcon";
import { FavoriteButton } from "@/features/favorites/FavoriteButton";
import { fetchContent, tryFetchContent, type Listing, type Place } from "@/lib/content-api";
import { tagLabel } from "@/lib/categories";
import { formatVisit } from "@/lib/format";
import { mapsUrl } from "@/lib/maps";
import { SITE_URL, metaDescription, safeJsonLd } from "@/lib/seo";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };
type NearStay = Listing & { distanceKm: number; driveMinutes: number | null };
type Nearby = { places: NearbyPlace[]; stays: NearStay[]; transport: Listing[] };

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
  const facts = [["Visit time", place.visitMinutes ? formatVisit(place.visitMinutes) : ""], ...visitFacts(place).filter(([l]) => ["Hours", "Effort", "Family friendly"].includes(l))].filter(([, v]) => v);
  const practical = visitFacts(place).filter(([l]) => ["Closed on", "Parking and last walk"].includes(l));
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <Container maxWidth="lg" sx={{ py: 3 }}>
        <Crumbs items={[{ label: "Home", href: "/" }, { label: "Places", href: "/places" }, { label: place.name }]} />
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 2, my: 2 }}>
          <Box>
            <Typography variant="h1" sx={{ fontSize: { xs: 36, md: 56 }, lineHeight: 1.05 }}>{place.name}</Typography>
            <Typography color="text.secondary" sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 1 }}><PlaceOutlined fontSize="small" aria-hidden />{[place.area, place.destination.name].filter(Boolean).join(", ")}</Typography>
          </Box>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <AddToPlanButton place={{ id: place.id, slug: place.slug, name: place.name }} />
            <FavoriteButton attractionSlug={place.slug} label={place.name} redirectTo={`/places/${place.slug}`} />
          </Box>
        </Box>
        <PhotoMosaic images={placeImages(place)} alt={place.name} />
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 2 }}>
          {place.tags.map((t) => <Chip key={t} icon={<TagIcon tag={t} />} label={tagLabel(t)} variant="outlined" />)}
        </Box>

        <Box sx={{ display: "grid", gap: { xs: 3, md: 6 }, gridTemplateColumns: { xs: "1fr", md: "minmax(0,1fr) 340px" }, alignItems: "start", mt: 4 }}>
          <Box>
            {facts.length > 0 && (
              <Box component="dl" sx={{ display: "flex", flexWrap: "wrap", columnGap: 6, rowGap: 2, m: 0, pb: 3, mb: 3, borderBottom: 1, borderColor: "divider" }}>
                {facts.map(([label, value]) => (
                  <Box key={label}>
                    <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
                    <Typography component="dd" sx={{ m: 0, fontFamily: SERIF, fontSize: 24 }}>{value}</Typography>
                  </Box>
                ))}
              </Box>
            )}
            <Typography variant="h4" component="h2" gutterBottom>Overview</Typography>
            {place.overview ? <Typography sx={{ whiteSpace: "pre-line", fontSize: 17, lineHeight: 1.75 }}>{place.overview}</Typography> : <Typography color="text.secondary">An overview has not been added yet.</Typography>}

            {!!place.bestMonths?.length && (
              <Box sx={{ mt: 4 }}>
                <Typography variant="h5" component="h2" gutterBottom>When to go</Typography>
                <Box component="ul" aria-label="Best months are highlighted" sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(6, 1fr)", sm: "repeat(12, 1fr)" }, gap: 0.5, p: 0, m: 0, listStyle: "none" }}>
                  {MONTHS.map((m, i) => {
                    const best = place.bestMonths!.includes(i + 1);
                    return <Box component="li" key={m} aria-label={best ? `${m}, recommended` : m} sx={{ py: 1.25, textAlign: "center", borderRadius: 2, fontSize: 13, fontWeight: best ? 700 : 400, bgcolor: best ? "primary.main" : "action.hover", color: best ? "#fff" : "text.secondary" }}>{m}</Box>;
                  })}
                </Box>
              </Box>
            )}

            {(practical.length > 0 || place.accessNote) && (
              <Box sx={{ mt: 4 }}>
                <Typography variant="h5" component="h2" gutterBottom>Before you go</Typography>
                {practical.map(([label, value]) => <Typography key={label} sx={{ mb: 1.5 }}><strong>{label}:</strong> {value}</Typography>)}
                {place.accessNote && <Alert severity="warning">{place.accessNote}</Alert>}
              </Box>
            )}
            {place.lastVerifiedAt && (
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 3 }}>
                Last verified {new Date(place.lastVerifiedAt).toLocaleDateString("en-IN")}{place.sourceNote ? ` · Source: ${place.sourceNote}` : ""}
              </Typography>
            )}
          </Box>

          <Box sx={{ position: { md: "sticky" }, top: 96, p: 2, bgcolor: "background.paper", borderRadius: 5, boxShadow: "0 2px 14px rgba(28,40,34,0.08)" }}>
            {place.latitude && place.longitude && (
              <>
                <PlacesMap places={[place]} height={260} />
                <Button fullWidth href={mapsUrl(place.latitude, place.longitude)} target="_blank" rel="noopener noreferrer" variant="outlined" endIcon={<OpenInNew />} sx={{ my: 1.5 }}>Open in Google Maps</Button>
              </>
            )}
            <Button fullWidth component={Link} href="/plan-your-trip" variant="contained" size="large">Open Trip Planner</Button>
          </Box>
        </Box>

        <NearbyPlaces places={nearby?.places ?? []} />
        {[
          { title: "Suggested stays", items: nearby?.stays ?? [], href: "/stays", more: "Browse all stays" },
          { title: "Transport serving this district", items: nearby?.transport ?? [], href: "/transport", more: "Browse all transport" },
        ].filter((group) => group.items.length > 0).map((group) => (
          <Box component="section" key={group.title} sx={{ mt: 5 }}>
            <Typography variant="h5" component="h2" sx={{ mb: 2 }}>{group.title}</Typography>
            <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
              {group.items.map((l) => (
                <Box key={l.slug}>
                  <ListingCard listing={l} distance={"distanceKm" in l ? distanceLabel(l as NearStay) : ""} />
                </Box>
              ))}
            </Box>
            <Button component={Link} href={group.href} sx={{ mt: 2 }}>{group.more}</Button>
          </Box>
        ))}
      </Container>
    </>
  );
}

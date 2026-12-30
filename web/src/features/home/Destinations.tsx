import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import Typography from "@mui/material/Typography";
import ArrowForward from "@mui/icons-material/ArrowForward";
import Schedule from "@mui/icons-material/Schedule";
import { AddToPlanButton } from "@/features/plan/PlanButtons";
import { EmptyState } from "@/components/EmptyState";
import { ImageCarousel } from "@/components/ui/ImageCarousel";
import { placeImages } from "@/lib/place-images";
import { TagIcon } from "@/components/ui/TagIcon";
import { FavoriteButton } from "@/features/favorites/FavoriteButton";
import { formatVisit } from "@/lib/format";
import { tagLabel } from "@/lib/categories";
import { metaDescription } from "@/lib/seo";
import type { Place } from "@/lib/content-api";

type Item = Pick<Place, "slug" | "name" | "overview" | "visitMinutes" | "tags" | "imageUrl" | "imageAlt" | "latitude" | "longitude" | "area" | "gallery"> & { id?: string };

const href = (p: Item) => `/places/${p.slug}`;

export function Destinations({ places, where = "Karnataka", allHref = "/places" }: { places: Item[]; where?: string; allHref?: string }) {
  return (
    <Box component="section" aria-labelledby="places-heading">
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 1, mb: 1.5 }}>
        <Box>
          <Typography variant="overline" color="primary">Top places</Typography>
          <Typography id="places-heading" variant="h4" component="h2" sx={{ fontSize: 28 }}>Popular Destinations</Typography>
          <Typography color="text.secondary">Explore the most beautiful and unique places in {where}</Typography>
        </Box>
        <Button component={Link} href={allHref} endIcon={<ArrowForward />}>View all places</Button>
      </Box>
      {places.length === 0 ? <EmptyState title="Places are on their way" hint="Destinations appear here once added and reviewed." /> : (
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
          {places.map((p) => (
            <Card key={p.slug} sx={{ position: "relative" }}>
              <Link href={href(p)} style={{ color: "inherit", textDecoration: "none" }}>
                <ImageCarousel images={placeImages(p)} alt={p.imageAlt ?? p.name} height={120} />
                <Box sx={{ p: 1.5 }}>
                  <Typography variant="h6" component="h3" noWrap sx={{ fontSize: 18 }}>{p.name}</Typography>
                  <Typography variant="body2" color="text.secondary" noWrap>{metaDescription(p.overview, 60)}</Typography>
                  <Box sx={{ display: "flex", gap: 2, mt: 1, fontSize: 13, color: "text.secondary", "& svg": { fontSize: 16, mr: 0.5, verticalAlign: "text-bottom" } }}>
                    {p.visitMinutes && <span><Schedule />{formatVisit(p.visitMinutes)}</span>}
                    {p.tags[0] && <span><TagIcon tag={p.tags[0]} />{tagLabel(p.tags[0])}</span>}
                  </Box>
                </Box>
              </Link>
              {p.id && <Box sx={{ px: 1.5, pb: 1.5 }}><AddToPlanButton place={{ id: p.id, slug: p.slug, name: p.name }} /></Box>}
              <Box sx={{ position: "absolute", top: 8, right: 8 }}><FavoriteButton variant="icon" attractionSlug={p.slug} label={p.name} redirectTo={href(p)} /></Box>
            </Card>
          ))}
        </Box>
      )}
    </Box>
  );
}

/** Illustrated map: pins are placed from stored coordinates, no map library or API key. */
export function MapPanel({ places, flush = false, base = "/places" }: { places: Pick<Item, "slug" | "name" | "latitude" | "longitude" | "imageUrl">[]; flush?: boolean; base?: string }) {
  const town = { latitude: 13.32, longitude: 75.77 };
  const pins = places.filter((p) => p.latitude && p.longitude).map((p) => ({ p, lat: Number(p.latitude), lng: Number(p.longitude) }));
  const lats = [town.latitude, ...pins.map((x) => x.lat)], lngs = [town.longitude, ...pins.map((x) => x.lng)];
  const pos = (lat: number, lng: number) => ({
    left: `${20 + (60 * (lng - Math.min(...lngs))) / (Math.max(...lngs) - Math.min(...lngs) || 1)}%`,
    top: `${75 - (60 * (lat - Math.min(...lats))) / (Math.max(...lats) - Math.min(...lats) || 1)}%`,
  });
  return (
    <Box aria-label="Map of places" sx={{ position: "relative", minHeight: flush ? 340 : 280, mt: flush ? 0 : { xs: 2, lg: 0 }, borderRadius: 4, overflow: "hidden", bgcolor: "#D9EBD3", backgroundImage: "linear-gradient(35deg, transparent 48%, #F3E3A6 49% 50%, transparent 51%)" }}>
      {pins.map(({ p, lat, lng }) => (
        <Box key={p.slug} component={Link} href={`${base}/${p.slug}`} title={p.name} sx={{ position: "absolute", ...pos(lat, lng), transform: "translate(-50%,-50%)", textAlign: "center", textDecoration: "none", color: "text.primary", fontSize: 11, fontWeight: 600 }}>
          <Box sx={{ width: 36, height: 36, mx: "auto", borderRadius: "50%", border: "3px solid #fff", boxShadow: 2, background: p.imageUrl ? `url("${p.imageUrl}") center/cover` : "#3F7C5C" }} />
          {p.name}
        </Box>
      ))}
      <Typography variant="caption" fontWeight={700} sx={{ position: "absolute", ...pos(town.latitude, town.longitude), transform: "translate(-50%,0)" }}>● Chikmagalur</Typography>
      <Button component={Link} href="/explore" variant="contained" size="small" endIcon={<ArrowForward />} sx={{ position: "absolute", bottom: 14, left: "50%", transform: "translateX(-50%)", whiteSpace: "nowrap" }}>View Interactive Map</Button>
    </Box>
  );
}

/** Listing card in the Stays design style: photo, title, area, summary and tag chips. */
export function PlaceListCard({ place: p }: { place: Item & { featured?: boolean; id?: string; destination?: { name: string } | null } }) {
  return (
    <Card sx={{ position: "relative" }}>
      <Link href={href(p)} style={{ color: "inherit", textDecoration: "none" }}>
        <ImageCarousel images={placeImages(p)} alt={p.imageAlt ?? p.name} height={{ xs: 160, md: 180 }} />
        <Box sx={{ p: 1.75 }}>
          <Typography variant="h6" component="h2" sx={{ fontSize: 19 }}>{p.name}</Typography>
          {(p.area || p.destination) && <Typography variant="body2" color="text.secondary"><PlaceOutlined sx={{ fontSize: 16, mr: 0.5, verticalAlign: "text-bottom" }} />{[p.area, p.destination?.name].filter(Boolean).join(", ")}</Typography>}
          <Typography variant="body2" color="text.secondary" sx={{ my: 0.75 }}>{metaDescription(p.overview, 100)}</Typography>
          <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
            {p.visitMinutes && <Chip size="small" icon={<Schedule />} label={formatVisit(p.visitMinutes)} />}
            {p.tags.slice(0, 3).map((t) => <Chip key={t} size="small" label={tagLabel(t)} sx={{ bgcolor: "secondary.light", color: "primary.dark" }} />)}
          </Box>
        </Box>
      </Link>
      {p.id && <Box sx={{ px: 1.75, pb: 1.5 }}><AddToPlanButton place={{ id: p.id, slug: p.slug, name: p.name }} /></Box>}
      {p.featured && <Chip size="small" label="Featured" sx={{ position: "absolute", top: 12, left: 12, bgcolor: "secondary.main", color: "primary.dark", fontWeight: 600 }} />}
      <Box sx={{ position: "absolute", top: 8, right: 8 }}><FavoriteButton variant="icon" attractionSlug={p.slug} label={p.name} redirectTo={href(p)} /></Box>
    </Card>
  );
}

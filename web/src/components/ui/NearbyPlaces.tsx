import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Landscape from "@mui/icons-material/Landscape";
import NearMe from "@mui/icons-material/NearMe";
import Schedule from "@mui/icons-material/Schedule";
import { distanceLabel } from "@/lib/distance";
import { formatVisit } from "@/lib/format";
import { FavoriteButton } from "@/features/favorites/FavoriteButton";
import type { Place } from "@/lib/content-api";
import { MediaCard } from "./MediaCard";

export type NearbyPlace = Place & { distanceKm: number; driveMinutes?: number | null };

/** Road distance and drive time where known, otherwise a labelled straight line. */
export function NearbyPlaces({ places, title = "Suggested places" }: { places: NearbyPlace[]; title?: string }) {
  if (places.length === 0) return null;
  return (
    <Box component="section" sx={{ mt: 5 }}>
      <Typography variant="h5" component="h2">{title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{places.every((p) => p.driveMinutes != null) ? "Road distances; actual drive time varies with traffic and weather." : "Distances marked “straight line” are not road distances."}</Typography>
      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
        {places.map((p) => (
          <MediaCard key={p.slug} href={`/places/${p.slug}`} title={p.name} imageUrl={p.imageUrl} imageAlt={p.imageAlt} fallbackIcon={<Landscape />} imageHeight={120}
            chips={[{ icon: <NearMe />, label: distanceLabel(p) }, ...(p.visitMinutes ? [{ icon: <Schedule />, label: formatVisit(p.visitMinutes) }] : [])]}
            favorite={<FavoriteButton variant="icon" attractionSlug={p.slug} label={p.name} redirectTo={`/places/${p.slug}`} />} />
        ))}
      </Box>
    </Box>
  );
}

import Landscape from "@mui/icons-material/Landscape";
import Schedule from "@mui/icons-material/Schedule";
import { FavoriteButton } from "@/features/favorites/FavoriteButton";
import { metaDescription } from "@/lib/seo";
import { formatVisit } from "@/lib/format";
import { tagLabel } from "@/lib/categories";
import type { Place } from "@/lib/content-api";
import { MediaCard } from "./ui/MediaCard";
import { TagIcon } from "./ui/TagIcon";

/** Shows only what is stored: no ratings, durations or tags are invented. */
export function PlaceCard({ place, badge }: { place: Pick<Place, "slug" | "name" | "overview" | "area" | "visitMinutes" | "tags" | "imageUrl" | "imageAlt" | "featured">; badge?: string }) {
  const first = place.tags[0];
  return (
    <MediaCard
      href={`/places/${place.slug}`}
      title={place.name}
      imageUrl={place.imageUrl}
      imageAlt={place.imageAlt}
      fallbackIcon={<Landscape />}
      badge={badge ?? (place.featured ? "Must Visit" : undefined)}
      location={place.area}
      description={metaDescription(place.overview, 90)}
      chips={[...(place.visitMinutes ? [{ icon: <Schedule />, label: formatVisit(place.visitMinutes) }] : []), ...(first ? [{ icon: <TagIcon tag={first} />, label: tagLabel(first) }] : [])]}
      favorite={<FavoriteButton variant="icon" attractionSlug={place.slug} label={place.name} redirectTo={`/places/${place.slug}`} />}
    />
  );
}

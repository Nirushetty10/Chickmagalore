import DirectionsCar from "@mui/icons-material/DirectionsCar";
import Groups from "@mui/icons-material/Groups";
import Hiking from "@mui/icons-material/Hiking";
import Hotel from "@mui/icons-material/Hotel";
import { FavoriteButton } from "@/features/favorites/FavoriteButton";
import { metaDescription } from "@/lib/seo";
import { priceParts } from "@/lib/price";
import type { Listing } from "@/lib/content-api";
import { MediaCard } from "./ui/MediaCard";

const ICON: Record<string, React.ReactNode> = { stays: <Hotel />, transport: <DirectionsCar />, activities: <Hiking /> };
const SEATS: Record<string, string> = { stays: "guests", transport: "seats", activities: "people" };

type Props = Pick<Listing, "slug" | "name" | "subtype" | "shortDescription" | "area" | "capacity" | "priceFrom" | "priceBasis" | "currency" | "verifiedAt" | "imageUrl" | "imageAlt" | "category">;

/** Shows only provider-supplied facts. There are no ratings: the site has no review system yet. */
export function ListingCard({ listing: l }: { listing: Props }) {
  const price = priceParts(l.priceFrom, l.priceBasis, l.currency);
  return (
    <MediaCard
      href={`/listings/${l.slug}`}
      title={l.name}
      imageUrl={l.imageUrl}
      imageAlt={l.imageAlt}
      fallbackIcon={ICON[l.category.slug] ?? <Hotel />}
      badge={l.subtype ?? undefined}
      verified={!!l.verifiedAt}
      location={l.area}
      description={metaDescription(l.shortDescription, 100)}
      chips={l.capacity ? [{ icon: <Groups />, label: `Up to ${l.capacity} ${SEATS[l.category.slug] ?? "people"}` }] : []}
      price={price?.amount}
      priceNote={price ? `${price.basis} (indicative)` : undefined}
      favorite={<FavoriteButton variant="icon" listingSlug={l.slug} label={l.name} redirectTo={`/listings/${l.slug}`} />}
    />
  );
}

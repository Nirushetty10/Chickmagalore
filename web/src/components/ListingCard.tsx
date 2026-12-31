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
export function ListingCard({ listing: l, distance }: {
  listing: Props;
  /** Gives the short card used beside suggested places: same photo height and rows. */
  distance?: string;
}) {
  const price = priceParts(l.priceFrom, l.priceBasis, l.currency);
  const compact = distance !== undefined;
  return (
    <MediaCard
      imageHeight={compact ? 120 : undefined}
      href={`/listings/${l.slug}`}
      title={l.name}
      imageUrl={l.imageUrl}
      imageAlt={l.imageAlt}
      fallbackIcon={ICON[l.category.slug] ?? <Hotel />}
      badge={compact ? [l.subtype, l.verifiedAt && "Verified"].filter(Boolean).join(" · ") || undefined : (l.subtype ?? undefined)}
      verified={!compact && !!l.verifiedAt}
      location={compact ? null : l.area}
      description={compact ? null : metaDescription(l.shortDescription, 100)}
      chips={compact ? (distance ? [{ label: distance }] : []) : l.capacity ? [{ icon: <Groups />, label: `Up to ${l.capacity} ${SEATS[l.category.slug] ?? "people"}` }] : []}
      price={price?.amount}
      priceNote={price ? (compact ? price.basis : `${price.basis} (indicative)`) : undefined}
      favorite={<FavoriteButton variant="icon" listingSlug={l.slug} label={l.name} redirectTo={`/listings/${l.slug}`} />}
    />
  );
}

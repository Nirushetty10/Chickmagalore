import { ImageCarousel } from "@/components/ui/ImageCarousel";
import { placeImages } from "@/lib/place-images";
import type { Metadata } from "next";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Call from "@mui/icons-material/Call";
import ChatBubbleOutline from "@mui/icons-material/ChatBubbleOutline";
import Groups from "@mui/icons-material/Groups";
import OpenInNew from "@mui/icons-material/OpenInNew";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import VerifiedIcon from "@mui/icons-material/Verified";
import WhatsApp from "@mui/icons-material/WhatsApp";
import { Crumbs } from "@/components/ui/Crumbs";
import { NearbyPlaces, type NearbyPlace } from "@/components/ui/NearbyPlaces";
import { PromoCard } from "@/components/ui/SidePanels";
import { EnquiryForm } from "@/features/enquiries/EnquiryForm";
import { FavoriteButton } from "@/features/favorites/FavoriteButton";
import { TrackedButton, ViewPing } from "@/features/listings/Tracking";
import { fetchContent, tryFetchContent, type Listing } from "@/lib/content-api";
import { mapsUrl } from "@/lib/maps";
import { priceParts } from "@/lib/price";
import { SITE_URL, metaDescription, safeJsonLd } from "@/lib/seo";
import { whatsappUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
const CARD = { bgcolor: "background.paper", borderRadius: 4, boxShadow: "0 2px 14px rgba(28,40,34,0.08)" } as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const l = await fetchContent<Listing>(`/listings/${encodeURIComponent(slug)}`);
  return { title: `${l.name} · ${l.category.name}`, description: metaDescription(l.shortDescription ?? l.description), alternates: { canonical: `/listings/${l.slug}` }, openGraph: l.imageUrl ? { images: [l.imageUrl] } : undefined };
}

export default async function ListingPage({ params }: Props) {
  const { slug } = await params;
  const l = await fetchContent<Listing>(`/listings/${encodeURIComponent(slug)}`);
  const nearby = await tryFetchContent<{ places: NearbyPlace[] }>(`/listings/${encodeURIComponent(slug)}/nearby`);
  const url = `${SITE_URL}/listings/${l.slug}`;
  const price = priceParts(l.priceFrom, l.priceBasis, l.currency);
  // Public listing info only; nothing about the traveler goes into the link.
  const wa = l.whatsappPhone ? whatsappUrl(l.whatsappPhone, `Hi, I found "${l.name}" on our Chikmagalur guide and would like to ask about it. ${url}`) : null;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: l.name,
    url,
    ...(l.description ? { description: l.description } : {}),
    ...(l.address ? { address: l.address } : {}),
    ...(l.contactPhone ? { telephone: l.contactPhone } : {}),
  };
  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      <ViewPing slug={l.slug} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <Crumbs items={[{ label: "Home", href: "/" }, { label: l.category.name, href: `/${l.category.slug}` }, { label: l.name }]} />

      <Box sx={{ mt: 2, height: { xs: 220, md: 380 }, borderRadius: 4, overflow: "hidden", position: "relative", background: l.imageUrl ? undefined : "linear-gradient(135deg,#BFE3CB 0%,#7FB696 55%,#3F7C5C 100%)" }}>
                {l.imageUrl && <ImageCarousel images={placeImages(l)} alt={l.imageAlt ?? ""} height="100%" dots />}
        <Box sx={{ position: "absolute", top: 12, right: 12 }}><FavoriteButton listingSlug={l.slug} label={l.name} redirectTo={`/listings/${l.slug}`} /></Box>
      </Box>

      <Box sx={{ mt: 3, display: "grid", gap: 4, gridTemplateColumns: { xs: "1fr", md: "minmax(0,1fr) 340px" }, alignItems: "start" }}>
        <Box>
          <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
            <Typography variant="h3" component="h1" sx={{ fontSize: { xs: 30, md: 40 } }}>{l.name}</Typography>
            {l.verifiedAt && <Chip icon={<VerifiedIcon />} color="success" label="Verified by us" />}
          </Box>
          <Typography color="text.secondary" sx={{ mt: 0.5, display: "flex", alignItems: "center", gap: 0.5, flexWrap: "wrap" }}>
            <PlaceOutlined sx={{ fontSize: 18 }} aria-hidden /> {[l.area, l.address].filter(Boolean).join(" · ") || "Chikmagalur"} · by {l.business.name}
          </Typography>
          <Box sx={{ display: "flex", gap: 1, mt: 2, flexWrap: "wrap" }}>
            {l.subtype && <Chip label={l.subtype} sx={{ bgcolor: "secondary.light", color: "primary.dark" }} />}
            {l.capacity && <Chip icon={<Groups />} label={`Up to ${l.capacity}`} sx={{ bgcolor: "secondary.light", color: "primary.dark" }} />}
          </Box>

          {l.description && (
            <Box sx={{ mt: 4 }}>
              <Typography variant="h5" component="h2" gutterBottom>About</Typography>
              <Typography sx={{ whiteSpace: "pre-line" }}>{l.description}</Typography>
            </Box>
          )}
          {l.latitude && l.longitude && (
            <Box sx={{ mt: 4 }}>
              <Typography variant="h5" component="h2" gutterBottom>Location</Typography>
              <Button href={mapsUrl(l.latitude, l.longitude)} target="_blank" rel="noopener noreferrer" variant="outlined" endIcon={<OpenInNew />}>Open in Google Maps</Button>
            </Box>
          )}
          <NearbyPlaces places={nearby?.places ?? []} title="Places near this listing" />
          <Box id="enquire" sx={{ mt: 5, p: { xs: 2, md: 3 }, ...CARD }}>
            <EnquiryForm listingSlug={l.slug} listingName={l.name} />
          </Box>
        </Box>

        <Box sx={{ display: "grid", gap: 3, position: { md: "sticky" }, top: { md: 90 } }}>
          <Box sx={{ p: 3, ...CARD }}>
            {price ? (
              <Typography component="p" sx={{ fontSize: 28, fontWeight: 700 }}>{price.amount}<Typography component="span" color="text.secondary"> {price.basis}</Typography></Typography>
            ) : (
              <Typography fontWeight={600}>Price on request</Typography>
            )}
            <Typography variant="caption" color="text.secondary">Indicative price supplied by the provider</Typography>
            <Box sx={{ display: "grid", gap: 1.25, mt: 2 }}>
              <Button href="#enquire" variant="contained" size="large" startIcon={<ChatBubbleOutline />}>Send Enquiry</Button>
              {wa && <TrackedButton slug={l.slug} type="WHATSAPP_CLICK" href={wa} target="_blank" rel="noopener noreferrer" variant="outlined" size="large" startIcon={<WhatsApp />}>Message on WhatsApp</TrackedButton>}
              {l.contactPhone && <TrackedButton slug={l.slug} type="CALL_CLICK" href={`tel:${l.contactPhone}`} variant="outlined" size="large" startIcon={<Call />}>Call {l.contactPhone}</TrackedButton>}
            </Box>
            <Box component="ul" sx={{ m: 0, mt: 2, pl: 2.5, color: "text.secondary", fontSize: 13 }}>
              <li>You contact the provider directly.</li>
              <li>Nothing is booked or paid on this site.</li>
              <li>Confirm availability and the final price with them.</li>
            </Box>
          </Box>
          <PromoCard title="Add to your trip" text={`Include ${l.name} in a free itinerary with places and experiences.`} />
        </Box>
      </Box>
      <Alert severity="info" sx={{ mt: 4 }}>Details are supplied by the provider and are indicative. Contacting a provider is an enquiry, not a booking.</Alert>
    </Container>
  );
}

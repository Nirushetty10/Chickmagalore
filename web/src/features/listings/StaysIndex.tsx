import { districtName } from "@/lib/districts";
import Link from "next/link";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Hotel from "@mui/icons-material/Hotel";
import LocalCafe from "@mui/icons-material/LocalCafe";
import DirectionsCar from "@mui/icons-material/DirectionsCar";
import Park from "@mui/icons-material/Park";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import Search from "@mui/icons-material/Search";
import Star from "@mui/icons-material/Star";
import { EmptyState } from "@/components/EmptyState";
import { ImageCarousel } from "@/components/ui/ImageCarousel";
import { placeImages } from "@/lib/place-images";
import { PageHero } from "@/components/ui/PageHero";
import { HeroPoints, PromoCard, WhyCard } from "@/components/ui/SidePanels";
import { FavoriteButton } from "@/features/favorites/FavoriteButton";
import { MapPanel } from "@/features/home/Destinations";
import { tryFetchContent, type Listing, type Paginated } from "@/lib/content-api";
import { districtSlug, fetchDistricts } from "@/features/listings/districts";
import { priceParts } from "@/lib/price";
import { metaDescription } from "@/lib/seo";

export type StaysParams = Partial<Record<"district" | "page" | "q" | "area" | "guests" | "type" | "maxPrice" | "sort" | "verified", string>>;

const FORM = "listing-search";

/** Everything that differs between the two listing pages. */
const PAGES = {
  stays: {
    types: ["Homestay", "Resort", "Hotel", "Cottage"], prices: ["2000", "3500", "5000", "8000"],
    eyebrow: "Stays", title: "Stay in", subtitle: "Cozy homestays, scenic resorts and unique stays amidst coffee estates and misty hills.",
    typeLabel: "Property type", location: "Location", guests: "Guests", search: "Search Stays", noun: ["property", "properties"], many: "stays",
    why: "Why Book with Us?", promo: "Combine stays, places and experiences for the perfect Chikmagalur itinerary.",
    points: [{ icon: <Park />, title: "Nature Stays", text: "Amidst green hills" }, { icon: <LocalCafe />, title: "Coffee Estates", text: "Estate surroundings" }, { icon: <Star />, title: "Reviewed Hosts", text: "Checked before listing" }],
  },
  transport: {
    types: ["Sedan", "SUV", "Tempo Traveller", "Self-Drive", "Bike", "Local Transport"], prices: ["1500", "3000", "5000", "8000"],
    eyebrow: "Explore freely", title: "Transport in", subtitle: "Taxis, tempo travellers, self-drive vehicles and local transport for a comfortable journey.",
    typeLabel: "Vehicle type", location: "Pickup location", guests: "Travelers", search: "Search Transport", noun: ["vehicle", "vehicles"], many: "vehicles",
    why: "Why Book Transport with Us?", promo: "Combine transport with stays, places and experiences for the perfect itinerary.",
    points: [{ icon: <DirectionsCar />, title: "Local Operators", text: "Who know the roads" }, { icon: <Park />, title: "Hill Routes", text: "Estates and viewpoints" }, { icon: <Star />, title: "Reviewed", text: "Checked before listing" }],
  },
};
const pill = { minWidth: 160, "& .MuiOutlinedInput-root": { borderRadius: 99, bgcolor: "background.paper" } };
const field = { size: "small", slotProps: { inputLabel: { shrink: true } } } as const;
const native = { size: "small", select: true, sx: pill, slotProps: { select: { native: true }, inputLabel: { shrink: true }, htmlInput: { form: FORM } } } as const;

/** Stays and transport listings laid out as in the designs. Ratings, dates and amenities are left out: there is no data for them. */
export async function StaysIndex({ searchParams: sp, category = "stays" }: { searchParams: StaysParams; category?: keyof typeof PAGES }) {
  const cfg = PAGES[category];
  const base = `/${category}`;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const text = (v?: string) => (v ?? "").trim().slice(0, 100);
  const filters: Record<string, string> = {};
  if (districtSlug(sp.district)) filters.district = districtSlug(sp.district);
  if (text(sp.q)) filters.q = text(sp.q);
  if (text(sp.area)) filters.area = text(sp.area);
  if (cfg.types.includes(sp.type ?? "")) filters.type = sp.type!;
  if (/^[1-9]\d?$/.test(sp.guests ?? "")) filters.guests = sp.guests!;
  if (cfg.prices.includes(sp.maxPrice ?? "")) filters.maxPrice = sp.maxPrice!;
  if (sp.verified === "true") filters.verified = "true";
  const sort = ["recommended", "newest", "name", "price_asc"].includes(sp.sort ?? "") ? sp.sort! : "recommended";

  const { type, guests, ...rest } = filters;
  const qs = new URLSearchParams({ ...rest, category, page: String(page), sort, ...(type && { subtype: type }), ...(guests && { minGuests: guests }) });
  const districts = await fetchDistricts();
  const res = await tryFetchContent<Paginated<Listing>>(`/listings?${qs}`);
  const items = res?.items ?? [];
  const href = (p: number) => `${base}?${new URLSearchParams({ ...filters, sort, page: String(p) })}`;
  const filtered = Object.keys(filters).length > 0;

  return (
    <>
      <PageHero size="lg" overlap image={process.env.NEXT_PUBLIC_HERO_IMAGE_URL ?? "/design/hero.jpg"} eyebrow={cfg.eyebrow} title={cfg.title} accent={districtName(filters.district) ?? "Karnataka"}
        subtitle={cfg.subtitle}
        aside={<HeroPoints items={cfg.points} />} />
      <Container maxWidth={false} sx={{ px: { lg: "4.4%" }, mt: -8, mb: 6, position: "relative", zIndex: 1 }}>
        <Box component="form" id={FORM} key={JSON.stringify(filters)} method="get" action={base} role="search" aria-label={cfg.search}
          sx={{ display: "grid", gap: 2, alignItems: "center", gridTemplateColumns: { xs: "1fr", md: "1fr 1.3fr 0.8fr auto" }, p: 2.5, bgcolor: "background.paper", borderRadius: 4, boxShadow: "0 10px 40px rgba(20,40,30,0.18)" }}>
          <TextField {...field} name="area" label={cfg.location} placeholder="Any area" defaultValue={filters.area ?? ""} />
          <TextField {...field} name="q" label="Name or keyword" placeholder="e.g. estate" defaultValue={filters.q ?? ""} />
          <TextField {...field} name="guests" type="number" label={cfg.guests} placeholder="Any" defaultValue={filters.guests ?? ""} />
          <Button type="submit" variant="contained" startIcon={<Search />} sx={{ height: 40, px: 5 }}>{cfg.search}</Button>
        </Box>

        {category === "transport" && (
          <Stack direction="row" gap={1} flexWrap="wrap" component="nav" aria-label="Vehicle categories" sx={{ mt: 3 }}>
            {["", ...cfg.types].map((t) => <Chip key={t || "all"} component={Link} clickable href={`${base}?${new URLSearchParams({ ...rest, sort, ...(guests && { guests }), ...(t && { type: t }) })}`} label={t || "All Vehicles"} color={(type ?? "") === t ? "primary" : "default"} variant={(type ?? "") === t ? "filled" : "outlined"} />)}
          </Stack>
        )}
        <Box key={`${JSON.stringify(filters)}${sort}`} sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center", my: 3 }}>
          <TextField {...native} name="district" label="District" defaultValue={filters.district ?? ""}>
            <option value="">All Karnataka</option>
            {districts.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
          </TextField>
          <TextField {...native} name="type" label={cfg.typeLabel} defaultValue={filters.type ?? ""}>
            <option value="">Any type</option>
            {cfg.types.map((t) => <option key={t}>{t}</option>)}
          </TextField>
          <TextField {...native} name="maxPrice" label="Price range" defaultValue={filters.maxPrice ?? ""}>
            <option value="">Any price</option>
            {cfg.prices.map((p) => <option key={p} value={p}>Up to ₹{Number(p).toLocaleString("en-IN")}</option>)}
          </TextField>
          <TextField {...native} name="verified" label="Hosts" defaultValue={filters.verified ?? ""}>
            <option value="">All hosts</option>
            <option value="true">Verified only</option>
          </TextField>
          <TextField {...native} name="sort" label="Sorting" defaultValue={sort}>
            <option value="recommended">Recommended</option>
            <option value="newest">Newest</option>
            <option value="name">Name</option>
            <option value="price_asc">Price: low to high</option>
          </TextField>
          <Button type="submit" form={FORM} variant="outlined" sx={{ borderRadius: 99 }}>Apply</Button>
          {filtered && <Button component={Link} href={base}>Clear</Button>}
          <Typography variant="body2" color="text.secondary" sx={{ ml: "auto" }} aria-live="polite">{res ? `${res.total} ${cfg.noun[res.total === 1 ? 0 : 1]} found` : ""}</Typography>
        </Box>

        <Box sx={{ display: "grid", gap: 2, alignItems: "start", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 29%" } }}>
          <Box>
            {!res ? <Alert severity="warning">We couldn’t load {cfg.many} right now. Please try again shortly.</Alert>
              : items.length === 0 ? <EmptyState title={filtered ? "No matches" : `No ${cfg.many} listed yet`} hint={filtered ? "Try a different search or clear the filters." : "They appear here once providers are approved."} />
              : <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", ...(category === "transport" && { lg: "repeat(3, 1fr)" }) } }}>{items.map((l) => <StayCard key={l.slug} stay={l} />)}</Box>}
            {res && res.totalPages > 1 && (
              <Stack direction="row" spacing={2} justifyContent="center" alignItems="center" sx={{ mt: 4 }} component="nav" aria-label="Pagination">
                <Button component={Link} href={href(page - 1)} disabled={page <= 1}>Previous</Button>
                <Typography variant="body2">Page {res.page} of {res.totalPages}</Typography>
                <Button component={Link} href={href(page + 1)} disabled={page >= res.totalPages}>Next</Button>
              </Stack>
            )}
          </Box>
          <Stack gap={2}>
            <MapPanel places={items} base="/listings" flush />
            <WhyCard title={cfg.why} items={[
              { title: "Reviewed Listings", text: "Listings are checked before they go live." },
              { title: "Indicative Pricing", text: "Confirm the final price with the provider." },
              { title: "Direct Contact", text: "Enquire or WhatsApp. Nothing is booked here." },
            ]} />
            <PromoCard text={cfg.promo} />
          </Stack>
        </Box>
      </Container>
    </>
  );
}

export function StayCard({ stay: l, compact = false }: { stay: Listing; compact?: boolean }) {
  const price = priceParts(l.priceFrom, l.priceBasis, l.currency);
  const link = `/listings/${l.slug}`;
  const height = compact ? 120 : { xs: 160, md: 180 };
  return (
    <Card sx={{ position: "relative" }}>
      <Link href={link} style={{ color: "inherit", textDecoration: "none" }}>
        {l.imageUrl ? <ImageCarousel images={placeImages(l)} alt={l.imageAlt ?? l.name} height={height} />
          : <Box sx={{ height, display: "grid", placeItems: "center", color: "#fff", background: "linear-gradient(135deg,#BFE3CB,#3F7C5C)" }}><Hotel fontSize="large" /></Box>}
        {compact ? (
          // Same shape as the destination card: title, one line, one row of facts.
          <Box sx={{ p: 1.5 }}>
            <Typography variant="h6" component="h3" noWrap sx={{ fontSize: 18 }}>{l.name}</Typography>
            <Typography variant="body2" color="text.secondary" noWrap>{metaDescription(l.shortDescription, 60)}</Typography>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, mt: 1, fontSize: 13, color: "text.secondary", whiteSpace: "nowrap" }}>
              <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}><PlaceOutlined sx={{ fontSize: 16, mr: 0.5, verticalAlign: "text-bottom" }} />{l.area}</Box>
              {price && <Box component="span" sx={{ fontWeight: 700, color: "text.primary" }}>{price.amount}</Box>}
            </Box>
          </Box>
        ) : (
        <Box sx={{ p: 1.75 }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
            <Typography variant="h6" component="h2" sx={{ fontSize: 19 }}>{l.name}</Typography>
            {price && <Box sx={{ textAlign: "right", flexShrink: 0 }}><Typography fontWeight={700} fontSize={19}>{price.amount}</Typography><Typography variant="caption" color="text.secondary">{price.basis}</Typography></Box>}
          </Box>
          {l.area && <Typography variant="body2" color="text.secondary"><PlaceOutlined sx={{ fontSize: 16, mr: 0.5, verticalAlign: "text-bottom" }} />{[l.area, l.destination?.name].filter(Boolean).join(", ")}</Typography>}
          <Typography variant="body2" color="text.secondary" sx={{ my: 0.75 }}>{metaDescription(l.shortDescription, 100)}</Typography>
          <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
            {[l.subtype, l.capacity ? l.category.slug === "transport" ? `${l.capacity} seats` : `Up to ${l.capacity} guests` : null, l.roomsAvailable != null ? (l.roomsAvailable ? `${l.roomsAvailable} ${l.category.slug === "transport" ? "vehicles" : "rooms"} available` : "Fully booked") : null, l.verifiedAt ? "Verified" : null].filter(Boolean).map((c) => <Chip key={c} size="small" label={c} sx={{ bgcolor: "secondary.light", color: "primary.dark" }} />)}
          </Box>
        </Box>
        )}
      </Link>
      <Box sx={{ position: "absolute", top: 8, right: 8 }}><FavoriteButton variant="icon" listingSlug={l.slug} label={l.name} redirectTo={link} /></Box>
    </Card>
  );
}
